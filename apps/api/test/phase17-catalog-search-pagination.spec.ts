import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import { PrismaService } from '../src/prisma/prisma.service';
import { seedDatabase } from '../prisma/seed';

describe('Phase 17: Directory Search, Multi-Facet Filtration, Sorting & Pagination', () => {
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
  });

  beforeEach(async () => {
    await seedDatabase(prisma);
  });

  afterAll(async () => {
    await app.close();
  });

  it('filters, sorts, and paginates /universities', async () => {
    const page1 = await request(app.getHttpServer()).get(
      '/api/v1/universities?page=1&limit=3&sortBy=collegeCount&sortOrder=desc',
    );
    expect(page1.status).toBe(200);
    expect(page1.body.data).toHaveLength(3);
    expect(page1.body.meta.total).toBe(8);
    expect(page1.body.meta.totalPages).toBe(3);
    expect(page1.body.data[0].name).toBe('Tribhuvan University');

    const cityRes = await request(app.getHttpServer()).get(
      '/api/v1/universities?city=Pokhara',
    );
    expect(cityRes.status).toBe(200);
    expect(cityRes.body.data.some((u: any) => u.slug === 'pokhara-university')).toBe(true);
  });

  it('filters, sorts, and paginates /colleges and /colleges/map', async () => {
    const colRes = await request(app.getHttpServer()).get(
      '/api/v1/colleges?page=1&limit=4&city=Kathmandu&accreditation=UGC%20Nepal&sortBy=name&sortOrder=asc',
    );
    expect(colRes.status).toBe(200);
    expect(colRes.body.data.length).toBeGreaterThan(0);
    expect(colRes.body.data.length).toBeLessThanOrEqual(4);
    expect(colRes.body.meta.page).toBe(1);
    expect(
      colRes.body.data.every((c: any) =>
        `${c.cityName || ''} ${c.address || ''}`.toLowerCase().includes('kathmandu'),
      ),
    ).toBe(true);

    const mapRes = await request(app.getHttpServer()).get(
      '/api/v1/colleges/map?accreditation=NEC',
    );
    expect(mapRes.status).toBe(200);
    expect(mapRes.body.data.length).toBeGreaterThanOrEqual(3);
    expect(
      mapRes.body.data.every(
        (p: any) => typeof p.latitude === 'number' && typeof p.longitude === 'number',
      ),
    ).toBe(true);
  });

  it('filters, sorts, and paginates /programs and /search/offerings with city & stream', async () => {
    const progRes = await request(app.getHttpServer()).get(
      '/api/v1/programs?page=1&limit=5&level=Bachelor&stream=Management&sortBy=collegeCount&sortOrder=desc',
    );
    expect(progRes.status).toBe(200);
    expect(progRes.body.data.length).toBeGreaterThan(0);
    expect(progRes.body.data.length).toBeLessThanOrEqual(5);
    expect(
      progRes.body.data.every((p: any) => p.levelName === 'Bachelor'),
    ).toBe(true);
    expect(Array.isArray(progRes.body.data[0].sampleColleges)).toBe(true);
    expect(progRes.body.data[0].sampleColleges.length).toBeGreaterThan(0);

    const detailRes = await request(app.getHttpServer()).get(
      `/api/v1/programs/${encodeURIComponent(progRes.body.data[0].slug)}`,
    );
    expect(detailRes.status).toBe(200);
    expect(Array.isArray(detailRes.body.offeringColleges)).toBe(true);
    expect(detailRes.body.offeringColleges.length).toBeGreaterThan(0);

    const colPageRes = await request(app.getHttpServer()).get(
      `/api/v1/programs/${encodeURIComponent(progRes.body.data[0].slug)}/colleges?page=1&limit=2`,
    );
    expect(colPageRes.status).toBe(200);
    expect(colPageRes.body.data.length).toBeGreaterThan(0);
    expect(colPageRes.body.data.length).toBeLessThanOrEqual(2);
    expect(colPageRes.body.meta.page).toBe(1);
    expect(colPageRes.body.meta.total).toBeGreaterThanOrEqual(colPageRes.body.data.length);
    expect(colPageRes.body.meta.totalPages).toBeGreaterThanOrEqual(1);

    const offRes = await request(app.getHttpServer()).get(
      '/api/v1/search/offerings?city=Lalitpur&page=1&limit=4',
    );
    expect(offRes.status).toBe(200);
    expect(offRes.body.data.length).toBeGreaterThan(0);
    expect(
      offRes.body.data.every((o: any) =>
        `${o.college.cityName} ${o.college.address}`.toLowerCase().includes('lalitpur'),
      ),
    ).toBe(true);
  });
});
