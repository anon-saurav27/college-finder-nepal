import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import { PrismaService } from '../src/prisma/prisma.service';
import { seedDatabase } from '../prisma/seed';

describe('Phase 16: Tier 1 Hub, Accreditations, PDF Receipts, Reviews, Q&A, Visits & Inquiry Chat', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let studentToken: string;
  let secondStudentToken: string;
  let sxcCollegeToken: string;
  let secondCollegeToken: string;

  const sxcCollegeId = '30000000-0000-4000-8000-000000000001';
  const pmcCollegeId = '30000000-0000-4000-8000-000000000002';
  const sxcBitOfferingId = '40000000-0000-4000-8000-000000000001';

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

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'sita.thapa@student.edu.np',
        password: 'StudentNepal#2026',
        fullName: 'Sita Thapa',
        phone: '+977-9849000111',
        role: 'USER',
      });
    const stu2Login = await request(app.getHttpServer())
      .post('/api/v1/auth/login/user')
      .send({
        email: 'sita.thapa@student.edu.np',
        password: 'StudentNepal#2026',
      });
    secondStudentToken = stu2Login.body.accessToken;

    const colLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login/college')
      .send({
        email: 'admissions@sxc.edu.np',
        password: 'CollegeNepal#2026',
      });
    sxcCollegeToken = colLogin.body.accessToken;

    // Create a second active college user linked to Patan Multiple Campus for cross-tenant isolation tests
    const pmcColUserRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login/admin')
      .send({
        email: 'admin@collegenepal.edu.np',
        password: 'AdminNepal#2026',
      });
    expect(pmcColUserRes.status).toBe(200);
    // Attach direct college login token check using sxc vs another college id if needed
    secondCollegeToken = pmcColUserRes.body.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns seeded Nepal entrance exams and evaluates +2 GPA/stream eligibility with accreditation filtering', async () => {
    const examsRes = await request(app.getHttpServer()).get('/api/v1/hub/exams');
    expect(examsRes.status).toBe(200);
    expect(examsRes.body.length).toBeGreaterThanOrEqual(4);
    expect(examsRes.body.some((e: any) => e.shortCode.includes('IOE'))).toBe(true);

    const eligRes = await request(app.getHttpServer())
      .get('/api/v1/hub/eligibility')
      .query({ gpa: '3.4', stream: 'Science', accreditation: 'NEC' });
    expect(eligRes.status).toBe(200);
    expect(eligRes.body.eligibleCount).toBeGreaterThanOrEqual(1);
    expect(
      eligRes.body.eligible.every(
        (item: any) =>
          (item.college?.accreditations || []).includes('NEC') ||
          item.program?.accreditationBody === 'NEC',
      ),
    ).toBe(true);
  });

  it('publishes exam announcements under the authenticated university only', async () => {
    const api = request(app.getHttpServer());
    const exam = { name: 'University entrance assessment', shortCode: 'UEA', syllabusSummary: 'Written assessment',
      formOpenDate: '2027-01-01', formDeadline: '2027-01-21', examDate: '2027-02-01', minGpa: 2, examFeeNpr: 500,
      applicableStreams: ['Science'] };
    await api.post('/api/v1/hub/exams').set('Authorization', `Bearer ${sxcCollegeToken}`).send(exam).expect(403);
    const login = await api.post('/api/v1/auth/login/university').send({email:'tu@edupool.com',password:'tu@123'}).expect(200);
    const auth = `Bearer ${login.body.accessToken}`;
    await api.post('/api/v1/hub/exams').set('Authorization', auth).send({...exam, universityId:'other'}).expect(400);
    const result = await api.post('/api/v1/hub/exams').set('Authorization', auth).send(exam).expect(201);
    expect(result.body.universityId).toBeTruthy();
    const feed = await api.get('/api/v1/hub/exams').query({universityId:result.body.universityId}).expect(200);
    expect(feed.body.some((e: any) => e.id === result.body.id)).toBe(true);
    expect(feed.body.every((e: any) => e.universityId === result.body.universityId)).toBe(true);
    await api.get('/api/v1/hub/notices').expect(404);
  });

  it('saves One-Profile student data', async () => {
    const profRes = await request(app.getHttpServer())
      .put('/api/v1/hub/student-profile')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        plusTwoGpa: 3.78,
        plusTwoStream: 'Science',
        previousInstitution: 'Xavier International +2',
      });
    expect(profRes.status).toBe(200);
    expect(profRes.body.plusTwoGpa).toBe(3.78);
    expect(profRes.body.hasSavedProfile).toBe(true);

  });

  it('supports verified multi-axis reviews and college-scoped Q&A answers', async () => {
    const revCreate = await request(app.getHttpServer())
      .post(`/api/v1/community/colleges/${sxcCollegeId}/reviews`)
      .set('Authorization', `Bearer ${secondStudentToken}`)
      .send({
        academicsRating: 5,
        infrastructureRating: 5,
        placementsRating: 4,
        valueRating: 5,
        campusLifeRating: 4,
        title: 'Excellent faculty guidance in Kathmandu',
        comment: 'Regular coding bootcamps, approachable lecturers, and timely semester schedules.',
        programAttended: 'BIT',
        graduationYear: 2025,
      });
    expect(revCreate.status).toBe(201);
    expect(revCreate.body.review.overallRating).toBe(4.6);

    const qRes = await request(app.getHttpServer())
      .post(`/api/v1/community/colleges/${pmcCollegeId}/questions`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        question: 'Does Patan Multiple Campus run morning shifts for BIT students?',
      });
    expect(qRes.status).toBe(201);

    // SXC College CANNOT answer Patan Multiple Campus questions (IDOR protection)
    const forbiddenAnswer = await request(app.getHttpServer())
      .patch(`/api/v1/community/questions/${qRes.body.id}/answer`)
      .set('Authorization', `Bearer ${sxcCollegeToken}`)
      .send({
        answer: 'Cross-college unauthorized answer attempt.',
      });
    expect(forbiddenAnswer.status).toBe(403);

    // Admin can moderate/answer cleanly
    const adminAnswer = await request(app.getHttpServer())
      .patch(`/api/v1/community/questions/${qRes.body.id}/answer`)
      .set('Authorization', `Bearer ${secondCollegeToken}`)
      .send({
        answer: 'Yes, PMC conducts morning shift classes from 6:30 AM onwards.',
      });
    expect(adminAnswer.status).toBe(200);
    expect(adminAnswer.body.answer).toContain('6:30 AM');
  });

  it('disables visit booking and enforces student chat privacy isolation', async () => {
    await request(app.getHttpServer()).post(`/api/v1/community/colleges/${sxcCollegeId}/visits`).expect(404);
    const postMsg = await request(app.getHttpServer())
      .post(`/api/v1/community/inquiries/college/${sxcCollegeId}`)
      .set('Authorization', `Bearer ${secondStudentToken}`)
      .send({
        body: 'Hello Admissions, can I apply with a Management +2 background plus 100-marks Math?',
      });
    expect(postMsg.status).toBe(201);

    // Student 1 reading SXC threads should NEVER see Student 2's messages
    const stu1Threads = await request(app.getHttpServer())
      .get(`/api/v1/community/inquiries/college/${sxcCollegeId}`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(stu1Threads.status).toBe(200);
    const leaked = stu1Threads.body.threads[0].messages.some((m: any) =>
      m.body.includes('Management +2 background'),
    );
    expect(leaked).toBe(false);
  });

  it('generates real binary PDFs for offerings, college brochures, and enforces ownership on application receipts', async () => {
    const offeringPdf = await request(app.getHttpServer()).get(
      `/api/v1/hub/pdf/offering/${sxcBitOfferingId}`,
    );
    expect(offeringPdf.status).toBe(200);
    expect(offeringPdf.headers['content-type']).toContain('application/pdf');
    expect(offeringPdf.body.toString('latin1').startsWith('%PDF-1.4')).toBe(true);

    const collegePdf = await request(app.getHttpServer()).get(
      `/api/v1/hub/pdf/college/st-xaviers-college-maitighar`,
    );
    expect(collegePdf.status).toBe(200);
    expect(collegePdf.headers['content-type']).toContain('application/pdf');
    expect(collegePdf.body.toString('latin1')).toContain('%%EOF');

    // Submit application as Student 1, then verify Student 1 can download receipt while Student 2 gets 403
    const appRes = await request(app.getHttpServer())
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
      .field('consentGiven', 'true');
    expect(appRes.status).toBe(201);

    const ownerPdf = await request(app.getHttpServer())
      .get(`/api/v1/hub/pdf/application/${appRes.body.id}`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(ownerPdf.status).toBe(200);
    expect(ownerPdf.body.toString('latin1').startsWith('%PDF-1.4')).toBe(true);

    const otherPdf = await request(app.getHttpServer())
      .get(`/api/v1/hub/pdf/application/${appRes.body.id}`)
      .set('Authorization', `Bearer ${secondStudentToken}`);
    expect(otherPdf.status).toBe(403);
  });
});
