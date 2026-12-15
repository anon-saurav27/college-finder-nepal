import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import { PrismaService } from '../src/prisma/prisma.service';
import { seedDatabase } from '../prisma/seed';
import { ApplicationStatus } from '@collegenepal/shared';

describe('Phase 5: Application Flow ("Apply Here"), Secure Uploads, Signed URLs & Admission Updates', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let studentToken: string;
  let sxcCollegeToken: string;

  const sxcBitOfferingId = '40000000-0000-4000-8000-000000000001';
  const sxcCollegeId = '30000000-0000-4000-8000-000000000001';
  const pmcCollegeId = '30000000-0000-4000-8000-000000000002';

  // Genuine PDF magic byte header (%PDF-1.4 ...)
  const validPdfBuffer = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF');
  // Genuine PNG magic byte header (\x89PNG\r\n\x1a\n ...)
  const validPngBuffer = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  ]);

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
  });

  afterAll(async () => {
    await app.close();
  });

  it('submits an application with PDF & PNG documents and allows secure signed URL download', async () => {
    const applyRes = await request(app.getHttpServer())
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${studentToken}`)
      .field('collegeProgramId', sxcBitOfferingId)
      .field('preferredIntake', 'September 2026')
      .field('fullName', 'Aarav Sharma')
      .field('email', 'aarav.sharma@student.edu.np')
      .field('phone', '+977-9841234567')
      .field('dateOfBirth', '2005-04-15')
      .field('gender', 'Male')
      .field('address', 'Baneshwor, Kathmandu')
      .field('gpaOrPercentage', '3.65')
      .field('previousInstitution', 'Trinity International College')
      .field('passingYear', '2025')
      .field('entranceScore', '84')
      .field('statementOfPurpose', 'Passionate about software engineering in Nepal.')
      .field('consentGiven', 'true')
      .field('docTypes', 'CITIZENSHIP_ID,TRANSCRIPT')
      .attach('documents', validPdfBuffer, {
        filename: 'citizenship.pdf',
        contentType: 'application/pdf',
      })
      .attach('documents', validPngBuffer, {
        filename: 'transcript.png',
        contentType: 'image/png',
      });

    expect(applyRes.status).toBe(201);
    expect(applyRes.body.status).toBe(ApplicationStatus.SUBMITTED);
    expect(applyRes.body.documents).toHaveLength(2);


    // Download the document using the signed URL
    const signedUrl: string = applyRes.body.documents[0].signedDownloadUrl;
    const relativePath = signedUrl.replace(/^https?:\/\/[^/]+/, '');
    const dlRes = await request(app.getHttpServer()).get(relativePath);
    expect(dlRes.status).toBe(200);
    expect(dlRes.headers['content-type']).toMatch(/application\/pdf/);

    // Tampering with signed URL signature -> 403 Forbidden
    const tamperedPath = relativePath.replace(/sig=[a-f0-9]+/, 'sig=deadbeef');
    const tamperedRes = await request(app.getHttpServer()).get(tamperedPath);
    expect(tamperedRes.status).toBe(403);

    // Prevent duplicate application for same user + collegeProgram + intake -> 409 Conflict
    const dupRes = await request(app.getHttpServer())
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        collegeProgramId: sxcBitOfferingId,
        preferredIntake: 'September 2026',
        fullName: 'Aarav Sharma',
        email: 'aarav.sharma@student.edu.np',
        phone: '+977-9841234567',
        dateOfBirth: '2005-04-15',
        gender: 'Male',
        address: 'Baneshwor, Kathmandu',
        gpaOrPercentage: 3.65,
        previousInstitution: 'Trinity International College',
        passingYear: 2025,
        consentGiven: true,
      });
    expect(dupRes.status).toBe(409);

    // Prevent duplicate application for same user + collegeProgram even on a different intake -> 409 Conflict
    const diffIntakeDup = await request(app.getHttpServer())
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        collegeProgramId: sxcBitOfferingId,
        preferredIntake: 'Spring 2027',
        fullName: 'Aarav Sharma',
        email: 'aarav.sharma@student.edu.np',
        phone: '+977-9841234567',
        dateOfBirth: '2005-04-15',
        gender: 'Male',
        address: 'Baneshwor, Kathmandu',
        gpaOrPercentage: 3.65,
        previousInstitution: 'Trinity International College',
        passingYear: 2025,
        consentGiven: true,
      });
    expect(diffIntakeDup.status).toBe(409);
    expect(String(diffIntakeDup.body?.message || '')).toMatch(/already applied for this course/i);
  });

  it('allows College to view its inbox, blocks cross-college IDOR, updates status, and shows the decision only to the applicant', async () => {
    const applyRes = await request(app.getHttpServer())
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        collegeProgramId: sxcBitOfferingId,
        preferredIntake: 'September 2026',
        fullName: 'Aarav Sharma',
        email: 'aarav.sharma@student.edu.np',
        phone: '+977-9841234567',
        dateOfBirth: '2005-04-15',
        gender: 'Male',
        address: 'Baneshwor, Kathmandu',
        gpaOrPercentage: 3.65,
        previousInstitution: 'Trinity International College',
        passingYear: 2025,
        consentGiven: true,
      });
    const appId = applyRes.body.id;

    // College views own applications
    const inboxRes = await request(app.getHttpServer())
      .get(`/api/v1/applications/college/${sxcCollegeId}`)
      .set('Authorization', `Bearer ${sxcCollegeToken}`);
    expect(inboxRes.status).toBe(200);
    expect(inboxRes.body.data).toHaveLength(1);

    // College tries to view another college's applications (IDOR) -> 403
    const idorInbox = await request(app.getHttpServer())
      .get(`/api/v1/applications/college/${pmcCollegeId}`)
      .set('Authorization', `Bearer ${sxcCollegeToken}`);
    expect(idorInbox.status).toBe(403);

    const otherCollege = await request(app.getHttpServer()).post('/api/v1/auth/login/college')
      .send({ email: 'kcc@edupool.com', password: 'kcc@123' }).expect(200);
    await request(app.getHttpServer()).patch(`/api/v1/applications/${appId}/status`)
      .set('Authorization', `Bearer ${otherCollege.body.accessToken}`).send({ status: ApplicationStatus.ACCEPTED }).expect(403);
    await request(app.getHttpServer()).patch(`/api/v1/applications/${appId}/status`)
      .set('Authorization', `Bearer ${sxcCollegeToken}`).send({ status: ApplicationStatus.UNDER_REVIEW }).expect(200);
    const university = await request(app.getHttpServer()).post('/api/v1/auth/login/university')
      .send({email:'tu@edupool.com', password:'tu@123'}).expect(200);
    await request(app.getHttpServer()).get(`/api/v1/applications/college/${sxcCollegeId}`)
      .set('Authorization', `Bearer ${university.body.accessToken}`).expect(200);
    const decisionUrl = `/api/v1/applications/${appId}/status`;
    const collegeAuth = `Bearer ${sxcCollegeToken}`;
    const award = { scholarshipPct: 25, feeWaiver: 10000 };
    const decision = { status: ApplicationStatus.ACCEPTED, award };
    await request(app.getHttpServer()).patch(decisionUrl).set('Authorization', `Bearer ${university.body.accessToken}`)
      .send(decision).expect(403);
    await request(app.getHttpServer()).patch(decisionUrl).set('Authorization', collegeAuth)
      .send({ ...decision, status: ApplicationStatus.UNDER_REVIEW }).expect(400);
    await request(app.getHttpServer()).patch(decisionUrl).set('Authorization', collegeAuth)
      .send({ ...decision, award: { scholarshipPct: 101, feeWaiver: 0 } }).expect(400);
    await request(app.getHttpServer()).patch(decisionUrl).set('Authorization', collegeAuth)
      .send({ ...decision, award: { scholarshipPct: 100, feeWaiver: 75001 } }).expect(400);
    await request(app.getHttpServer()).patch(decisionUrl).set('Authorization', collegeAuth)
      .send({ ...decision, expectedPayable: 1 }).expect(409);
    // The receiving college approves an application that is under review.
    const statusRes = await request(app.getHttpServer())
      .patch(`/api/v1/applications/${appId}/status`)
      .set('Authorization', `Bearer ${sxcCollegeToken}`)
      .send({
        status: ApplicationStatus.ACCEPTED,
        award,
        expectedPayable: 477500,
        collegeInternalNotes: 'Strong IOST entrance score and GPA.',
      });
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.status).toBe(ApplicationStatus.ACCEPTED);
    expect(statusRes.body.award).toEqual({ ...award, eligibleTuition: 550000, programFee: 625000,
      scholarshipAmount: 137500, payable: 477500, currency: 'NPR' });
    prisma.state.feeStructures.find(f => f.collegeProgramId === sxcBitOfferingId)!.totalEstimatedFee += 1000;
    const retry = await request(app.getHttpServer()).patch(decisionUrl).set('Authorization', collegeAuth)
      .send(decision).expect(200);
    expect(retry.body.award).toEqual(statusRes.body.award);
    await request(app.getHttpServer()).patch(decisionUrl).set('Authorization', collegeAuth)
      .send({ ...decision, award: { scholarshipPct: 50, feeWaiver: 0 } }).expect(409);

    await request(app.getHttpServer()).patch(`/api/v1/applications/${appId}/status`)
      .set('Authorization', `Bearer ${university.body.accessToken}`)
      .send({status: ApplicationStatus.ACCEPTED}).expect(200);
    expect(prisma.state.applicationStatusHistory.filter((entry) =>
      entry.applicationId === appId && entry.toStatus === ApplicationStatus.ACCEPTED,
    )).toHaveLength(1);
    const studentInbox = await request(app.getHttpServer()).get('/api/v1/applications/my')
      .set('Authorization', `Bearer ${studentToken}`).expect(200);
    expect(studentInbox.body.data[0]).toMatchObject({ id: appId, status: ApplicationStatus.ACCEPTED, collegeProgramId: sxcBitOfferingId });
    expect(studentInbox.body.data[0].preferredIntake).toBe('September 2026');
    expect(studentInbox.body.data[0].award).toEqual(statusRes.body.award);
    const receipt = await request(app.getHttpServer()).get(`/api/v1/hub/pdf/application/${appId}`)
      .set('Authorization', `Bearer ${studentToken}`).expect(200);
    expect(receipt.body.toString('latin1')).toContain('Program fee payable: NPR 477500');
    expect(studentInbox.body.data[0].offering.program.name).toBeTruthy();
    expect(JSON.stringify(studentInbox.body)).not.toContain('Strong IOST');
    const otherStudent = await request(app.getHttpServer()).post('/api/v1/auth/login/user')
      .send({ email: 'user2@gmail.com', password: 'user2@123' }).expect(200);
    const otherInbox = await request(app.getHttpServer()).get('/api/v1/applications/my')
      .set('Authorization', `Bearer ${otherStudent.body.accessToken}`).expect(200);
    expect(otherInbox.body.data.map((item: { id: string }) => item.id)).not.toContain(appId);

    // Applicant can withdraw or delete their application (GDPR delete)
    const withdrawRes = await request(app.getHttpServer())
      .post(`/api/v1/applications/${appId}/withdraw`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(withdrawRes.status).toBe(201);
    expect(withdrawRes.body.status).toBe(ApplicationStatus.WITHDRAWN);

    const deleteRes = await request(app.getHttpServer())
      .delete(`/api/v1/applications/${appId}`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(deleteRes.status).toBe(200);
  });

  it('rejects applications with or without optional remarks while keeping internal notes private', async () => {
    const otherStudent = await request(app.getHttpServer())
      .post('/api/v1/auth/login/user')
      .send({ email: 'user2@gmail.com', password: 'user2@123' })
      .expect(200);

    const firstApp = await request(app.getHttpServer())
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        collegeProgramId: sxcBitOfferingId,
        preferredIntake: 'September 2026',
        fullName: 'Aarav Sharma',
        email: 'aarav.sharma@student.edu.np',
        phone: '+977-9841234567',
        dateOfBirth: '2005-04-15',
        gender: 'Male',
        address: 'Baneshwor, Kathmandu',
        gpaOrPercentage: 3.1,
        previousInstitution: 'Trinity International College',
        passingYear: 2025,
        consentGiven: true,
      })
      .expect(201);

    const noRemarksReject = await request(app.getHttpServer())
      .patch(`/api/v1/applications/${firstApp.body.id}/status`)
      .set('Authorization', `Bearer ${sxcCollegeToken}`)
      .send({ status: ApplicationStatus.REJECTED })
      .expect(200);
    expect(noRemarksReject.body.status).toBe(ApplicationStatus.REJECTED);
    expect(noRemarksReject.body.rejectionRemarks).toBeNull();

    const secondApp = await request(app.getHttpServer())
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${otherStudent.body.accessToken}`)
      .send({
        collegeProgramId: sxcBitOfferingId,
        preferredIntake: 'September 2026',
        fullName: 'Student Two',
        email: 'user2@gmail.com',
        phone: '+977-9841234568',
        dateOfBirth: '2005-06-12',
        gender: 'Female',
        address: 'Patan, Lalitpur',
        gpaOrPercentage: 2.9,
        previousInstitution: 'Little Angels',
        passingYear: 2025,
        consentGiven: true,
      })
      .expect(201);

    const withRemarksReject = await request(app.getHttpServer())
      .patch(`/api/v1/applications/${secondApp.body.id}/status`)
      .set('Authorization', `Bearer ${sxcCollegeToken}`)
      .send({
        status: ApplicationStatus.REJECTED,
        rejectionRemarks: 'Minimum entrance cutoff not met for this intake.',
        collegeInternalNotes: 'Internal panel score 41/100',
      })
      .expect(200);
    expect(withRemarksReject.body.status).toBe(ApplicationStatus.REJECTED);
    expect(withRemarksReject.body.rejectionRemarks).toBe(
      'Minimum entrance cutoff not met for this intake.',
    );

    const studentInbox = await request(app.getHttpServer())
      .get('/api/v1/applications/my')
      .set('Authorization', `Bearer ${otherStudent.body.accessToken}`)
      .expect(200);
    expect(studentInbox.body.data[0].rejectionRemarks).toBe(
      'Minimum entrance cutoff not met for this intake.',
    );
    expect(studentInbox.body.data[0].collegeInternalNotes).toBeUndefined();
  });
});

