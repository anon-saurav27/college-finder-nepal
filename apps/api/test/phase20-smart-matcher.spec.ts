import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import { PrismaService } from '../src/prisma/prisma.service';
import { seedDatabase } from '../prisma/seed';

describe('Phase 20: Smart Course & College Matcher Engine', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    await seedDatabase(prisma);
  });

  it('caps the fee waiver at the published percentage and excludes fixed fees', async () => {
    const id = '40000000-0000-4000-8000-000000000001';
    const fee = prisma.state.feeStructures.find(f => f.collegeProgramId === id)!;
    const endpoint = '/api/v1/colleges/offerings/' + id + '/estimate';
    const inputs = { gpa: 4, entranceTier: 'top10', needQuota: true, includeHostel: false };
    const response = await request(app.getHttpServer()).get(endpoint).query(inputs).expect(200);
    const max = Math.max(0, ...prisma.state.scholarships.filter(s => s.collegeProgramId === id).map(s => Number(s.percentage)));
    const savings = Math.round((fee.totalEstimatedFee - fee.admissionFee - Number(fee.otherFees || 0)) * max / 100);
    expect(response.body).toMatchObject({ appliedPct: max, hostelTotal: 0, estimatedSavings: savings, allInTotal: fee.totalEstimatedFee - savings });
    await request(app.getHttpServer()).get(endpoint).query({ ...inputs, gpa: 5 }).expect(400);
  });

  afterAll(async () => {
    await app.close();
  });

  it('ranks Science + High GPA + IT & Computing offerings cleanly with eligibility and scholarship savings', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/search/recommend')
      .send({
        level: 'Bachelor',
        stream: 'Science',
        gpa: 3.7,
        interest: 'IT & Computing',
        maxBudgetNpr: 1500000,
        needsScholarship: true,
        limit: 8,
      });

    expect(res.status).toBe(201);
    expect(Array.isArray(res.body.matches)).toBe(true);
    expect(res.body.matches.length).toBeGreaterThan(0);
    expect(res.body.totalEvaluated).toBeGreaterThan(0);

    const matches = res.body.matches;
    for (let i = 1; i < matches.length; i++) {
      expect(matches[i - 1].matchScore).toBeGreaterThanOrEqual(matches[i].matchScore);
    }

    const top = matches[0];
    expect(top.eligibilityStatus).toBe('ELIGIBLE');
    expect(top.estimatedScholarshipPct).toBeGreaterThanOrEqual(20);
    expect(top.matchReasons.length).toBeGreaterThan(0);
    expect(top.offering?.program?.name?.toLowerCase()).toMatch(/csit|bit|bca|computer|software/);
    expect(Array.isArray(top.offering?.program?.syllabus)).toBe(true);
    expect(top.offering?.program?.syllabus.length).toBe(0);

    expect(res.body.evaluationMeta).toBeDefined();
    expect(res.body.evaluationMeta.evaluationMs).toBeGreaterThanOrEqual(0);
    expect(res.body.evaluationMeta.eligibleCount).toBeGreaterThan(0);
    expect(res.body.evaluationMeta.uniqueCollegesInTop).toBeGreaterThan(0);
    expect(res.body.evaluationMeta.avgMatchScore).toBeGreaterThan(0);
    expect(Array.isArray(res.body.improvementTips)).toBe(true);

    expect(top.scoreBreakdown).toBeDefined();
    expect(top.scoreBreakdown.eligibility).toEqual({ score: 28, max: 28 });
    expect(top.scoreBreakdown.budget.max).toBe(20);
    expect(top.scoreBreakdown.interest.max).toBe(16);
  });

  it('serves Server-Timing and ETag 304 Not Modified on cached public GET endpoints', async () => {
    const first = await request(app.getHttpServer()).get('/api/v1/search/home');
    expect(first.status).toBe(200);
    expect(first.headers['server-timing']).toMatch(/app;dur=\d+\.\d+/);
    const etag = first.headers['etag'];
    expect(typeof etag).toBe('string');
    expect(etag).toMatch(/^W\/"/);

    const second = await request(app.getHttpServer())
      .get('/api/v1/search/home')
      .set('If-None-Match', etag);
    expect(second.status).toBe(304);
    expect(second.headers['server-timing']).toMatch(/app;dur=\d+\.\d+/);
  });

  it('serves instant multi-entity autocomplete via GET /search/suggest and decision analysis on GET /search/compare', async () => {
    const suggest = await request(app.getHttpServer()).get('/api/v1/search/suggest?q=csit');
    expect(suggest.status).toBe(200);
    expect(suggest.body.programs.length).toBeGreaterThan(0);
    expect(typeof suggest.body.tookMs).toBe('number');
    expect(suggest.headers['server-timing']).toMatch(/app;dur=\d+\.\d+/);
    expect(suggest.headers['etag']).toMatch(/^W\/"/);

    const offRes = await request(app.getHttpServer()).get('/api/v1/search/offerings?limit=3');
    const ids = (offRes.body.data || []).slice(0, 2).map((o: any) => o.id);
    expect(ids.length).toBe(2);

    const cmp = await request(app.getHttpServer()).get(
      `/api/v1/search/compare?ids=${encodeURIComponent(ids.join(','))}`,
    );
    expect(cmp.status).toBe(200);
    expect(cmp.body.count).toBe(2);
    expect(cmp.body.analysis).toBeDefined();
    expect(cmp.body.analysis.bestValueId).toBeTruthy();
    expect(cmp.body.analysis.verdictSummary).toMatch(/value/i);
    expect(cmp.body.analysis.itemMetrics[ids[0]]).toBeDefined();
  });

  it('matches Management students seeking Business & Management programs', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/search/recommend')
      .send({
        level: 'Bachelor',
        stream: 'Management',
        gpa: 3.3,
        interest: 'Business & Management',
        maxBudgetNpr: 1200000,
        limit: 6,
      });

    expect(res.status).toBe(201);
    expect(res.body.matches.length).toBeGreaterThan(0);
    expect(res.body.matches[0].offering?.program?.name?.toLowerCase()).toMatch(/bba|bbs|bbm|business|management/);
  });

  it('rejects out-of-range GPA payloads with HTTP 400', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/search/recommend')
      .send({
        gpa: 4.8,
      });

    expect(res.status).toBe(400);
  });
});
