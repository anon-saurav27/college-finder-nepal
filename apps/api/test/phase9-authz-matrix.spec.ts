import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import { PrismaService } from '../src/prisma/prisma.service';
import { AuthService } from '../src/modules/auth/auth.service';
import { seedDatabase } from '../prisma/seed';
import {
  AffiliationStatus,
  ApprovalStatus,
  UserRole,
  UserStatus,
} from '@collegenepal/shared';

describe('Phase 9A: Role x Endpoint Authorization Matrix & Cross-Tenant Anti-IDOR Suite', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let authService: AuthService;

  let adminToken: string;
  let tuUniToken: string;
  let kuUniToken: string;
  let sxcCollegeToken: string;
  let kccCollegeToken: string;
  let studentAToken: string;
  let studentBToken: string;

  const tuId = '10000000-0000-4000-8000-000000000001';
  const kuId = '10000000-0000-4000-8000-000000000002';
  const puId = '10000000-0000-4000-8000-000000000004';
  const sxcCollegeId = '30000000-0000-4000-8000-000000000001'; // Affiliated to TU
  const kccCollegeId = '30000000-0000-4000-8000-000000000005'; // Affiliated to PU
  const kuProgramId = '20000000-0000-4000-8000-000000000006';  // Owned by KU
  const sxcBitOfferingId = '40000000-0000-4000-8000-000000000001';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    prisma = app.get(PrismaService);
    authService = app.get(AuthService);
  });

  beforeEach(async () => {
    await seedDatabase(prisma);
    const now = new Date();
    const pwHash = await authService.hashPassword('MatrixPass#2026');

    // Add second university user (KU), second college user (KCC), and second student (Student B)
    const kuUserId = '00000000-0000-4000-8000-000000000012';
    const kccUserId = '00000000-0000-4000-8000-000000000013';
    const studentBId = '00000000-0000-4000-8000-000000000014';

    prisma.state.users.push(
      {
        id: kuUserId,
        email: 'registrar@ku.edu.np',
        passwordHash: pwHash,
        fullName: 'KU Registrar',
        phone: null,
        role: UserRole.UNIVERSITY,
        status: UserStatus.ACTIVE,
        failedLoginAttempts: 0,
        lockedUntil: null,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: kccUserId,
        email: 'admin@kcc.edu.np',
        passwordHash: pwHash,
        fullName: 'KCC Principal',
        phone: null,
        role: UserRole.COLLEGE,
        status: UserStatus.ACTIVE,
        failedLoginAttempts: 0,
        lockedUntil: null,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: studentBId,
        email: 'sita.karki@student.edu.np',
        passwordHash: pwHash,
        fullName: 'Sita Karki',
        phone: '+977-9841999999',
        role: UserRole.USER,
        status: UserStatus.ACTIVE,
        failedLoginAttempts: 0,
        lockedUntil: null,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
    );

    const kuUni = prisma.state.universities.find((u) => u.id === kuId)!;
    kuUni.userId = kuUserId;
    const kccCol = prisma.state.colleges.find((c) => c.id === kccCollegeId)!;
    kccCol.userId = kccUserId;

    adminToken = (
      await request(app.getHttpServer())
        .post('/api/v1/auth/login/admin')
        .send({ email: 'admin@collegenepal.edu.np', password: 'AdminNepal#2026' })
    ).body.accessToken;

    tuUniToken = (
      await request(app.getHttpServer())
        .post('/api/v1/auth/login/university')
        .send({ email: 'tu@edupool.com', password: 'tu@123' })
    ).body.accessToken;

    kuUniToken = (
      await request(app.getHttpServer())
        .post('/api/v1/auth/login/university')
        .send({ email: 'registrar@ku.edu.np', password: 'MatrixPass#2026' })
    ).body.accessToken;

    sxcCollegeToken = (
      await request(app.getHttpServer())
        .post('/api/v1/auth/login/college')
        .send({ email: 'admissions@sxc.edu.np', password: 'CollegeNepal#2026' })
    ).body.accessToken;

    kccCollegeToken = (
      await request(app.getHttpServer())
        .post('/api/v1/auth/login/college')
        .send({ email: 'admin@kcc.edu.np', password: 'MatrixPass#2026' })
    ).body.accessToken;

    studentAToken = (
      await request(app.getHttpServer())
        .post('/api/v1/auth/login/user')
        .send({ email: 'aarav.sharma@student.edu.np', password: 'StudentNepal#2026' })
    ).body.accessToken;

    studentBToken = (
      await request(app.getHttpServer())
        .post('/api/v1/auth/login/user')
        .send({ email: 'sita.karki@student.edu.np', password: 'MatrixPass#2026' })
    ).body.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  it('enforces Admin-only endpoints across all non-Admin roles (Anonymous, Student, College, University)', async () => {
    const adminEndpoints = [
      { method: 'get', path: '/api/v1/admin/stats' },
      { method: 'get', path: '/api/v1/admin/users' },
      { method: 'get', path: '/api/v1/admin/audit-logs' },
      { method: 'get', path: '/api/v1/admin/export/users' },
    ];

    for (const ep of adminEndpoints) {
      // Anonymous -> 401
      const anonRes = await (request(app.getHttpServer()) as any)[ep.method](ep.path);
      expect(anonRes.status).toBe(401);

      // Student -> 403
      const stuRes = await (request(app.getHttpServer()) as any)[ep.method](ep.path).set(
        'Authorization',
        `Bearer ${studentAToken}`,
      );
      expect(stuRes.status).toBe(403);

      // College -> 403
      const colRes = await (request(app.getHttpServer()) as any)[ep.method](ep.path).set(
        'Authorization',
        `Bearer ${sxcCollegeToken}`,
      );
      expect(colRes.status).toBe(403);

      // University -> 403
      const uniRes = await (request(app.getHttpServer()) as any)[ep.method](ep.path).set(
        'Authorization',
        `Bearer ${tuUniToken}`,
      );
      expect(uniRes.status).toBe(403);

      // Admin -> 200
      const admRes = await (request(app.getHttpServer()) as any)[ep.method](ep.path).set(
        'Authorization',
        `Bearer ${adminToken}`,
      );
      expect(admRes.status).toBe(200);
    }
  });

  it('prevents cross-tenant University IDOR (TU cannot edit KU profile, KU programs, or PU college affiliations)', async () => {
    // TU trying to update KU profile -> 403
    const editKuProfile = await request(app.getHttpServer())
      .patch(`/api/v1/universities/${kuId}`)
      .set('Authorization', `Bearer ${tuUniToken}`)
      .send({ description: 'Unauthorized edit by TU' });
    expect(editKuProfile.status).toBe(403);

    // TU trying to update KU program -> 403
    const editKuProgram = await request(app.getHttpServer())
      .patch(`/api/v1/programs/${kuProgramId}`)
      .set('Authorization', `Bearer ${tuUniToken}`)
      .send({ name: 'Hijacked Program' });
    expect(editKuProgram.status).toBe(403);

    // TU trying to approve affiliation for KCC (which is affiliated to Purbanchal University) -> 403
    const crossAffiliation = await request(app.getHttpServer())
      .patch(`/api/v1/universities/${tuId}/colleges/${kccCollegeId}/affiliation`)
      .set('Authorization', `Bearer ${tuUniToken}`)
      .send({ affiliationStatus: AffiliationStatus.APPROVED });
    expect(crossAffiliation.status).toBe(403);
  });

  it('prevents cross-tenant College IDOR & enforces single-university program selection rule', async () => {
    // SXC (TU) trying to edit KCC (PU) profile -> 403
    const crossColEdit = await request(app.getHttpServer())
      .patch(`/api/v1/colleges/${kccCollegeId}`)
      .set('Authorization', `Bearer ${sxcCollegeToken}`)
      .send({ name: 'Hijacked College' });
    expect(crossColEdit.status).toBe(403);

    // SXC (TU) trying to offer a KU program -> 422
    const crossUniProgram = await request(app.getHttpServer())
      .post(`/api/v1/colleges/${sxcCollegeId}/programs`)
      .set('Authorization', `Bearer ${sxcCollegeToken}`)
      .send({ programId: kuProgramId, seats: 40 });
    expect(crossUniProgram.status).toBe(422);
  });

  it('prevents cross-applicant IDOR on application withdrawal and GDPR data deletion', async () => {
    // Student A submits an application
    const appRes = await request(app.getHttpServer())
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${studentAToken}`)
      .send({
        collegeProgramId: sxcBitOfferingId,
        preferredIntake: 'September 2026',
        fullName: 'Aarav Sharma',
        email: 'aarav.sharma@student.edu.np',
        phone: '+977-9841234567',
        dateOfBirth: '2005-04-15',
        gender: 'Male',
        address: 'Kathmandu',
        gpaOrPercentage: 3.6,
        previousInstitution: 'Trinity',
        passingYear: 2025,
        consentGiven: true,
      });
    expect(appRes.status).toBe(201);
    const appId = appRes.body.id;

    // Student B tries to withdraw Student A's application -> 403
    const withdrawIdor = await request(app.getHttpServer())
      .post(`/api/v1/applications/${appId}/withdraw`)
      .set('Authorization', `Bearer ${studentBToken}`);
    expect(withdrawIdor.status).toBe(403);

    // Student B tries to delete Student A's application -> 403
    const deleteIdor = await request(app.getHttpServer())
      .delete(`/api/v1/applications/${appId}`)
      .set('Authorization', `Bearer ${studentBToken}`);
    expect(deleteIdor.status).toBe(403);

    // KCC College tries to update status of SXC College's application -> 403
    const collegeStatusIdor = await request(app.getHttpServer())
      .patch(`/api/v1/applications/${appId}/status`)
      .set('Authorization', `Bearer ${kccCollegeToken}`)
      .send({ status: 'ACCEPTED' });
    expect(collegeStatusIdor.status).toBe(403);
  });

  it('exercises full authorized CRUD lifecycle across Universities, Programs, Colleges, and Auth endpoints', async () => {
    // 1. Public & authenticated University endpoints
    const pubUnis = await request(app.getHttpServer()).get(
      '/api/v1/universities?q=Tribhuvan&sortBy=establishedYear&sortOrder=asc',
    );
    expect(pubUnis.status).toBe(200);
    expect(pubUnis.body.data.length).toBeGreaterThanOrEqual(1);

    const uniDetail = await request(app.getHttpServer()).get(
      `/api/v1/universities/${tuId}`,
    );
    expect(uniDetail.status).toBe(200);
    expect(uniDetail.body.programs.length).toBeGreaterThanOrEqual(1);

    const myUni = await request(app.getHttpServer())
      .get('/api/v1/universities/me/profile')
      .set('Authorization', `Bearer ${tuUniToken}`);
    expect(myUni.status).toBe(200);
    expect(myUni.body.id).toBe(tuId);

    const createdUni = await request(app.getHttpServer())
      .post('/api/v1/universities')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Nepal Open University',
        description: 'Public open and distance learning university in Manbhawan, Lalitpur',
        website: 'https://nou.edu.np',
        contactEmail: 'info@nou.edu.np',
        contactPhone: '+977-015008047',
        address: 'Manbhawan, Lalitpur',
        establishedYear: 2016,
      });
    expect(createdUni.status).toBe(201);

    const updatedTu = await request(app.getHttpServer())
      .patch(`/api/v1/universities/${tuId}`)
      .set('Authorization', `Bearer ${tuUniToken}`)
      .send({
        description: 'Updated Tribhuvan University profile description for prospective students.',
        website: 'https://tu.edu.np',
        establishedYear: 1959,
      });
    expect(updatedTu.status).toBe(200);

    const affiliatedCols = await request(app.getHttpServer())
      .get(`/api/v1/universities/${tuId}/colleges?status=APPROVED`)
      .set('Authorization', `Bearer ${tuUniToken}`);
    expect(affiliatedCols.status).toBe(200);
    expect(affiliatedCols.body.data.length).toBeGreaterThanOrEqual(1);

    const approveAffil = await request(app.getHttpServer())
      .patch(`/api/v1/universities/${tuId}/colleges/${sxcCollegeId}/affiliation`)
      .set('Authorization', `Bearer ${tuUniToken}`)
      .send({ affiliationStatus: AffiliationStatus.APPROVED });
    expect(approveAffil.status).toBe(200);

    // 2. Public & authenticated Program & Subject endpoints
    const levelsRes = await request(app.getHttpServer()).get('/api/v1/programs/levels');
    expect(levelsRes.status).toBe(200);
    expect(levelsRes.body.length).toBeGreaterThanOrEqual(5);

    const listProgs = await request(app.getHttpServer()).get(
      `/api/v1/programs?universityId=${tuId}&level=Bachelor&structureType=SEMESTER&durationYears=4&q=BIT`,
    );
    expect(listProgs.status).toBe(200);
    expect(listProgs.body.data.length).toBeGreaterThanOrEqual(1);

    const bitProg = listProgs.body.data[0];
    const firstSubject = bitProg.syllabus[0].subjects[0];

    const updateSubj = await request(app.getHttpServer())
      .patch(`/api/v1/programs/subjects/${firstSubject.id}`)
      .set('Authorization', `Bearer ${tuUniToken}`)
      .send({
        name: 'Introduction to Information Technology (Revised)',
        creditHours: 3,
        theoryMarks: 60,
        practicalMarks: 40,
        orderIndex: 1,
      });
    expect(updateSubj.status).toBe(200);

    // Create a temporary program and subject, then delete both
    const tempProg = await request(app.getHttpServer())
      .post('/api/v1/programs')
      .set('Authorization', `Bearer ${tuUniToken}`)
      .send({
        name: 'Postgraduate Diploma in Cyber Security',
        code: 'PGDCS',
        levelName: 'Diploma',
        structureType: 'SEMESTER',
        durationUnits: 2,
        description: 'Intensive 2-semester cyber defense program.',
      });
    expect(tempProg.status).toBe(201);

    const tempTerm = await request(app.getHttpServer())
      .post(`/api/v1/programs/${tempProg.body.id}/terms`)
      .set('Authorization', `Bearer ${tuUniToken}`)
      .send({
        type: 'SEMESTER',
        termNumber: 1,
        title: 'Semester I',
      });
    expect(tempTerm.status).toBe(201);

    const tempSubj = await request(app.getHttpServer())
      .post(`/api/v1/programs/terms/${tempTerm.body.id}/subjects`)
      .set('Authorization', `Bearer ${tuUniToken}`)
      .send({
        code: 'CYB101',
        name: 'Network Defense Fundamentals',
        creditHours: 4,
        isElective: false,
      });
    expect(tempSubj.status).toBe(201);

    const delSubj = await request(app.getHttpServer())
      .delete(`/api/v1/programs/subjects/${tempSubj.body.id}`)
      .set('Authorization', `Bearer ${tuUniToken}`);
    expect(delSubj.status).toBe(200);

    const updateProg = await request(app.getHttpServer())
      .patch(`/api/v1/programs/${tempProg.body.id}`)
      .set('Authorization', `Bearer ${tuUniToken}`)
      .send({
        description: 'Updated description before archival',
        careerProspects: 'SOC Analyst, Penetration Tester',
      });
    expect(updateProg.status).toBe(200);

    const delProg = await request(app.getHttpServer())
      .delete(`/api/v1/programs/${tempProg.body.id}`)
      .set('Authorization', `Bearer ${tuUniToken}`);
    expect(delProg.status).toBe(200);

    // 3. Public & authenticated College & Offering endpoints
    const locationsRes = await request(app.getHttpServer()).get('/api/v1/colleges/locations');
    expect(locationsRes.status).toBe(200);
    expect(locationsRes.body.length).toBeGreaterThanOrEqual(7);

    const pubCols = await request(app.getHttpServer()).get(
      `/api/v1/colleges?universityId=${tuId}&hostelAvailable=true&scholarshipAvailable=true&q=Xavier&sortBy=establishedYear&sortOrder=asc`,
    );
    expect(pubCols.status).toBe(200);
    expect(pubCols.body.data.length).toBeGreaterThanOrEqual(1);

    const colDetail = await request(app.getHttpServer()).get(
      `/api/v1/colleges/${sxcCollegeId}`,
    );
    expect(colDetail.status).toBe(200);
    expect(colDetail.body.offerings.length).toBeGreaterThanOrEqual(1);

    const myCol = await request(app.getHttpServer())
      .get('/api/v1/colleges/me/profile')
      .set('Authorization', `Bearer ${sxcCollegeToken}`);
    expect(myCol.status).toBe(200);
    expect(myCol.body.id).toBe(sxcCollegeId);

    const adminCreatedCol = await request(app.getHttpServer())
      .post('/api/v1/colleges')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Nepal Commerce Campus (NCC)',
        universityId: tuId,
        description: 'Premier public management campus in Minbhawan, Kathmandu',
        address: 'Minbhawan, Kathmandu',
        contactEmail: 'info@ncc.edu.np',
        contactPhone: '+977-14107044',
        website: 'https://ncc.tu.edu.np',
        establishedYear: 1964,
        facilities: ['Library', 'Auditorium', 'Sports Ground'],
      });
    expect(adminCreatedCol.status).toBe(201);

    const updateColProfile = await request(app.getHttpServer())
      .patch(`/api/v1/colleges/${sxcCollegeId}`)
      .set('Authorization', `Bearer ${sxcCollegeToken}`)
      .send({
        description: 'Updated St. Xavier College Maitighar campus overview.',
        address: 'Maitighar Mandala, Kathmandu',
        establishedYear: 1988,
        facilities: ['Research Lab', 'Digital Library', 'Hostel', 'Cafeteria'],
        hostel: {
          isAvailable: true,
          boysAvailable: true,
          girlsAvailable: true,
          capacity: 140,
          monthlyFee: 12500,
          facilities: ['Wi-Fi', '24/7 Solar Backup', 'Dining Hall'],
          description: 'On-campus supervised student residence.',
        },
        faqs: [
          {
            question: 'Is entrance exam mandatory for BIT?',
            answer: 'Yes, TU IOST entrance examination is required.',
          },
        ],
      });
    expect(updateColProfile.status).toBe(200);

    const addImageRes = await request(app.getHttpServer())
      .post(`/api/v1/colleges/${sxcCollegeId}/images`)
      .set('Authorization', `Bearer ${sxcCollegeToken}`)
      .send({
        url: 'https://cdn.collegenepal.edu.np/public/sxc-campus-courtyard.jpg',
        caption: 'Main Courtyard',
        sortOrder: 1,
      });
    expect(addImageRes.status).toBe(201);

    const eligibleProgs = await request(app.getHttpServer())
      .get(`/api/v1/colleges/${sxcCollegeId}/eligible-programs`)
      .set('Authorization', `Bearer ${sxcCollegeToken}`);
    expect(eligibleProgs.status).toBe(200);
    expect(eligibleProgs.body.every((p: any) => p.universityId === tuId)).toBe(true);

    const updateOffering = await request(app.getHttpServer())
      .patch(`/api/v1/colleges/${sxcCollegeId}/programs/${sxcBitOfferingId}`)
      .set('Authorization', `Bearer ${sxcCollegeToken}`)
      .send({
        seats: 54,
        minGpa: 2.8,
        entranceExam: 'TU IOST Entrance',
        feeStructure: {
          admissionFee: 55000,
          tuitionPerTerm: 68000,
          totalEstimatedFee: 625000,
          otherFees: 26000,
          currency: 'NPR',
          notes: 'Includes laboratory and university exam registration fees',
        },
        scholarships: [
          {
            title: 'TU IOST Topper Merit Scholarship',
            type: 'Merit-Based',
            criteria: 'Top 5% in TU IOST Entrance',
            percentage: 100,
          },
        ],
      });
    expect(updateOffering.status).toBe(200);
    expect(updateOffering.body.seats).toBe(54);

    const offeringDetail = await request(app.getHttpServer()).get(
      `/api/v1/colleges/offerings/${sxcBitOfferingId}`,
    );
    expect(offeringDetail.status).toBe(200);
    expect(offeringDetail.body.seats).toBe(54);

    // 4. Authenticated profile, change-password, and logout flows
    const meRes = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${studentBToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.email).toBe('sita.karki@student.edu.np');

    const changePwRes = await request(app.getHttpServer())
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${studentBToken}`)
      .send({
        currentPassword: 'MatrixPass#2026',
        newPassword: 'UpdatedMatrix#2026',
      });
    expect(changePwRes.status).toBe(200);

    const logoutRes = await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .send({});
    expect(logoutRes.status).toBe(200);
  });
});
