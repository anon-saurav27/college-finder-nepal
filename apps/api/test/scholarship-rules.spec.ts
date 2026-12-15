import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import { PrismaService } from '../src/prisma/prisma.service';
import { seedDatabase } from '../prisma/seed';

describe('College-Configured Course Scholarship Rules & Estimator', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let collegeToken: string;
  let sxcCollegeId: string;
  const offeringId = '40000000-0000-4000-8000-000000000001';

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
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login/college')
      .send({
        email: 'admissions@sxc.edu.np',
        password: 'CollegeNepal#2026',
      })
      .expect(200);
    collegeToken = loginRes.body.accessToken;
    sxcCollegeId = loginRes.body.user.collegeId;
  });

  afterAll(async () => {
    await app.close();
  });

  it('persists seatsCount, minGpa, and meritTier on course scholarships and drives estimateFees dynamically', async () => {
    const patchRes = await request(app.getHttpServer())
      .patch(`/api/v1/colleges/${sxcCollegeId}/programs/${offeringId}`)
      .set('Authorization', `Bearer ${collegeToken}`)
      .send({
        scholarships: [
          {
            title: 'Entrance Top 10% Full Merit',
            type: 'Entrance Merit',
            percentage: 50,
            seatsCount: 3,
            minGpa: 3.6,
            meritTier: 'top10',
            criteria: '3 students with +2 GPA >= 3.60 and Top 10% entrance rank',
          },
          {
            title: '+2 Distinction Result Merit',
            type: 'Merit (+2 Result)',
            percentage: 30,
            seatsCount: 5,
            minGpa: 3.6,
            meritTier: 'any',
            criteria: '5 students with +2 Distinction GPA >= 3.60',
          },
          {
            title: 'Provincial / Inclusive Quota',
            type: 'Inclusive / Need Quota',
            percentage: 25,
            seatsCount: 2,
            minGpa: 2.8,
            meritTier: 'any',
            criteria: '2 students under inclusive or financial-need quota',
          },
        ],
      })
      .expect(200);

    expect(patchRes.body.scholarships).toHaveLength(3);
    expect(patchRes.body.scholarships[0]).toMatchObject({
      title: 'Entrance Top 10% Full Merit',
      seatsCount: 3,
      minGpa: 3.6,
      meritTier: 'top10',
    });

    const endpoint = `/api/v1/colleges/offerings/${offeringId}/estimate`;

    // 1. High +2 GPA (3.8) + Top 10% Entrance Rank -> Top 10% tier (50%, 3 seats)
    const top10 = await request(app.getHttpServer())
      .get(endpoint)
      .query({ gpa: 3.8, entranceTier: 'top10', needQuota: false, includeHostel: false })
      .expect(200);
    expect(top10.body.mode).toBe('college_rules');
    expect(top10.body.totalScholarshipSeats).toBe(10);
    expect(top10.body.appliedPct).toBe(50);
    expect(top10.body.matchedScholarship).toMatchObject({
      title: 'Entrance Top 10% Full Merit',
      seatsCount: 3,
      percentage: 50,
      eligible: true,
    });

    // 2. High +2 GPA (3.7) + Standard Pass -> misses Top 10%, matches +2 Distinction (30%, 5 seats)
    const distinction = await request(app.getHttpServer())
      .get(endpoint)
      .query({ gpa: 3.7, entranceTier: 'pass', needQuota: false, includeHostel: false })
      .expect(200);
    expect(distinction.body.mode).toBe('college_rules');
    expect(distinction.body.appliedPct).toBe(30);
    expect(distinction.body.matchedScholarship).toMatchObject({
      title: '+2 Distinction Result Merit',
      seatsCount: 5,
      percentage: 30,
    });
    const top10Tier = distinction.body.evaluatedTiers.find(
      (t: any) => t.title === 'Entrance Top 10% Full Merit',
    );
    expect(top10Tier.eligible).toBe(false);
    expect(top10Tier.reason).toContain('Top 10% Entrance Rank');

    // 3. Lower GPA (2.9) + Standard Pass + Inclusive Quota -> matches Inclusive Quota (25%, 2 seats)
    const quota = await request(app.getHttpServer())
      .get(endpoint)
      .query({ gpa: 2.9, entranceTier: 'pass', needQuota: true, includeHostel: false })
      .expect(200);
    expect(quota.body.appliedPct).toBe(25);
    expect(quota.body.matchedScholarship).toMatchObject({
      title: 'Provincial / Inclusive Quota',
      seatsCount: 2,
      percentage: 25,
    });

    // 4. Lower GPA (2.6) + Standard Pass + No Quota -> 0% appliedPct, unmet reasons shown
    const none = await request(app.getHttpServer())
      .get(endpoint)
      .query({ gpa: 2.6, entranceTier: 'pass', needQuota: false, includeHostel: false })
      .expect(200);
    expect(none.body.appliedPct).toBe(0);
    expect(none.body.matchedScholarship).toBeNull();
    expect(none.body.evaluatedTiers.every((t: any) => t.eligible === false && t.reason.length > 0)).toBe(
      true,
    );
  });
});
