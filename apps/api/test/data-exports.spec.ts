import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as XLSX from 'xlsx';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import { PrismaService } from '../src/prisma/prisma.service';
import { seedDatabase } from '../prisma/seed';

const binaryParser = (res: any, callback: any) => {
  const chunks: Buffer[] = [];
  res.on('data', (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
  res.on('end', () => callback(null, Buffer.concat(chunks)));
};

describe('Role-Scoped CSV, Excel (XLSX), and PDF Data Exports', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let tuToken: string;
  let sxcToken: string;
  let studentToken: string;
  let tuId: string;
  let kuName: string;
  let sxcId: string;
  let sxcName: string;
  let nonSxcCollegeName: string;
  let offeringId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await seedDatabase(prisma);

    const adminRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login/admin')
      .send({ email: 'admin@collegenepal.edu.np', password: 'AdminNepal#2026' })
      .expect(200);
    adminToken = adminRes.body.accessToken;

    const tuRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login/university')
      .send({ email: 'tu@edupool.com', password: 'tu@123' })
      .expect(200);
    tuToken = tuRes.body.accessToken;
    tuId = tuRes.body.user.universityId;

    const colRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login/college')
      .send({ email: 'admissions@sxc.edu.np', password: 'CollegeNepal#2026' })
      .expect(200);
    sxcToken = colRes.body.accessToken;
    sxcId = colRes.body.user.collegeId;

    const stuRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login/user')
      .send({ email: 'aarav.sharma@student.edu.np', password: 'StudentNepal#2026' })
      .expect(200);
    studentToken = stuRes.body.accessToken;

    const ku = prisma.state.universities.find((u) => u.id !== tuId && !u.deletedAt)!;
    kuName = ku.name;
    const sxc = prisma.state.colleges.find((c) => c.id === sxcId)!;
    sxcName = sxc.name;
    const otherCol = prisma.state.colleges.find((c) => c.id !== sxcId && !c.deletedAt)!;
    nonSxcCollegeName = otherCol.name;
    offeringId = prisma.state.collegePrograms.find((cp) => cp.collegeId === sxcId)!.id;

    // Seed an application so applications exports always have data
    await request(app.getHttpServer())
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        collegeProgramId: offeringId,
        preferredIntake: 'September 2026',
        fullName: 'Aarav Sharma',
        email: 'aarav.sharma@student.edu.np',
        phone: '+977-9841234567',
        dateOfBirth: '2005-04-15',
        gender: 'Male',
        address: 'Baneshwor, Kathmandu',
        gpaOrPercentage: 3.6,
        previousInstitution: 'Trinity',
        passingYear: 2025,
        consentGiven: true,
      })
      .expect(201);
  });

  it('allows Admin to export universities, colleges, courses, offerings, applications, users, and all bundle in CSV, XLSX, and PDF', async () => {
    for (const dataset of [
      'universities',
      'colleges',
      'courses',
      'offerings',
      'applications',
      'users',
      'all',
    ]) {
      // CSV
      const csvRes = await request(app.getHttpServer())
        .get(`/api/v1/exports/${dataset}?format=csv`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect(csvRes.headers['content-type']).toContain('text/csv');
      expect(csvRes.headers['content-disposition']).toMatch(
        new RegExp(`attachment; filename="collegenepal-admin-${dataset}-.*\\.csv"`),
      );
      expect(csvRes.text.length).toBeGreaterThan(30);
      expect(csvRes.text).not.toContain('passwordHash');

      // XLSX
      const xlsxRes = await request(app.getHttpServer())
        .get(`/api/v1/exports/${dataset}?format=xlsx`)
        .set('Authorization', `Bearer ${adminToken}`)
        .buffer(true)
        .parse(binaryParser)
        .expect(200);
      expect(xlsxRes.headers['content-type']).toContain(
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      expect(xlsxRes.headers['content-disposition']).toMatch(/\.xlsx"$/);
      const wb = XLSX.read(xlsxRes.body, { type: 'buffer' });
      expect(wb.SheetNames).toContain('Summary');
      expect(wb.SheetNames.length).toBeGreaterThanOrEqual(dataset === 'all' ? 7 : 2);

      // PDF
      const pdfRes = await request(app.getHttpServer())
        .get(`/api/v1/exports/${dataset}?format=pdf`)
        .set('Authorization', `Bearer ${adminToken}`)
        .buffer(true)
        .parse(binaryParser)
        .expect(200);
      expect(pdfRes.headers['content-type']).toContain('application/pdf');
      expect(pdfRes.headers['content-disposition']).toMatch(/\.pdf"$/);
      const pdfText = (pdfRes.body as Buffer).toString('latin1');
      expect(pdfText.startsWith('%PDF-1.4')).toBe(true);
      expect(pdfText.trimEnd().endsWith('%%EOF')).toBe(true);
    }
  });

  it('scopes University (TU) exports strictly to TU data across CSV, XLSX, and PDF and blocks users dataset', async () => {
    for (const dataset of ['courses', 'colleges', 'universities', 'offerings', 'all']) {
      const csvRes = await request(app.getHttpServer())
        .get(`/api/v1/exports/${dataset}?format=csv`)
        .set('Authorization', `Bearer ${tuToken}`)
        .expect(200);
      expect(csvRes.text).not.toContain(kuName);

      const xlsxRes = await request(app.getHttpServer())
        .get(`/api/v1/exports/${dataset}?format=xlsx`)
        .set('Authorization', `Bearer ${tuToken}`)
        .buffer(true)
        .parse(binaryParser)
        .expect(200);
      const wb = XLSX.read(xlsxRes.body, { type: 'buffer' });
      expect(wb.SheetNames).toContain('Summary');

      const pdfRes = await request(app.getHttpServer())
        .get(`/api/v1/exports/${dataset}?format=pdf`)
        .set('Authorization', `Bearer ${tuToken}`)
        .buffer(true)
        .parse(binaryParser)
        .expect(200);
      expect((pdfRes.body as Buffer).toString('latin1').startsWith('%PDF-1.4')).toBe(true);
    }

    await request(app.getHttpServer())
      .get('/api/v1/exports/users?format=csv')
      .set('Authorization', `Bearer ${tuToken}`)
      .expect(403);
  });

  it('scopes College (SXC) exports strictly to SXC data across CSV, XLSX, and PDF and blocks users dataset', async () => {
    for (const dataset of ['courses', 'colleges', 'universities', 'applications', 'all']) {
      const csvRes = await request(app.getHttpServer())
        .get(`/api/v1/exports/${dataset}?format=csv`)
        .set('Authorization', `Bearer ${sxcToken}`)
        .expect(200);
      expect(csvRes.text).not.toContain(nonSxcCollegeName);
      if (dataset === 'colleges' || dataset === 'all') {
        expect(csvRes.text).toContain(sxcName);
      }

      const xlsxRes = await request(app.getHttpServer())
        .get(`/api/v1/exports/${dataset}?format=xlsx`)
        .set('Authorization', `Bearer ${sxcToken}`)
        .buffer(true)
        .parse(binaryParser)
        .expect(200);
      const wb = XLSX.read(xlsxRes.body, { type: 'buffer' });
      expect(wb.SheetNames).toContain('Summary');

      const pdfRes = await request(app.getHttpServer())
        .get(`/api/v1/exports/${dataset}?format=pdf`)
        .set('Authorization', `Bearer ${sxcToken}`)
        .buffer(true)
        .parse(binaryParser)
        .expect(200);
      expect((pdfRes.body as Buffer).toString('latin1').startsWith('%PDF-1.4')).toBe(true);
    }

    await request(app.getHttpServer())
      .get('/api/v1/exports/users?format=csv')
      .set('Authorization', `Bearer ${sxcToken}`)
      .expect(403);
  });

  it('enforces Student RBAC block and validates format and dataset parameters', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/exports/courses?format=csv')
      .set('Authorization', `Bearer ${studentToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/exports/courses?format=xml')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(400);

    await request(app.getHttpServer())
      .get('/api/v1/exports/unknown-entity?format=csv')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(400);
  });

  it('blocks soft-deleted college exports and respects Admin includeDeleted flag', async () => {
    await request(app.getHttpServer())
      .delete(`/api/v1/admin/colleges/${sxcId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    for (const fmt of ['csv', 'xlsx', 'pdf']) {
      await request(app.getHttpServer())
        .get(`/api/v1/exports/courses?format=${fmt}`)
        .set('Authorization', `Bearer ${sxcToken}`)
        .expect(403);
    }

    const activeOnlyCsv = await request(app.getHttpServer())
      .get('/api/v1/exports/colleges?format=csv')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(activeOnlyCsv.text).not.toContain(sxcName);

    const withDeletedCsv = await request(app.getHttpServer())
      .get('/api/v1/exports/colleges?format=csv&includeDeleted=true')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(withDeletedCsv.text).toContain(sxcName);
    expect(withDeletedCsv.text).toContain('Soft-Deleted');

    await request(app.getHttpServer())
      .post(`/api/v1/admin/colleges/${sxcId}/restore`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(201);

    await request(app.getHttpServer())
      .get('/api/v1/exports/courses?format=pdf')
      .set('Authorization', `Bearer ${sxcToken}`)
      .buffer(true)
      .parse(binaryParser)
      .expect(200);
  });

  it('mints short-lived signed export links for mobile downloads and enforces tampering/soft-delete checks', async () => {
    for (const fmt of ['csv', 'xlsx', 'pdf'] as const) {
      const linkRes = await request(app.getHttpServer())
        .post('/api/v1/exports/link')
        .set('Authorization', `Bearer ${tuToken}`)
        .send({ dataset: 'courses', format: fmt })
        .expect(201);
      expect(linkRes.body.downloadPath).toContain('/exports/download/');
      expect(linkRes.body.filename).toMatch(new RegExp(`\\.${fmt}$`));

      const dlRes = await request(app.getHttpServer())
        .get(`/api/v1${linkRes.body.downloadPath}`)
        .buffer(true)
        .parse(binaryParser)
        .expect(200);
      if (fmt === 'pdf') {
        expect((dlRes.body as Buffer).toString('latin1').startsWith('%PDF-1.4')).toBe(true);
      } else if (fmt === 'xlsx') {
        const wb = XLSX.read(dlRes.body, { type: 'buffer' });
        expect(wb.SheetNames).toContain('Summary');
      } else {
        expect((dlRes.body as Buffer).toString('utf-8')).not.toContain(kuName);
      }
    }

    await request(app.getHttpServer())
      .get('/api/v1/exports/download/tampered.token')
      .expect(401);

    await request(app.getHttpServer())
      .delete(`/api/v1/admin/colleges/${sxcId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/exports/link')
      .set('Authorization', `Bearer ${sxcToken}`)
      .send({ dataset: 'courses', format: 'pdf' })
      .expect(403);
  });
});
