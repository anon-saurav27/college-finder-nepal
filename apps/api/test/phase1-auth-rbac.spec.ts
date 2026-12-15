import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import { PrismaService } from '../src/prisma/prisma.service';
import { AuthService } from '../src/modules/auth/auth.service';
import { ApprovalStatus, UserRole, UserStatus } from '@collegenepal/shared';

describe('Phase 1: Backend Foundation, Auth, RBAC, Token Rotation, Lockout', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let authService: AuthService;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    prisma = app.get(PrismaService);
    authService = app.get(AuthService);
  });

  beforeEach(async () => {
    prisma.resetDatabase();
    const now = new Date();
    // Seed an Admin and a University for registration/affiliation tests
    prisma.state.users.push({
      id: '11111111-1111-4111-8111-111111111111',
      email: 'admin@collegenepal.edu.np',
      passwordHash: await authService.hashPassword('AdminStrongPass#2026'),
      fullName: 'System Administrator',
      phone: '+977-9841000001',
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
      failedLoginAttempts: 0,
      lockedUntil: null,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    });

    prisma.state.universities.push({
      id: '22222222-2222-4222-8222-222222222222',
      userId: null,
      name: 'Tribhuvan University',
      slug: 'tribhuvan-university',
      description: 'Oldest university in Nepal',
      logoUrl: null,
      bannerUrl: null,
      website: 'https://tu.edu.np',
      contactEmail: 'info@tu.edu.np',
      contactPhone: '+977-014330433',
      address: 'Kirtipur, Kathmandu',
      cityId: null,
      establishedYear: 1959,
      approvalStatus: ApprovalStatus.APPROVED,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    });
  });

  it('preserves the login deadline on refresh and ends dashboard access on logout', async () => {
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login/admin')
      .send({ email: 'admin@collegenepal.edu.np', password: 'AdminStrongPass#2026' }).expect(200);
    const initial = prisma.state.refreshTokens[0];
    const deadline = new Date(Date.now() + 60000);
    initial.expiresAt = deadline;
    const rotated = await request(app.getHttpServer()).post('/api/v1/auth/refresh')
      .send({ refreshToken: login.body.refreshToken }).expect(200);
    expect(prisma.state.refreshTokens[1].expiresAt).toEqual(deadline);
    const cookie = 'cn_refresh_token=' + rotated.body.refreshToken;
    await request(app.getHttpServer()).get('/api/v1/auth/dashboard-role').set('Cookie', cookie)
      .expect(200, { role: 'ADMIN' });
    await request(app.getHttpServer()).post('/api/v1/auth/logout').send({ refreshToken: rotated.body.refreshToken }).expect(200);
    await request(app.getHttpServer()).get('/api/v1/auth/dashboard-role').set('Cookie', cookie).expect(401);
  });

  afterAll(async () => {
    await app.close();
  });

  it('enforces strong password policy (min 10 chars, upper, lower, digit, symbol, breach list)', async () => {
    // Weak password
    const weakRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'student@example.com',
        password: 'short',
        fullName: 'Aarav Sharma',
        role: 'USER',
      });
    expect(weakRes.status).toBe(400);

    // Breached password
    const breachRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'student@example.com',
        password: 'Password123!',
        fullName: 'Aarav Sharma',
        role: 'USER',
      });
    expect(breachRes.status).toBe(400);
    expect(breachRes.body.message).toMatch(/breach/i);
  });

  it('registers a student (ACTIVE) who can immediately sign in', async () => {
    const regRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'student@example.com',
        password: 'ValidStudent#2026',
        fullName: 'Aarav Sharma',
        phone: '+977-9841234567',
        role: 'USER',
      });

    expect(regRes.status).toBe(201);
    expect(regRes.body.user.status).toBe(UserStatus.ACTIVE);
    await request(app.getHttpServer()).post('/api/v1/auth/login/user')
      .send({ email: 'student@example.com', password: 'ValidStudent#2026' }).expect(200);
  });

  it('registers a University and a College in PENDING status until Admin approves', async () => {
    const uniRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'registrar@ku.edu.np',
        password: 'UniSecurePassword#2026',
        fullName: 'KU Registrar',
        role: 'UNIVERSITY',
        universityName: 'Kathmandu University',
      });
    expect(uniRes.status).toBe(201);
    expect(uniRes.body.user.status).toBe(UserStatus.PENDING);
    expect(uniRes.body.university.approvalStatus).toBe(ApprovalStatus.PENDING);

    const colRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'info@stxavier.edu.np',
        password: 'ColSecurePassword#2026',
        fullName: 'St Xavier Admin',
        role: 'COLLEGE',
        collegeName: 'St. Xavier College',
        affiliatedUniversityId: '22222222-2222-4222-8222-222222222222',
      });
    expect(colRes.status).toBe(201);
    expect(colRes.body.user.status).toBe(UserStatus.PENDING);
    expect(colRes.body.college.approvalStatus).toBe(ApprovalStatus.PENDING);
  });

  it('enforces 4 separate role login flows and rejects wrong-role portal logins with 403', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'student@example.com',
        password: 'ValidStudent#2026',
        fullName: 'Aarav Sharma',
        role: 'USER',
      });

    // Student trying to log in via Admin portal -> 403
    const wrongPortal = await request(app.getHttpServer())
      .post('/api/v1/auth/login/admin')
      .send({
        email: 'student@example.com',
        password: 'ValidStudent#2026',
      });
    expect(wrongPortal.status).toBe(403);

    // Student logging in via User portal -> 200
    const rightPortal = await request(app.getHttpServer())
      .post('/api/v1/auth/login/user')
      .send({
        email: 'student@example.com',
        password: 'ValidStudent#2026',
      });
    expect(rightPortal.status).toBe(200);
    expect(rightPortal.body.accessToken).toBeDefined();
    expect(rightPortal.body.refreshToken).toBeDefined();
  });

  it('rotates refresh tokens and revokes entire family on replay attack', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login/admin')
      .send({
        email: 'admin@collegenepal.edu.np',
        password: 'AdminStrongPass#2026',
      });
    expect(loginRes.status).toBe(200);
    const firstRefresh = loginRes.body.refreshToken;

    // First rotation succeeds
    const rot1 = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: firstRefresh });
    expect(rot1.status).toBe(200);
    const secondRefresh = rot1.body.refreshToken;
    expect(secondRefresh).not.toBe(firstRefresh);

    // Replaying firstRefresh triggers reuse detection -> 401 and revokes secondRefresh too!
    const replayRes = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: firstRefresh });
    expect(replayRes.status).toBe(401);

    // Now secondRefresh is also revoked
    const afterReplayRes = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: secondRefresh });
    expect(afterReplayRes.status).toBe(401);
  });

  it('locks account for 15 minutes after 5 failed login attempts', async () => {
    for (let i = 1; i <= 4; i++) {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login/admin')
        .send({
          email: 'admin@collegenepal.edu.np',
          password: 'WrongPassword#123',
        });
      expect(res.status).toBe(401);
    }

    // 5th failed attempt triggers 429 lockout
    const fifthRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login/admin')
      .send({
        email: 'admin@collegenepal.edu.np',
        password: 'WrongPassword#123',
      });
    expect(fifthRes.status).toBe(429);

    // Even with correct password, account remains locked
    const lockedRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login/admin')
      .send({
        email: 'admin@collegenepal.edu.np',
        password: 'AdminStrongPass#2026',
      });
    expect(lockedRes.status).toBe(429);
  });

  it('lets a previously enrolled admin sign in with the existing password', async () => {
    const admin = prisma.state.users.find(user => user.role === UserRole.ADMIN)!;
    Object.assign(admin, { totpEnabled: true, totpSecret: 'retired-fixture-secret' });
    const api = request(app.getHttpServer());
    await api.post('/api/v1/auth/login/admin')
      .send({ email: admin.email, password: 'IncorrectPassword!42' }).expect(401);
    const login = await api.post('/api/v1/auth/login/admin')
      .send({ email: admin.email, password: 'AdminStrongPass#2026' }).expect(200);
    expect(login.body.user.id).toBe(admin.id);
    expect(login.body.user).not.toHaveProperty('totpSecret');
    expect(login.body.user).not.toHaveProperty('totpEnabled');
  });

  it('signs in an admin with a password and removes the retired account endpoints', async () => {
    const api = request(app.getHttpServer());
    const login = await api.post('/api/v1/auth/login/admin')
      .send({ email: 'admin@collegenepal.edu.np', password: 'AdminStrongPass#2026' }).expect(200);
    expect(login.body.user.role).toBe(UserRole.ADMIN);
    for (const route of ['verify-email', 'forgot-password', 'reset-password', '2fa/setup', '2fa/enable']) {
      await api.post('/api/v1/auth/' + route).set('Authorization', 'Bearer ' + login.body.accessToken).expect(404);
    }
    await api.get('/api/v1/admin/email-logs').set('Authorization', 'Bearer ' + login.body.accessToken).expect(404);
    await api.post('/api/v1/admin/email-logs/old/resend').set('Authorization', 'Bearer ' + login.body.accessToken).expect(404);
  });
});
