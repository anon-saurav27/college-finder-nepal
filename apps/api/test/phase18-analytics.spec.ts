import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import { PrismaService } from '../src/prisma/prisma.service';
import { seedDatabase } from '../prisma/seed';
import { AnalyticsEventType } from '@collegenepal/shared';

describe('Phase 18: College Analytics Funnel & Lead CRM CSV Export', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let studentToken: string;
  let sxcCollegeToken: string;
  let adminToken: string;

  const sxcCollegeId = '30000000-0000-4000-8000-000000000001';
  const pulchowkCollegeId = '30000000-0000-4000-8000-000000000006';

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

    const stuLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login/user')
      .send({
        email: 'aarav.sharma@student.edu.np',
        password: 'StudentNepal#2026',
      });
    studentToken = stuLogin.body.accessToken;

    const colLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login/college')
      .send({
        email: 'admissions@sxc.edu.np',
        password: 'CollegeNepal#2026',
      });
    sxcCollegeToken = colLogin.body.accessToken;

    const admLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login/admin')
      .send({
        email: 'admin@collegenepal.edu.np',
        password: 'AdminNepal#2026',
      });
    adminToken = admLogin.body.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  it('tracks analytics events, computes funnel conversion metrics, exports CSV leads, and enforces college isolation', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/analytics/track')
      .send({ collegeId: sxcCollegeId, eventType: AnalyticsEventType.PAGE_VIEW });

    // Downloading brochure also increments BROCHURE_DOWNLOAD analytics
    await request(app.getHttpServer()).get(
      '/api/v1/hub/pdf/college/st-xaviers-college-maitighar',
    );

    const funnelRes = await request(app.getHttpServer())
      .get(`/api/v1/analytics/college/${sxcCollegeId}`)
      .set('Authorization', `Bearer ${sxcCollegeToken}`);
    expect(funnelRes.status).toBe(200);
    expect(funnelRes.body.pageViews).toBeGreaterThanOrEqual(1);
    expect(funnelRes.body.brochureDownloads).toBeGreaterThanOrEqual(1);
    expect(funnelRes.body).not.toHaveProperty('visitBookings');

    // SXC cannot access Pulchowk analytics or CSV (IDOR check)
    const idorAnalytics = await request(app.getHttpServer())
      .get(`/api/v1/analytics/college/${pulchowkCollegeId}`)
      .set('Authorization', `Bearer ${sxcCollegeToken}`);
    expect(idorAnalytics.status).toBe(403);

    // CSV export
    const csvRes = await request(app.getHttpServer())
      .get(`/api/v1/analytics/college/${sxcCollegeId}/export-csv`)
      .set('Authorization', `Bearer ${sxcCollegeToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('LeadType,Name,Email,Phone,Program,Status,CreatedAt');

    // Admin can access any college analytics
    const adminFunnel = await request(app.getHttpServer())
      .get(`/api/v1/analytics/college/${pulchowkCollegeId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminFunnel.status).toBe(200);

    // Confirm legacy payment endpoints do not exist
    const legacyPay = await request(app.getHttpServer())
      .get('/api/v1/payments/my')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(legacyPay.status).toBe(404);
  });
});
