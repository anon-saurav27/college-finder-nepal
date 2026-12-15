import { signingSecret } from './signing-secret';
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { IS_PUBLIC_KEY, ROLES_KEY, AuthenticatedUser } from './decorators';
import { UserRole, UserStatus } from '@collegenepal/shared';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const request = context.switchToHttp().getRequest();
    const token = this.extractToken(request);

    if (!token) {
      if (isPublic) return true;
      throw new UnauthorizedException('Authentication token is missing');
    }

    try {
      const secret =
        signingSecret('JWT_ACCESS_SECRET');
      const payload = await this.jwtService.verifyAsync<AuthenticatedUser & { sid: string }>(token, {
        secret,
      });

      const dbUser = this.prisma.state.users.find(
        (u) => u.id === payload.sub && u.deletedAt === null,
      );

      if (!dbUser) {
        throw new UnauthorizedException('User account no longer exists');
      }

      if (dbUser.status === UserStatus.SUSPENDED) {
        throw new ForbiddenException('Your account has been suspended by an administrator');
      }

      if (!this.prisma.state.refreshTokens.some(session =>
        session.userId === dbUser.id && session.familyId === payload.sid &&
        !session.isRevoked && session.expiresAt > new Date()
      )) throw new UnauthorizedException('Your session has ended');

      // Attach tenant IDs dynamically
      const university =
        dbUser.role === UserRole.UNIVERSITY
          ? this.prisma.state.universities.find((u) => u.userId === dbUser.id && !u.deletedAt)
          : undefined;
      const college =
        dbUser.role === UserRole.COLLEGE
          ? this.prisma.state.colleges.find((c) => c.userId === dbUser.id && !c.deletedAt)
          : undefined;

      request.user = {
        sub: dbUser.id,
        email: dbUser.email,
        role: dbUser.role,
        universityId: university?.id || null,
        collegeId: college?.id || null,
      } satisfies AuthenticatedUser;

      return true;
    } catch (err) {
      if (err instanceof ForbiddenException) {
        throw err;
      }
      if (isPublic) {
        return true;
      }
      throw new UnauthorizedException('Invalid or expired authentication token');
    }
  }

  private extractToken(request: any): string | undefined {
    const authHeader = request.headers?.authorization;
    if (authHeader && typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      return authHeader.slice(7).trim();
    }
    if (request.cookies?.cn_access_token) {
      return request.cookies.cn_access_token;
    }
    return undefined;
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user: AuthenticatedUser | undefined = request.user;
    if (!user) {
      throw new UnauthorizedException('Authentication required');
    }

    if (!requiredRoles.includes(user.role)) {
      throw new ForbiddenException(
        `Insufficient permissions. Required role(s): ${requiredRoles.join(', ')}`,
      );
    }

    return true;
  }
}

@Injectable()
export class CsrfGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const method = (request.method || 'GET').toUpperCase();
    if (['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      return true;
    }

    // Enforce Double-Submit CSRF verification when request relies on cookie authentication
    // (or when x-enforce-csrf header is present)
    const usesCookieAuth =
      Boolean(request.cookies?.cn_access_token || request.cookies?.cn_refresh_token) &&
      !(typeof request.headers?.authorization === 'string' && /^Bearer \S+$/.test(request.headers.authorization) && request.user);

    if (usesCookieAuth || request.headers?.['x-enforce-csrf'] === 'true') {
      const cookieCsrf = request.cookies?.cn_csrf_token;
      const headerCsrf = request.headers?.['x-csrf-token'];
      if (!cookieCsrf || !headerCsrf || cookieCsrf !== headerCsrf) {
        throw new ForbiddenException('Invalid or missing CSRF token');
      }
    }

    return true;
  }
}

