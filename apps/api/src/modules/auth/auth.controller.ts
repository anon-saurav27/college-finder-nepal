import { z } from 'zod';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UsePipes,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';
import {
  changePasswordSchema,
  loginSchema,
  registerUserSchema,
  UserRole,
} from '@collegenepal/shared';
import { AuthService } from './auth.service';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { AuthenticatedUser, CurrentUser, Public } from '../../common/decorators';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  private setAuthCookies(
    res: Response,
    tokens: { accessToken: string; refreshToken: string; csrfToken: string },
  ) {
    const isProd = process.env.NODE_ENV === 'production';
    res.cookie('cn_access_token', tokens.accessToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      maxAge: 15 * 60 * 1000,
      path: '/',
    });
    res.cookie('cn_refresh_token', tokens.refreshToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/',
    });
    res.cookie('cn_csrf_token', tokens.csrfToken, {
      httpOnly: false, // Readable by web client to send in X-CSRF-Token header
      secure: isProd,
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/',
    });
  }

  @Public()
  @Post('register')
  @ApiOperation({ summary: 'Register a User, College, or University account' })
  @UsePipes(new ZodValidationPipe(registerUserSchema))
  async register(@Body() body: any) {
    return this.authService.register(body);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'General login endpoint (supports optional expectedRole)' })
  @UsePipes(new ZodValidationPipe(loginSchema))
  async login(
    @Body() body: any,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(body, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
    this.setAuthCookies(res, result);
    return result;
  }

  @Public()
  @Post('login/user')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Student / Applicant dedicated login flow' })
  @UsePipes(new ZodValidationPipe(loginSchema))
  async loginUser(
    @Body() body: any,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(
      { ...body, expectedRole: UserRole.USER },
      { ipAddress: req.ip, userAgent: req.headers['user-agent'] },
    );
    this.setAuthCookies(res, result);
    return result;
  }

  @Public()
  @Post('login/college')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'College dedicated login flow' })
  @UsePipes(new ZodValidationPipe(loginSchema))
  async loginCollege(
    @Body() body: any,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(
      { ...body, expectedRole: UserRole.COLLEGE },
      { ipAddress: req.ip, userAgent: req.headers['user-agent'] },
    );
    this.setAuthCookies(res, result);
    return result;
  }

  @Public()
  @Post('login/university')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'University dedicated login flow' })
  @UsePipes(new ZodValidationPipe(loginSchema))
  async loginUniversity(
    @Body() body: any,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(
      { ...body, expectedRole: UserRole.UNIVERSITY },
      { ipAddress: req.ip, userAgent: req.headers['user-agent'] },
    );
    this.setAuthCookies(res, result);
    return result;
  }

  @Public()
  @Post('login/admin')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Admin dedicated login flow' })
  @UsePipes(new ZodValidationPipe(loginSchema))
  async loginAdmin(
    @Body() body: any,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(
      { ...body, expectedRole: UserRole.ADMIN },
      { ipAddress: req.ip, userAgent: req.headers['user-agent'] },
    );
    this.setAuthCookies(res, result);
    return result;
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate refresh token and issue new access token' })
  async refresh(
    @Body('refreshToken', new ZodValidationPipe(z.string().min(1).max(256).optional())) bodyRefreshToken: string | undefined,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const token = bodyRefreshToken || req.cookies?.cn_refresh_token;
    const result = await this.authService.refreshTokens(token, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
    this.setAuthCookies(res, result);
    return result;
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Logout and revoke refresh token' })
  async logout(
    @Body('refreshToken', new ZodValidationPipe(z.string().min(1).max(256).optional())) bodyRefreshToken: string | undefined,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const token = bodyRefreshToken || req.cookies?.cn_refresh_token;
    res.clearCookie('cn_access_token', { path: '/' });
    res.clearCookie('cn_refresh_token', { path: '/' });
    res.clearCookie('cn_csrf_token', { path: '/' });
    return this.authService.logout(token);
  }

  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Change password for authenticated user' })
  @UsePipes(new ZodValidationPipe(changePasswordSchema))
  async changePassword(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { currentPassword: string; newPassword: string },
  ) {
    return this.authService.changePassword(user.sub, body.currentPassword, body.newPassword);
  }

  @Public()
  @Get('dashboard-role')
  dashboardRole(@Req() req: Request) {
    return this.authService.getDashboardRole(req.cookies?.cn_refresh_token);
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current authenticated user profile' })
  async getMe(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.getMe(user.sub);
  }
}

