import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { ApplicationStatus, StructureType } from '@collegenepal/shared';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import { PrismaService } from '../src/prisma/prisma.service';
import { seedDatabase } from '../prisma/seed';

describe('Soft-Deleted University & College Dashboard Lockdown and Restore Requests', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let tuTokenBefore: string;
  let sxcTokenBefore: string;
  let studentToken: string;
  let tuId: string;
  let sxcId: string;
  let programId: string;
  let offeringId: string;
  let levelId: string;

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

    const adminRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login/admin')
      .send({ email: 'admin@collegenepal.edu.np', password: 'AdminNepal#2026' })
      .expect(200);
    adminToken = adminRes.body.accessToken;

    const tuRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login/university')
      .send({ email: 'tu@edupool.com', password: 'tu@123' })
      .expect(200);
    tuTokenBefore = tuRes.body.accessToken;
    tuId = tuRes.body.user.universityId;

    const colRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login/college')
      .send({ email: 'admissions@sxc.edu.np', password: 'CollegeNepal#2026' })
      .expect(200);
    sxcTokenBefore = colRes.body.accessToken;
    sxcId = colRes.body.user.collegeId;

    const stuRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login/user')
      .send({ email: 'aarav.sharma@student.edu.np', password: 'StudentNepal#2026' })
      .expect(200);
    studentToken = stuRes.body.accessToken;

    programId = prisma.state.programs.find((p) => p.universityId === tuId)!.id;
    offeringId = prisma.state.collegePrograms.find((cp) => cp.collegeId === sxcId)!.id;
    levelId = prisma.state.programLevels[0].id;
  });

  afterAll(async () => {
    await app.close();
  });

  it('blocks all dashboard actions when soft-deleted and unlocks only after restore request & admin approval', async () => {
    // Student creates an application & question before soft delete
    const appRes = await request(app.getHttpServer())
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
    const appId = appRes.body.id;

    const qRes = await request(app.getHttpServer())
      .post(`/api/v1/community/colleges/${sxcId}/questions`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ question: 'Is morning shift available for BSc CSIT students?' })
      .expect(201);
    const questionId = qRes.body.id;

    // Create an unused TU program so adding an offering would be valid except for soft delete
    const newProg = await request(app.getHttpServer())
      .post('/api/v1/programs')
      .set('Authorization', `Bearer ${tuTokenBefore}`)
      .send({
        levelId,
        name: 'Bachelor of Data Engineering',
        code: 'BDE-99',
        structureType: StructureType.SEMESTER,
        durationUnits: 8,
      })
      .expect(201);

    // Admin soft-deletes both TU and SXC
    await request(app.getHttpServer())
      .delete(`/api/v1/admin/universities/${tuId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    await request(app.getHttpServer())
      .delete(`/api/v1/admin/colleges/${sxcId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    // Pre-deletion tokens must still be blocked from all dashboard mutations
    await request(app.getHttpServer())
      .post('/api/v1/programs')
      .set('Authorization', `Bearer ${tuTokenBefore}`)
      .send({
        levelId,
        name: 'Blocked Program',
        code: 'BLK-101',
        structureType: StructureType.SEMESTER,
        durationUnits: 8,
      })
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/api/v1/universities/${tuId}`)
      .set('Authorization', `Bearer ${tuTokenBefore}`)
      .send({ website: 'https://tu.example.edu.np' })
      .expect(403);

    await request(app.getHttpServer())
      .post(`/api/v1/colleges/${sxcId}/programs`)
      .set('Authorization', `Bearer ${sxcTokenBefore}`)
      .send({ programId: newProg.body.id, seats: 40 })
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/api/v1/community/questions/${questionId}/answer`)
      .set('Authorization', `Bearer ${sxcTokenBefore}`)
      .send({ answer: 'Should not succeed while deleted.' })
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/api/v1/applications/${appId}/status`)
      .set('Authorization', `Bearer ${sxcTokenBefore}`)
      .send({ status: ApplicationStatus.UNDER_REVIEW })
      .expect(403);

    // Fresh login exposes institutionDeleted=true and null institution IDs
    const tuReLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login/university')
      .send({ email: 'tu@edupool.com', password: 'tu@123' })
      .expect(200);
    expect(tuReLogin.body.user).toMatchObject({
      universityId: null,
      institutionDeleted: true,
      deletedInstitutionType: 'UNIVERSITY',
      deletedInstitutionId: tuId,
      restoreRequested: false,
    });
    const tuTokenAfter = tuReLogin.body.accessToken;

    const sxcReLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login/college')
      .send({ email: 'admissions@sxc.edu.np', password: 'CollegeNepal#2026' })
      .expect(200);
    expect(sxcReLogin.body.user).toMatchObject({
      collegeId: null,
      institutionDeleted: true,
      deletedInstitutionType: 'COLLEGE',
      deletedInstitutionId: sxcId,
      restoreRequested: false,
    });
    const sxcTokenAfter = sxcReLogin.body.accessToken;

    // /me/profile returns isSoftDeleted metadata
    const tuMe = await request(app.getHttpServer())
      .get('/api/v1/universities/me/profile')
      .set('Authorization', `Bearer ${tuTokenAfter}`)
      .expect(200);
    expect(tuMe.body).toMatchObject({ id: tuId, isSoftDeleted: true, restoreRequested: false });

    const sxcMe = await request(app.getHttpServer())
      .get('/api/v1/colleges/me/profile')
      .set('Authorization', `Bearer ${sxcTokenAfter}`)
      .expect(200);
    expect(sxcMe.body).toMatchObject({ id: sxcId, isSoftDeleted: true, restoreRequested: false });

    // Submit restore & approval requests to Admin
    await request(app.getHttpServer())
      .post('/api/v1/universities/me/restore-request')
      .set('Authorization', `Bearer ${tuTokenAfter}`)
      .send({ reason: 'Accidental removal; requesting restoration and approval.' })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/colleges/me/restore-request')
      .set('Authorization', `Bearer ${sxcTokenAfter}`)
      .send({ reason: 'Verified affiliation active; please restore.' })
      .expect(201);

    // Admin sees both restore requests
    const queueRes = await request(app.getHttpServer())
      .get('/api/v1/admin/restore-requests')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(queueRes.body.total).toBe(2);
    expect(queueRes.body.data.map((r: any) => r.entityType).sort()).toEqual([
      'COLLEGE',
      'UNIVERSITY',
    ]);

    // Admin approves & restores both
    await request(app.getHttpServer())
      .post(`/api/v1/admin/universities/${tuId}/restore`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/admin/colleges/${sxcId}/restore`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(201);

    const queueAfter = await request(app.getHttpServer())
      .get('/api/v1/admin/restore-requests')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(queueAfter.body.total).toBe(0);

    // Re-login confirms restored access & dashboard actions work again
    const tuRestoredLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login/university')
      .send({ email: 'tu@edupool.com', password: 'tu@123' })
      .expect(200);
    expect(tuRestoredLogin.body.user.institutionDeleted).toBe(false);
    expect(tuRestoredLogin.body.user.universityId).toBe(tuId);

    const sxcRestoredLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login/college')
      .send({ email: 'admissions@sxc.edu.np', password: 'CollegeNepal#2026' })
      .expect(200);
    expect(sxcRestoredLogin.body.user.institutionDeleted).toBe(false);
    expect(sxcRestoredLogin.body.user.collegeId).toBe(sxcId);

    await request(app.getHttpServer())
      .patch(`/api/v1/universities/${tuId}`)
      .set('Authorization', `Bearer ${tuRestoredLogin.body.accessToken}`)
      .send({ contactPhone: '+977-014330433' })
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/api/v1/applications/${appId}/status`)
      .set('Authorization', `Bearer ${sxcRestoredLogin.body.accessToken}`)
      .send({ status: ApplicationStatus.UNDER_REVIEW })
      .expect(200);
  });
});
