import { signingSecret } from '../../common/signing-secret';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import * as crypto from 'crypto';
import {
  AffiliationStatus,
  ApprovalStatus,
  LoginInput,
  RegisterUserInput,
  UserRole,
  UserStatus,
} from '@collegenepal/shared';
import { PrismaService, UserRecord } from '../../prisma/prisma.service';
import { slugify } from '../../common/sanitize.util';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  private hashToken(rawToken: string): string {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
  }

  async hashPassword(plain: string): Promise<string> {
    return argon2.hash(plain, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
  }

  async verifyPassword(hash: string, plain: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, plain);
    } catch {
      return false;
    }
  }

  async register(input: RegisterUserInput) {
    const email = input.email.toLowerCase().trim();
    const existing = this.prisma.state.users.find((u) => u.email === email && !u.deletedAt);
    if (existing) {
      throw new ConflictException('An account with this email address already exists');
    }

    if (input.role === UserRole.COLLEGE) {
      const uni = this.prisma.state.universities.find(
        (u) => u.id === input.affiliatedUniversityId && !u.deletedAt,
      );
      if (!uni) {
        throw new BadRequestException('Selected affiliated university does not exist');
      }
    }

    const passwordHash = await this.hashPassword(input.password);
    const now = new Date();

    const isInstitution =
      input.role === UserRole.UNIVERSITY || input.role === UserRole.COLLEGE;

    const newUser: UserRecord = {
      id: this.prisma.uuid(),
      email,
      passwordHash,
      fullName: input.fullName,
      phone: input.phone || null,
      role: input.role,
      status: isInstitution ? UserStatus.PENDING : UserStatus.ACTIVE,
      failedLoginAttempts: 0,
      lockedUntil: null,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    if (this.prisma.state.users.some(u => u.email === email && !u.deletedAt)) {
      throw new ConflictException('An account with this email address already exists');
    }
    this.prisma.state.users.push(newUser);

    let universityProfile = null;
    let collegeProfile = null;

    if (input.role === UserRole.UNIVERSITY && input.universityName) {
      const baseSlug = slugify(input.universityName);
      const uniqueSlug = this.prisma.state.universities.some((u) => u.slug === baseSlug)
        ? `${baseSlug}-${newUser.id.slice(0, 6)}`
        : baseSlug;

      universityProfile = {
        id: this.prisma.uuid(),
        userId: newUser.id,
        name: input.universityName,
        slug: uniqueSlug,
        description: null,
        logoUrl: null,
        bannerUrl: null,
        website: null,
        contactEmail: email,
        contactPhone: input.phone || null,
        address: null,
        cityId: null,
        establishedYear: null,
        approvalStatus: ApprovalStatus.PENDING,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      };
      this.prisma.state.universities.push(universityProfile);
    }

    if (input.role === UserRole.COLLEGE && input.collegeName && input.affiliatedUniversityId) {
      const baseSlug = slugify(input.collegeName);
      const uniqueSlug = this.prisma.state.colleges.some((c) => c.slug === baseSlug)
        ? `${baseSlug}-${newUser.id.slice(0, 6)}`
        : baseSlug;

      collegeProfile = {
        id: this.prisma.uuid(),
        userId: newUser.id,
        universityId: input.affiliatedUniversityId,
        name: input.collegeName,
        slug: uniqueSlug,
        description: null,
        logoUrl: null,
        bannerUrl: null,
        address: null,
        provinceId: null,
        districtId: null,
        cityId: null,
        latitude: null,
        longitude: null,
        contactEmail: email,
        contactPhone: input.phone || null,
        website: null,
        establishedYear: null,
        facilities: [],
        accreditations: [],
        approvalStatus: ApprovalStatus.PENDING,
        affiliationStatus: AffiliationStatus.PENDING,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      };
      this.prisma.state.colleges.push(collegeProfile);
    }

    this.prisma.persistToDisk();

    return {
      message: isInstitution
        ? 'Registration submitted. Your institution account is PENDING administrator approval before publishing.'
        : 'Account created. You can sign in.',
      user: this.sanitizeUser(newUser),
      university: universityProfile,
      college: collegeProfile,
    };
  }

  async login(input: LoginInput, meta?: { ipAddress?: string; userAgent?: string }) {
    const email = input.email.toLowerCase().trim();
    const user = this.prisma.state.users.find((u) => u.email === email && !u.deletedAt);

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const now = new Date();
    if (user.lockedUntil && user.lockedUntil > now) {
      const remainingSeconds = Math.ceil((user.lockedUntil.getTime() - now.getTime()) / 1000);
      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          error: 'Account Locked',
          message: `Account is temporarily locked due to repeated failed login attempts. Try again in ${remainingSeconds} seconds.`,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const checkedHash = user.passwordHash;
    const passwordValid = await this.verifyPassword(checkedHash, input.password);
    if (user.passwordHash !== checkedHash || user.deletedAt) throw new UnauthorizedException('Please sign in again');
    if (!passwordValid) {
      user.failedLoginAttempts += 1;
      if (user.failedLoginAttempts >= MAX_FAILED_ATTEMPTS) {
        user.lockedUntil = new Date(Date.now() + LOCKOUT_DURATION_MS);
      }
      user.updatedAt = new Date();
      this.prisma.persistToDisk();

      if (user.lockedUntil && user.lockedUntil > new Date()) {
        throw new HttpException(
          {
            statusCode: HttpStatus.TOO_MANY_REQUESTS,
            error: 'Account Locked',
            message: 'Account locked for 15 minutes after 5 failed login attempts.',
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      throw new UnauthorizedException('Invalid email or password');
    }

    // Check role portal match if expectedRole was supplied
    if (input.expectedRole && user.role !== input.expectedRole) {
      throw new ForbiddenException(
        `Access denied: This login portal is restricted to ${input.expectedRole} accounts.`,
      );
    }

    if (user.status === UserStatus.SUSPENDED) {
      throw new ForbiddenException('Your account has been suspended by an administrator');
    }

    // Reset lockout counters on successful login
    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    user.updatedAt = new Date();

    const tokens = await this.issueTokenPair(user, undefined, meta);
    this.prisma.persistToDisk();

    return {
      user: this.sanitizeUser(user),
      ...tokens,
    };
  }

  async issueTokenPair(
    user: UserRecord,
    existingFamilyId?: string,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const university =
      user.role === UserRole.UNIVERSITY
        ? this.prisma.state.universities.find((u) => u.userId === user.id && !u.deletedAt)
        : undefined;
    const college =
      user.role === UserRole.COLLEGE
        ? this.prisma.state.colleges.find((c) => c.userId === user.id && !c.deletedAt)
        : undefined;

    const accessSecret =
      signingSecret('JWT_ACCESS_SECRET');

    const familyId = existingFamilyId || this.prisma.uuid();
    const payload = {
      sub: user.id,
      sid: familyId,
      email: user.email,
      role: user.role,
      universityId: university?.id || null,
      collegeId: college?.id || null,
    };

    const accessToken = await this.jwtService.signAsync(payload, {
      secret: accessSecret,
      expiresIn: '15m',
    });

    const rawRefreshToken = crypto.randomBytes(48).toString('hex');
    const tokenHash = this.hashToken(rawRefreshToken);
    const original = existingFamilyId
      ? this.prisma.state.refreshTokens.find(token => token.familyId === existingFamilyId)
      : undefined;
    const expiresDays = Number(process.env.JWT_REFRESH_EXPIRES_IN_DAYS || 7);

    this.prisma.state.refreshTokens.push({
      id: this.prisma.uuid(),
      userId: user.id,
      tokenHash,
      familyId,
      isRevoked: false,
      expiresAt: original?.expiresAt ?? new Date(Date.now() + expiresDays * 24 * 60 * 60 * 1000),
      userAgent: meta?.userAgent || null,
      ipAddress: meta?.ipAddress || null,
      createdAt: new Date(),
    });

    const csrfToken = crypto.randomBytes(24).toString('hex');

    return {
      accessToken,
      refreshToken: rawRefreshToken,
      csrfToken,
      expiresIn: 900, // 15 minutes in seconds
    };
  }

  async refreshTokens(
    rawRefreshToken: string,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    if (!rawRefreshToken) {
      throw new UnauthorizedException('Refresh token is missing');
    }

    const tokenHash = this.hashToken(rawRefreshToken);
    const stored = this.prisma.state.refreshTokens.find((t) => t.tokenHash === tokenHash);

    if (!stored) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    // Reuse detection: if token was already revoked, revoke the entire token family!
    if (stored.isRevoked) {
      for (const token of this.prisma.state.refreshTokens) {
        if (token.familyId === stored.familyId) {
          token.isRevoked = true;
        }
      }
      this.prisma.persistToDisk();
      throw new UnauthorizedException('Refresh token reuse detected; session family revoked');
    }

    if (stored.expiresAt <= new Date()) {
      stored.isRevoked = true;
      this.prisma.persistToDisk();
      throw new UnauthorizedException('Refresh token has expired');
    }

    const user = this.prisma.state.users.find(
      (u) => u.id === stored.userId && !u.deletedAt,
    );
    if (!user || user.status === UserStatus.SUSPENDED) {
      throw new UnauthorizedException('Account is inactive or suspended');
    }

    // Rotate refresh token: mark current as revoked and issue a new one in the same family
    stored.isRevoked = true;
    const tokens = await this.issueTokenPair(user, stored.familyId, meta);
    this.prisma.persistToDisk();

    return {
      user: this.sanitizeUser(user),
      ...tokens,
    };
  }

  async logout(rawRefreshToken?: string, userId?: string) {
    if (rawRefreshToken) {
      const tokenHash = this.hashToken(rawRefreshToken);
      const stored = this.prisma.state.refreshTokens.find((t) => t.tokenHash === tokenHash);
      if (stored) {
        for (const token of this.prisma.state.refreshTokens) {
          if (token.familyId === stored.familyId) token.isRevoked = true;
        }
      }
    } else if (userId) {
      for (const token of this.prisma.state.refreshTokens) {
        if (token.userId === userId) {
          token.isRevoked = true;
        }
      }
    }
    this.prisma.persistToDisk();
    return { message: 'Logged out successfully' };
  }

  applyPasswordReset(user: UserRecord, passwordHash: string) {
    user.passwordHash = passwordHash;
    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    user.updatedAt = new Date();

    // Revoke all refresh tokens for this user
    for (const rt of this.prisma.state.refreshTokens) {
      if (rt.userId === user.id) {
        rt.isRevoked = true;
      }
    }
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = this.prisma.state.users.find((u) => u.id === userId && !u.deletedAt);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const valid = await this.verifyPassword(user.passwordHash, currentPassword);
    if (!valid) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    user.passwordHash = await this.hashPassword(newPassword);
    user.updatedAt = new Date();

    // Revoke all old refresh tokens
    for (const rt of this.prisma.state.refreshTokens) {
      if (rt.userId === user.id) {
        rt.isRevoked = true;
      }
    }

    this.prisma.persistToDisk();
    return { message: 'Password changed successfully' };
  }

  getDashboardRole(rawRefreshToken?: string) {
    if (!rawRefreshToken) throw new UnauthorizedException('Sign in to access your dashboard.');
    const hash = this.hashToken(rawRefreshToken);
    const session = this.prisma.state.refreshTokens.find(token =>
      token.tokenHash === hash && !token.isRevoked && token.expiresAt > new Date());
    const user = session && this.prisma.state.users.find(row =>
      row.id === session.userId && !row.deletedAt && row.status !== UserStatus.SUSPENDED);
    if (!user) throw new UnauthorizedException('Your session has ended. Sign in again.');
    return { role: user.role };
  }

  async getMe(userId: string) {
    const user = this.prisma.state.users.find((u) => u.id === userId && !u.deletedAt);
    if (!user) throw new NotFoundException('User not found');
    return this.sanitizeUser(user);
  }

  sanitizeUser(user: UserRecord) {
    const university =
      user.role === UserRole.UNIVERSITY
        ? this.prisma.state.universities.find((u) => u.userId === user.id && !u.deletedAt)
        : undefined;
    const college =
      user.role === UserRole.COLLEGE
        ? this.prisma.state.colleges.find((c) => c.userId === user.id && !c.deletedAt)
        : undefined;

    const deletedUni =
      !university && user.role === UserRole.UNIVERSITY
        ? this.prisma.state.universities.find((u) => u.userId === user.id && !!u.deletedAt)
        : undefined;
    const deletedCol =
      !college && user.role === UserRole.COLLEGE
        ? this.prisma.state.colleges.find((c) => c.userId === user.id && !!c.deletedAt)
        : undefined;
    const deletedInst = deletedUni || deletedCol;
    const restoreAction = deletedUni ? 'UNIVERSITY_RESTORE_REQUEST' : 'COLLEGE_RESTORE_REQUEST';
    const latestRestoreReq = deletedInst
      ? [...this.prisma.state.auditLogs]
          .filter(
            (log) =>
              log.action === restoreAction &&
              log.entityId === deletedInst.id &&
              (!deletedInst.deletedAt || log.createdAt >= deletedInst.deletedAt),
          )
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0]
      : undefined;

    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      role: user.role,
      status: user.status,
      universityId: university?.id || null,
      universityApprovalStatus: university?.approvalStatus || null,
      collegeId: college?.id || null,
      collegeApprovalStatus: college?.approvalStatus || null,
      institutionDeleted: Boolean(deletedInst),
      deletedInstitutionType: deletedUni ? 'UNIVERSITY' : deletedCol ? 'COLLEGE' : null,
      deletedInstitutionId: deletedInst?.id || null,
      deletedInstitutionName: deletedInst?.name || null,
      deletedAt: deletedInst?.deletedAt || null,
      restoreRequested: Boolean(latestRestoreReq),
      restoreRequestedAt: latestRestoreReq?.createdAt || null,
      createdAt: user.createdAt,
    };
  }
}

