import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import { PrismaService } from '../src/prisma/prisma.service';
import { seedDatabase } from '../prisma/seed';
import { ApprovalStatus, UserStatus } from '@collegenepal/shared';

describe('Phase 6: Admin Panel, Approvals, Soft/Hard Delete, Audit Logs, and CSV Export', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await seedDatabase(prisma);
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login/admin')
      .send({
        email: 'admin@collegenepal.edu.np',
        password: 'AdminNepal#2026',
      });
    adminToken = login.body.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  it('lets an admin reset student and institution passwords and ends existing sessions', async () => {
    const server = app.getHttpServer();
    const password = 'DemoReset#2026';
    for (const [portal, email, previous] of [
      ['user', 'user1@gmail.com', 'user1@123'],
      ['university', 'tu@edupool.com', 'tu@123'],
      ['college', 'admissions@sxc.edu.np', 'CollegeNepal#2026'],
    ]) {
      const login = () => request(server).post('/api/v1/auth/login/' + portal);
      const session = await login().send({ email, password: previous }).expect(200);
      const path = '/api/v1/admin/users/' + session.body.user.id + '/reset-password';
      const payload = { newPassword: password };
      await request(server).post(path).send(payload).expect(401);
      await request(server).post(path).set('Authorization', 'Bearer ' + session.body.accessToken).send(payload).expect(403);
      await request(server).post(path).set('Authorization', 'Bearer ' + adminToken).send({ newPassword: 'short' }).expect(400);
      await request(server).post(path).set('Authorization', 'Bearer ' + adminToken).send(payload).expect(201);
      await request(server).get('/api/v1/auth/me').set('Authorization', 'Bearer ' + session.body.accessToken).expect(401);
      await login().send({ email, password: previous }).expect(401);
      await login().send({ email, password }).expect(200);
    }
    expect(prisma.state.auditLogs.filter(log => log.action === 'USER_PASSWORD_RESET')).toHaveLength(3);
  });

  it('retrieves dashboard stats, approves PENDING college registration, and logs audit trail', async () => {
    // Register a new college (starts PENDING)
    const regCol = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'info@newcollege.edu.np',
        password: 'NewCollegePass#2026',
        fullName: 'New College Principal',
        role: 'COLLEGE',
        collegeName: 'Himalayan IT College',
        affiliatedUniversityId: '10000000-0000-4000-8000-000000000001',
      });
    expect(regCol.status).toBe(201);
    const collegeId = regCol.body.college.id;

    // Check Admin stats show 1 pending college
    const statsBefore = await request(app.getHttpServer())
      .get('/api/v1/admin/stats')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(statsBefore.status).toBe(200);
    expect(statsBefore.body.pendingApprovals.colleges).toBe(1);

    // Admin approves the college
    const approveRes = await request(app.getHttpServer())
      .patch(`/api/v1/admin/colleges/${collegeId}/approval`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ approvalStatus: ApprovalStatus.APPROVED });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.approvalStatus).toBe(ApprovalStatus.APPROVED);

    // Audit log recorded
    const auditRes = await request(app.getHttpServer())
      .get('/api/v1/admin/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(auditRes.status).toBe(200);
    expect(auditRes.body.data.some((l: any) => l.action === 'COLLEGE_APPROVED')).toBe(true);
  });

  it('supports user suspend, soft delete with restore, hard delete, and CSV export', async () => {
    const studentId = '00000000-0000-4000-8000-000000000004';

    // Suspend user
    const suspendRes = await request(app.getHttpServer())
      .patch(`/api/v1/admin/users/${studentId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: UserStatus.SUSPENDED });
    expect(suspendRes.status).toBe(200);
    expect(suspendRes.body.status).toBe(UserStatus.SUSPENDED);

    // Soft delete user
    const softDel = await request(app.getHttpServer())
      .delete(`/api/v1/admin/users/${studentId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(softDel.status).toBe(200);

    // Restore soft-deleted user
    const restoreRes = await request(app.getHttpServer())
      .post(`/api/v1/admin/users/${studentId}/restore`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(restoreRes.status).toBe(201);
    expect(restoreRes.body.deletedAt).toBeNull();

    // Export CSV
    const csvRes = await request(app.getHttpServer())
      .get('/api/v1/admin/export/colleges')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toMatch(/text\/csv/);
    expect(csvRes.text).toContain("St. Xavier's College, Maitighar");
  });

  it('supports server-side search and pagination across admin lists and university affiliated colleges', async () => {
    const colSearch = await request(app.getHttpServer())
      .get('/api/v1/admin/colleges?q=Xavier&page=1&limit=5')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(colSearch.status).toBe(200);
    expect(colSearch.body.data.length).toBeGreaterThanOrEqual(1);
    expect(colSearch.body.data[0].universityName).toBe('Tribhuvan University');
    expect(colSearch.body.meta.limit).toBe(5);

    const uniSearch = await request(app.getHttpServer())
      .get('/api/v1/admin/universities?q=Tribhuvan&page=1&limit=5')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(uniSearch.status).toBe(200);
    expect(uniSearch.body.data.some((u: any) => u.name.includes('Tribhuvan University'))).toBe(true);

    const userSearch = await request(app.getHttpServer())
      .get('/api/v1/admin/users?q=admin&page=1&limit=5')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(userSearch.status).toBe(200);
    expect(
      userSearch.body.data.some((u: any) => u.email === 'admin@collegenepal.edu.np'),
    ).toBe(true);

    const affiliatedSearch = await request(app.getHttpServer())
      .get('/api/v1/universities/10000000-0000-4000-8000-000000000001/colleges?q=Xavier&page=1&limit=5')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(affiliatedSearch.status).toBe(200);
    expect(
      affiliatedSearch.body.data.some((c: any) => c.name.includes("St. Xavier's")),
    ).toBe(true);
  });
});

