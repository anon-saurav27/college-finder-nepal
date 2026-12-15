import { z } from 'zod';
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import {
  AffiliationStatus,
  ApplicationStatus,
  ApprovalStatus,
  MAX_PAGINATION_LIMIT,
  UserRole,
  UserStatus,
  adminResetPasswordSchema, paginationQuerySchema,
} from '@collegenepal/shared';
import { AuthService } from '../auth/auth.service';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthenticatedUser, CurrentUser, Roles } from '../../common/decorators';

const listQuery = paginationQuerySchema.partial();
const institutionsQuery = listQuery.extend({
  approvalStatus: z.nativeEnum(ApprovalStatus).optional(), includeDeleted: z.enum(['true', 'false']).optional(),
});
const usersQuery = listQuery.extend({
  role: z.nativeEnum(UserRole).optional(), status: z.nativeEnum(UserStatus).optional(),
  includeDeleted: z.enum(['true', 'false']).optional(),
});

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
  ) {}

  private logAction(
    actor: AuthenticatedUser,
    action: string,
    entityType: string,
    entityId?: string,
    metadata?: Record<string, any>,
  ) {
    this.prisma.state.auditLogs.push({
      id: this.prisma.uuid(),
      actorId: actor.sub,
      actorRole: actor.role,
      action,
      entityType,
      entityId: entityId || null,
      metadata: metadata ? JSON.stringify(metadata) : null,
      ipAddress: null,
      createdAt: new Date(),
    });
  }

  getDashboardStats() {
    const users = this.prisma.state.users.filter((u) => !u.deletedAt);
    const universities = this.prisma.state.universities.filter((u) => !u.deletedAt);
    const colleges = this.prisma.state.colleges.filter((c) => !c.deletedAt);
    const programs = this.prisma.state.programs.filter((p) => !p.deletedAt);
    const applications = this.prisma.state.applications.filter((a) => !a.deletedAt);

    return {
      totals: {
        users: users.length,
        universities: universities.length,
        colleges: colleges.length,
        programs: programs.length,
        offerings: this.prisma.state.collegePrograms.length,
        applications: applications.length,
      },
      pendingApprovals: {
        universities: universities.filter((u) => u.approvalStatus === ApprovalStatus.PENDING)
          .length,
        colleges: colleges.filter((c) => c.approvalStatus === ApprovalStatus.PENDING).length,
        restoreRequests: this.listRestoreRequests().total,
      },
      applicationsByStatus: {
        SUBMITTED: applications.filter((a) => a.status === ApplicationStatus.SUBMITTED).length,
        UNDER_REVIEW: applications.filter((a) => a.status === ApplicationStatus.UNDER_REVIEW)
          .length,
        ACCEPTED: applications.filter((a) => a.status === ApplicationStatus.ACCEPTED).length,
        REJECTED: applications.filter((a) => a.status === ApplicationStatus.REJECTED).length,
        WITHDRAWN: applications.filter((a) => a.status === ApplicationStatus.WITHDRAWN).length,
      },
      recentAuditLogs: [...this.prisma.state.auditLogs]
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .slice(0, 10),
    };
  }

  listUsers(query: { page?: number; limit?: number; q?: string; role?: string; status?: string; includeDeleted?: string }) {
    const page = Math.max(1, Number(query.page || 1));
    const limit = Math.min(MAX_PAGINATION_LIMIT, Math.max(1, Number(query.limit || 20)));
    const showDeleted = query.includeDeleted === 'true';
    const q = query.q?.toLowerCase().trim();

    const items = this.prisma.state.users.filter((u) => {
      if (!showDeleted && u.deletedAt) return false;
      if (query.role && u.role !== query.role) return false;
      if (query.status && u.status !== query.status) return false;
      if (q) {
        const hay = `${u.fullName || ''} ${u.email || ''} ${u.phone || ''} ${u.role || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    return {
      data: items.slice((page - 1) * limit, page * limit).map((u) => ({
        id: u.id,
        email: u.email,
        fullName: u.fullName,
        institution: u.role === UserRole.UNIVERSITY
          ? this.prisma.state.universities.find(institution => institution.userId === u.id)?.name
          : u.role === UserRole.COLLEGE ? this.prisma.state.colleges.find(institution => institution.userId === u.id)?.name : undefined,
        phone: u.phone,
        role: u.role,
        status: u.status,
        deletedAt: u.deletedAt,
        createdAt: u.createdAt,
      })),
      meta: { page, limit, total, totalPages },
    };
  }

  updateUserStatus(actor: AuthenticatedUser, userId: string, status: UserStatus) {
    if (!Object.values(UserStatus).includes(status)) throw new BadRequestException('Invalid account status');
    if (actor.sub === userId && status !== UserStatus.ACTIVE) throw new BadRequestException('You cannot disable your own account');
    const user = this.prisma.state.users.find((u) => u.id === userId);
    if (!user) throw new NotFoundException('User not found');

    user.status = status;
    user.updatedAt = new Date();
    this.logAction(actor, `USER_STATUS_${status}`, 'User', user.id, { status });
    this.prisma.persistToDisk();
    return { id: user.id, email: user.email, status: user.status };
  }

  deleteUser(actor: AuthenticatedUser, userId: string, hard = false) {
    if (actor.sub === userId) throw new BadRequestException('You cannot remove your own account');
    const idx = this.prisma.state.users.findIndex((u) => u.id === userId);
    if (idx === -1) throw new NotFoundException('User not found');

    for (const session of this.prisma.state.refreshTokens) {
      if (session.userId === userId) session.isRevoked = true;
    }

    if (hard) {
      const removed = this.prisma.state.users.splice(idx, 1)[0];
      this.logAction(actor, 'USER_HARD_DELETE', 'User', removed.id);
      this.prisma.persistToDisk();
      return { message: 'User permanently hard-deleted' };
    }

    this.prisma.state.users[idx].deletedAt = new Date();
    this.logAction(actor, 'USER_SOFT_DELETE', 'User', userId);
    this.prisma.persistToDisk();
    return { message: 'User soft-deleted' };
  }

  restoreUser(actor: AuthenticatedUser, userId: string) {
    const user = this.prisma.state.users.find((u) => u.id === userId);
    if (!user) throw new NotFoundException('User not found');
    user.deletedAt = null;
    user.updatedAt = new Date();
    this.logAction(actor, 'USER_RESTORE', 'User', user.id);
    this.prisma.persistToDisk();
    return { id: user.id, email: user.email, deletedAt: user.deletedAt };
  }

  async resetUserPassword(actor: AuthenticatedUser, userId: string, newPassword: string) {
    const user = this.prisma.state.users.find(u => u.id === userId && !u.deletedAt);
    if (!user) throw new NotFoundException('Account not found');
    if (user.role === UserRole.ADMIN) throw new BadRequestException('Administrators can change their own password through account recovery');
    const passwordHash = await this.auth.hashPassword(newPassword);
    if (user.deletedAt || !this.prisma.state.users.includes(user)) throw new NotFoundException('Account not found');
    this.auth.applyPasswordReset(user, passwordHash);
    this.logAction(actor, 'USER_PASSWORD_RESET', 'User', userId);
    this.prisma.persistToDisk();
    await this.prisma.flush();
    return { message: 'Password reset. The account can sign in with the new password.' };
  }

  listUniversitiesAdmin(query: { page?: number; limit?: number; q?: string; approvalStatus?: string; includeDeleted?: string }) {
    const page = Math.max(1, Number(query.page || 1));
    const limit = Math.min(MAX_PAGINATION_LIMIT, Math.max(1, Number(query.limit || 20)));
    const showDeleted = query.includeDeleted === 'true';
    const q = query.q?.toLowerCase().trim();

    const items = this.prisma.state.universities.filter((u) => {
      if (!showDeleted && u.deletedAt) return false;
      if (query.approvalStatus && u.approvalStatus !== query.approvalStatus) return false;
      if (q) {
        const hay = `${u.name || ''} ${u.address || ''} ${u.slug || ''} ${u.website || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    return {
      data: items.slice((page - 1) * limit, page * limit),
      meta: { page, limit, total, totalPages },
    };
  }

  updateUniversityApproval(
    actor: AuthenticatedUser,
    universityId: string,
    approvalStatus: ApprovalStatus,
  ) {
    const uni = this.prisma.state.universities.find((u) => u.id === universityId);
    if (!uni) throw new NotFoundException('University not found');

    uni.approvalStatus = approvalStatus;
    uni.updatedAt = new Date();

    if (uni.userId) {
      const owner = this.prisma.state.users.find((u) => u.id === uni.userId);
      if (owner) {
        if (approvalStatus === ApprovalStatus.APPROVED) {
          owner.status = UserStatus.ACTIVE;
        } else if (approvalStatus === ApprovalStatus.SUSPENDED) {
          owner.status = UserStatus.SUSPENDED;
        }
      }
    }

    this.logAction(actor, `UNIVERSITY_${approvalStatus}`, 'University', uni.id, {
      approvalStatus,
    });
    this.prisma.persistToDisk();
    return uni;
  }

  deleteUniversity(actor: AuthenticatedUser, universityId: string, hard = false) {
    const idx = this.prisma.state.universities.findIndex((u) => u.id === universityId);
    if (idx === -1) throw new NotFoundException('University not found');

    if (hard) {
      const removed = this.prisma.state.universities.splice(idx, 1)[0];
      this.logAction(actor, 'UNIVERSITY_HARD_DELETE', 'University', removed.id);
      this.prisma.persistToDisk();
      return { message: 'University permanently hard-deleted' };
    }

    this.prisma.state.universities[idx].deletedAt = new Date();
    this.logAction(actor, 'UNIVERSITY_SOFT_DELETE', 'University', universityId);
    this.prisma.persistToDisk();
    return { message: 'University soft-deleted' };
  }

  restoreUniversity(actor: AuthenticatedUser, universityId: string) {
    const uni = this.prisma.state.universities.find((u) => u.id === universityId);
    if (!uni) throw new NotFoundException('University not found');
    uni.deletedAt = null;
    uni.approvalStatus = ApprovalStatus.APPROVED;
    uni.updatedAt = new Date();
    if (uni.userId) {
      const owner = this.prisma.state.users.find((u) => u.id === uni.userId);
      if (owner) owner.status = UserStatus.ACTIVE;
    }
    this.logAction(actor, 'UNIVERSITY_RESTORE', 'University', uni.id);
    this.prisma.persistToDisk();
    return uni;
  }

  listCollegesAdmin(query: { page?: number; limit?: number; q?: string; approvalStatus?: string; includeDeleted?: string }) {
    const page = Math.max(1, Number(query.page || 1));
    const limit = Math.min(MAX_PAGINATION_LIMIT, Math.max(1, Number(query.limit || 20)));
    const showDeleted = query.includeDeleted === 'true';
    const q = query.q?.toLowerCase().trim();
    const uniNameById = new Map(this.prisma.state.universities.map((u) => [u.id, u.name]));

    const items = this.prisma.state.colleges.filter((c) => {
      if (!showDeleted && c.deletedAt) return false;
      if (query.approvalStatus && c.approvalStatus !== query.approvalStatus) return false;
      if (q) {
        const hay = `${c.name || ''} ${c.address || ''} ${c.contactEmail || ''} ${uniNameById.get(c.universityId) || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    return {
      data: items.slice((page - 1) * limit, page * limit).map((c) => ({
        ...c,
        universityName: uniNameById.get(c.universityId) || null,
      })),
      meta: { page, limit, total, totalPages },
    };
  }

  updateCollegeApproval(
    actor: AuthenticatedUser,
    collegeId: string,
    approvalStatus: ApprovalStatus,
  ) {
    const college = this.prisma.state.colleges.find((c) => c.id === collegeId);
    if (!college) throw new NotFoundException('College not found');

    college.approvalStatus = approvalStatus;
    if (approvalStatus === ApprovalStatus.APPROVED) {
      college.affiliationStatus = AffiliationStatus.APPROVED;
    }
    college.updatedAt = new Date();

    if (college.userId) {
      const owner = this.prisma.state.users.find((u) => u.id === college.userId);
      if (owner) {
        if (approvalStatus === ApprovalStatus.APPROVED) {
          owner.status = UserStatus.ACTIVE;
        } else if (approvalStatus === ApprovalStatus.SUSPENDED) {
          owner.status = UserStatus.SUSPENDED;
        }
      }
    }

    this.logAction(actor, `COLLEGE_${approvalStatus}`, 'College', college.id, {
      approvalStatus,
    });
    this.prisma.persistToDisk();
    return college;
  }

  deleteCollege(actor: AuthenticatedUser, collegeId: string, hard = false) {
    const idx = this.prisma.state.colleges.findIndex((c) => c.id === collegeId);
    if (idx === -1) throw new NotFoundException('College not found');

    if (hard) {
      const removed = this.prisma.state.colleges.splice(idx, 1)[0];
      this.logAction(actor, 'COLLEGE_HARD_DELETE', 'College', removed.id);
      this.prisma.persistToDisk();
      return { message: 'College permanently hard-deleted' };
    }

    this.prisma.state.colleges[idx].deletedAt = new Date();
    this.logAction(actor, 'COLLEGE_SOFT_DELETE', 'College', collegeId);
    this.prisma.persistToDisk();
    return { message: 'College soft-deleted' };
  }

  restoreCollege(actor: AuthenticatedUser, collegeId: string) {
    const college = this.prisma.state.colleges.find((c) => c.id === collegeId);
    if (!college) throw new NotFoundException('College not found');
    college.deletedAt = null;
    college.approvalStatus = ApprovalStatus.APPROVED;
    college.affiliationStatus = AffiliationStatus.APPROVED;
    college.updatedAt = new Date();
    if (college.userId) {
      const owner = this.prisma.state.users.find((u) => u.id === college.userId);
      if (owner) owner.status = UserStatus.ACTIVE;
    }
    this.logAction(actor, 'COLLEGE_RESTORE', 'College', college.id);
    this.prisma.persistToDisk();
    return college;
  }

  listRestoreRequests() {
    const userById = new Map(this.prisma.state.users.map((u) => [u.id, u]));
    const rows: {
      id: string;
      entityType: 'UNIVERSITY' | 'COLLEGE';
      name: string;
      email: string | null;
      deletedAt: Date | null;
      requestedAt: Date | null;
      reason: string | null;
    }[] = [];

    for (const u of this.prisma.state.universities) {
      if (!u.deletedAt) continue;
      const req = [...this.prisma.state.auditLogs]
        .filter(
          (l) =>
            l.action === 'UNIVERSITY_RESTORE_REQUEST' &&
            l.entityId === u.id &&
            (!u.deletedAt || l.createdAt >= u.deletedAt),
        )
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
      if (!req) continue;
      let reason: string | null = null;
      let email: string | null = u.userId ? userById.get(u.userId)?.email || null : u.contactEmail;
      if (req.metadata) {
        try {
          const parsed = JSON.parse(req.metadata);
          reason = parsed?.reason || null;
          email = parsed?.email || email;
        } catch {}
      }
      rows.push({
        id: u.id,
        entityType: 'UNIVERSITY',
        name: u.name,
        email,
        deletedAt: u.deletedAt,
        requestedAt: req.createdAt,
        reason,
      });
    }

    for (const c of this.prisma.state.colleges) {
      if (!c.deletedAt) continue;
      const req = [...this.prisma.state.auditLogs]
        .filter(
          (l) =>
            l.action === 'COLLEGE_RESTORE_REQUEST' &&
            l.entityId === c.id &&
            (!c.deletedAt || l.createdAt >= c.deletedAt),
        )
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
      if (!req) continue;
      let reason: string | null = null;
      let email: string | null = c.userId ? userById.get(c.userId)?.email || null : c.contactEmail;
      if (req.metadata) {
        try {
          const parsed = JSON.parse(req.metadata);
          reason = parsed?.reason || null;
          email = parsed?.email || email;
        } catch {}
      }
      rows.push({
        id: c.id,
        entityType: 'COLLEGE',
        name: c.name,
        email,
        deletedAt: c.deletedAt,
        requestedAt: req.createdAt,
        reason,
      });
    }

    rows.sort(
      (a, b) =>
        (b.requestedAt?.getTime() || 0) - (a.requestedAt?.getTime() || 0),
    );
    return { data: rows, total: rows.length };
  }

  listAuditLogs(query: { page?: number; limit?: number; q?: string }) {
    const page = Math.max(1, Number(query.page || 1));
    const limit = Math.min(MAX_PAGINATION_LIMIT, Math.max(1, Number(query.limit || 20)));
    const q = query.q?.toLowerCase().trim();

    const items = [...this.prisma.state.auditLogs]
      .filter((a) => {
        if (!q) return true;
        const hay = `${a.action || ''} ${a.entityType || ''} ${a.entityId || ''} ${a.actorRole || ''}`.toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    return {
      data: items.slice((page - 1) * limit, page * limit),
      meta: { page, limit, total, totalPages },
    };
  }

  async reloadFromDatabase(actor: AuthenticatedUser) {
    await this.prisma.flush();
    await this.prisma.loadFromPostgres();
    this.logAction(actor, 'DATABASE_RELOAD_FROM_POSTGRES', 'Database');
    this.prisma.persistToDisk();

    return {
      mode: this.prisma.storageMode,
      counts: {
        universities: this.prisma.state.universities.filter((u) => !u.deletedAt).length,
        colleges: this.prisma.state.colleges.filter((c) => !c.deletedAt).length,
        programs: this.prisma.state.programs.filter((p) => !p.deletedAt).length,
        offerings: this.prisma.state.collegePrograms.length,
        users: this.prisma.state.users.filter((u) => !u.deletedAt).length,
        applications: this.prisma.state.applications.filter((a) => !a.deletedAt).length,
      },
    };
  }

  exportCsv(actor: AuthenticatedUser, entity: string): string {
    this.logAction(actor, `EXPORT_CSV_${entity.toUpperCase()}`, entity);

    const escapeCsv = (val: any) => {
      if (val === null || val === undefined) return '';
      const str = String(val).replace(/"/g, '""');
      return /[,"\n]/.test(str) ? `"${str}"` : str;
    };

    if (entity === 'users') {
      const headers = ['id', 'email', 'fullName', 'role', 'status', 'createdAt'];
      const rows = this.prisma.state.users.map((u) =>
        [
          u.id,
          u.email,
          u.fullName,
          u.role,
          u.status,
          u.createdAt.toISOString(),
        ]
          .map(escapeCsv)
          .join(','),
      );
      return [headers.join(','), ...rows].join('\n');
    }

    if (entity === 'universities') {
      const headers = ['id', 'name', 'slug', 'approvalStatus', 'establishedYear', 'website'];
      const rows = this.prisma.state.universities.map((u) =>
        [u.id, u.name, u.slug, u.approvalStatus, u.establishedYear, u.website]
          .map(escapeCsv)
          .join(','),
      );
      return [headers.join(','), ...rows].join('\n');
    }

    if (entity === 'colleges') {
      const headers = [
        'id',
        'name',
        'slug',
        'universityId',
        'approvalStatus',
        'affiliationStatus',
        'contactEmail',
      ];
      const rows = this.prisma.state.colleges.map((c) =>
        [
          c.id,
          c.name,
          c.slug,
          c.universityId,
          c.approvalStatus,
          c.affiliationStatus,
          c.contactEmail,
        ]
          .map(escapeCsv)
          .join(','),
      );
      return [headers.join(','), ...rows].join('\n');
    }

    if (entity === 'applications') {
      const headers = [
        'id',
        'fullName',
        'email',
        'phone',
        'collegeProgramId',
        'preferredIntake',
        'gpaOrPercentage',
        'status',
        'createdAt',
      ];
      const rows = this.prisma.state.applications.map((a) =>
        [
          a.id,
          a.fullName,
          a.email,
          a.phone,
          a.collegeProgramId,
          a.preferredIntake,
          a.gpaOrPercentage,
          a.status,
          a.createdAt.toISOString(),
        ]
          .map(escapeCsv)
          .join(','),
      );
      return [headers.join(','), ...rows].join('\n');
    }

    throw new BadRequestException(
      'Unsupported export entity. Allowed: users, universities, colleges, applications',
    );
  }
}

@ApiTags('Admin Panel')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('stats')
  @ApiOperation({ summary: 'Get Admin dashboard statistics and trends' })
  getStats() {
    return this.adminService.getDashboardStats();
  }

  @Get('users')
  @ApiOperation({ summary: 'Paginated list of all users (filter by role/status/deleted)' })
  listUsers(@Query(new ZodValidationPipe(usersQuery)) query: any) {
    return this.adminService.listUsers(query);
  }

  @Patch('users/:id/status')
  @ApiOperation({ summary: 'Suspend or activate a user account' })
  updateUserStatus(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id') id: string,
    @Body('status', new ZodValidationPipe(z.nativeEnum(UserStatus))) status: UserStatus,
  ) {
    return this.adminService.updateUserStatus(actor, id, status);
  }

  @Delete('users/:id')
  @ApiOperation({ summary: 'Soft-delete or hard-delete (?hard=true) a user' })
  deleteUser(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id') id: string,
    @Query('hard', new ZodValidationPipe(z.enum(['true', 'false']).optional())) hard?: string,
  ) {
    return this.adminService.deleteUser(actor, id, hard === 'true');
  }

  @Post('users/:id/reset-password')
  @ApiOperation({ summary: 'Reset a student, university or college account password' })
  resetUserPassword(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(adminResetPasswordSchema)) body: { newPassword: string },
  ) {
    return this.adminService.resetUserPassword(actor, id, body.newPassword);
  }

  @Post('users/:id/restore')
  @ApiOperation({ summary: 'Restore a soft-deleted user' })
  restoreUser(@CurrentUser() actor: AuthenticatedUser, @Param('id') id: string) {
    return this.adminService.restoreUser(actor, id);
  }

  @Get('universities')
  @ApiOperation({ summary: 'Paginated list of universities for Admin moderation' })
  listUniversities(@Query(new ZodValidationPipe(institutionsQuery)) query: any) {
    return this.adminService.listUniversitiesAdmin(query);
  }

  @Patch('universities/:id/approval')
  @ApiOperation({ summary: 'Approve, reject, or suspend a university registration' })
  updateUniversityApproval(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id') id: string,
    @Body('approvalStatus', new ZodValidationPipe(z.nativeEnum(ApprovalStatus))) approvalStatus: ApprovalStatus,
  ) {
    return this.adminService.updateUniversityApproval(actor, id, approvalStatus);
  }

  @Delete('universities/:id')
  @ApiOperation({ summary: 'Soft-delete or hard-delete (?hard=true) a university' })
  deleteUniversity(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id') id: string,
    @Query('hard', new ZodValidationPipe(z.enum(['true', 'false']).optional())) hard?: string,
  ) {
    return this.adminService.deleteUniversity(actor, id, hard === 'true');
  }

  @Post('universities/:id/restore')
  @ApiOperation({ summary: 'Restore a soft-deleted university' })
  restoreUniversity(@CurrentUser() actor: AuthenticatedUser, @Param('id') id: string) {
    return this.adminService.restoreUniversity(actor, id);
  }

  @Get('colleges')
  @ApiOperation({ summary: 'Paginated list of colleges for Admin moderation' })
  listColleges(@Query(new ZodValidationPipe(institutionsQuery)) query: any) {
    return this.adminService.listCollegesAdmin(query);
  }

  @Patch('colleges/:id/approval')
  @ApiOperation({ summary: 'Approve, reject, or suspend a college registration' })
  updateCollegeApproval(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id') id: string,
    @Body('approvalStatus', new ZodValidationPipe(z.nativeEnum(ApprovalStatus))) approvalStatus: ApprovalStatus,
  ) {
    return this.adminService.updateCollegeApproval(actor, id, approvalStatus);
  }

  @Delete('colleges/:id')
  @ApiOperation({ summary: 'Soft-delete or hard-delete (?hard=true) a college' })
  deleteCollege(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id') id: string,
    @Query('hard', new ZodValidationPipe(z.enum(['true', 'false']).optional())) hard?: string,
  ) {
    return this.adminService.deleteCollege(actor, id, hard === 'true');
  }

  @Post('colleges/:id/restore')
  @ApiOperation({ summary: 'Restore a soft-deleted college' })
  restoreCollege(@CurrentUser() actor: AuthenticatedUser, @Param('id') id: string) {
    return this.adminService.restoreCollege(actor, id);
  }

  @Get('restore-requests')
  @ApiOperation({ summary: 'List restore and approval requests from soft-deleted universities and colleges' })
  listRestoreRequests() {
    return this.adminService.listRestoreRequests();
  }

  @Get('audit-logs')
  @ApiOperation({ summary: 'Paginated audit log of all administrator actions' })
  listAuditLogs(@Query(new ZodValidationPipe(listQuery)) query: any) {
    return this.adminService.listAuditLogs(query);
  }

  @Post('reload-db')
  @ApiOperation({ summary: 'Reload in-memory working set directly from PostgreSQL' })
  reloadFromDatabase(@CurrentUser() actor: AuthenticatedUser) {
    return this.adminService.reloadFromDatabase(actor);
  }

  @Get('export/:entity')
  @ApiOperation({ summary: 'Export users, universities, colleges, or applications as CSV' })
  exportCsv(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('entity') entity: string,
    @Res() res: Response,
  ) {
    const csv = this.adminService.exportCsv(actor, entity);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="collegenepal-${entity}.csv"`);
    res.send(csv);
  }
}

@Module({
  controllers: [AdminController],
  providers: [AdminService],
  exports: [AdminService],
})
export class AdminModule {}

