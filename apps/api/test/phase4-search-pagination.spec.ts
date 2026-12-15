import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import { PrismaService } from '../src/prisma/prisma.service';
import { seedDatabase } from '../prisma/seed';

describe('Phase 4: Search, Multi-Facet Filtering, Compare, Favorites & Pagination', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let studentToken: string;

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
      .post('/api/v1/auth/login/user')
      .send({
        email: 'aarav.sharma@student.edu.np',
        password: 'StudentNepal#2026',
      });
    studentToken = login.body.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns homepage stats, featured universities, featured colleges, and popular offerings', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/search/home');
    expect(res.status).toBe(200);
    expect(res.body.stats.universitiesCount).toBe(8);
    expect(res.body.stats.collegesCount).toBe(15);
    expect(res.body.stats.offeringsCount).toBe(17);
    expect(res.body.featuredUniversities.length).toBeGreaterThan(0);
    expect(res.body.popularOfferings.length).toBeGreaterThan(0);
  });

  it('supports keyword search, level/structure/hostel/fee filters, and server-side pagination', async () => {
    // Keyword search for BIT
    const bitRes = await request(app.getHttpServer()).get(
      '/api/v1/search/offerings?q=BIT&page=1&limit=2',
    );
    expect(bitRes.status).toBe(200);
    expect(bitRes.body.meta.page).toBe(1);
    expect(bitRes.body.meta.limit).toBe(2);
    expect(bitRes.body.meta.total).toBe(3); // SXC BIT (TU), PMC BIT (TU), KCC BIT (PU)
    expect(bitRes.body.data).toHaveLength(2);
    expect(bitRes.body.meta.hasNextPage).toBe(true);

    // Filter by YEARLY structure
    const yearlyRes = await request(app.getHttpServer()).get(
      '/api/v1/search/offerings?structureType=YEARLY',
    );
    expect(yearlyRes.status).toBe(200);
    expect(yearlyRes.body.data).toHaveLength(1);
    expect(yearlyRes.body.data[0].program.code).toBe('BBS');

    // Filter by hostelAvailable=true and fee range
    const hostelRes = await request(app.getHttpServer()).get(
      '/api/v1/search/offerings?hostelAvailable=true&maxFee=700000',
    );
    expect(hostelRes.status).toBe(200);
    expect(
      hostelRes.body.data.every(
        (item: any) =>
          item.college.hostel?.isAvailable === true &&
          item.feeStructure.totalEstimatedFee <= 700000,
      ),
    ).toBe(true);

    // Reject pagination limit > 50
    const overLimitRes = await request(app.getHttpServer()).get(
      '/api/v1/search/offerings?limit=500',
    );
    expect(overLimitRes.status).toBe(400);
  });

  it('compares up to 3 college programs side by side and rejects > 3 programs', async () => {
    const compareRes = await request(app.getHttpServer()).get(
      '/api/v1/search/compare?ids=40000000-0000-4000-8000-000000000001,40000000-0000-4000-8000-000000000003,40000000-0000-4000-8000-000000000007',
    );
    expect(compareRes.status).toBe(200);
    expect(compareRes.body.count).toBe(3);

    const tooManyRes = await request(app.getHttpServer()).get(
      '/api/v1/search/compare?ids=40000000-0000-4000-8000-000000000001,40000000-0000-4000-8000-000000000002,40000000-0000-4000-8000-000000000003,40000000-0000-4000-8000-000000000004',
    );
    expect(tooManyRes.status).toBe(400);
  });

  it('allows authenticated students to save, list, and remove favourite programs', async () => {
    const cpId = '40000000-0000-4000-8000-000000000001';

    const addRes = await request(app.getHttpServer())
      .post(`/api/v1/favorites/${cpId}`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(addRes.status).toBe(201);

    const listRes = await request(app.getHttpServer())
      .get('/api/v1/favorites')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0].collegeProgramId).toBe(cpId);

    const delRes = await request(app.getHttpServer())
      .delete(`/api/v1/favorites/${cpId}`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(delRes.status).toBe(200);
  });
});

