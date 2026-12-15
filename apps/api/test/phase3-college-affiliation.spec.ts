import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import { PrismaService } from '../src/prisma/prisma.service';
import { AuthService } from '../src/modules/auth/auth.service';
import {
  AffiliationStatus,
  ApprovalStatus,
  ProgramLevelName,
  StructureType,
  UserRole,
  UserStatus,
} from '@collegenepal/shared';

describe('Phase 3: College Profile & Affiliation Rules (Server + DB Trigger Enforcement)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let authService: AuthService;
  let tuCollegeToken: string;
  let kuCollegeToken: string;
  let adminToken: string;

  const tuId = '22222222-2222-4222-8222-222222222221';
  const kuId = '22222222-2222-4222-8222-222222222222';
  const tuProgramId = '44444444-4444-4444-8444-444444444441';
  const kuProgramId = '44444444-4444-4444-8444-444444444442';
  const tuCollegeId = '55555555-5555-4555-8555-555555555551';
  const kuCollegeId = '55555555-5555-4555-8555-555555555552';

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
    prisma.resetDatabase();
    const now = new Date();
    const hash = await authService.hashPassword('CollegePass#2026');

    const levelId = '66666666-6666-4666-8666-666666666661';
    prisma.state.programLevels.push({
      id: levelId,
      name: ProgramLevelName.BACHELOR,
      rankOrder: 1,
    });

    prisma.state.users.push(
      {
        id: '11111111-1111-4111-8111-111111111111',
        email: 'admin@collegenepal.edu.np',
        passwordHash: hash,
        fullName: 'System Admin',
        phone: null,
        role: UserRole.ADMIN,
        status: UserStatus.ACTIVE,
        failedLoginAttempts: 0,
        lockedUntil: null,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: '33333333-3333-4333-8333-333333333331',
        email: 'tucollege@asc.edu.np',
        passwordHash: hash,
        fullName: 'Amrit Science Campus Admin',
        phone: '+977-014411637',
        role: UserRole.COLLEGE,
        status: UserStatus.ACTIVE,
        failedLoginAttempts: 0,
        lockedUntil: null,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: '33333333-3333-4333-8333-333333333332',
        email: 'kucollege@kusom.edu.np',
        passwordHash: hash,
        fullName: 'KUSOM Admin',
        phone: '+977-015544077',
        role: UserRole.COLLEGE,
        status: UserStatus.ACTIVE,
        failedLoginAttempts: 0,
        lockedUntil: null,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
    );

    prisma.state.universities.push(
      {
        id: tuId,
        userId: null,
        name: 'Tribhuvan University',
        slug: 'tribhuvan-university',
        description: null,
        logoUrl: null,
        bannerUrl: null,
        website: null,
        contactEmail: null,
        contactPhone: null,
        address: 'Kirtipur',
        cityId: null,
        establishedYear: 1959,
        approvalStatus: ApprovalStatus.APPROVED,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: kuId,
        userId: null,
        name: 'Kathmandu University',
        slug: 'kathmandu-university',
        description: null,
        logoUrl: null,
        bannerUrl: null,
        website: null,
        contactEmail: null,
        contactPhone: null,
        address: 'Dhulikhel',
        cityId: null,
        establishedYear: 1991,
        approvalStatus: ApprovalStatus.APPROVED,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
    );

    prisma.state.programs.push(
      {
        id: tuProgramId,
        universityId: tuId,
        levelId,
        name: 'BSc CSIT (TU)',
        code: 'CSIT',
        slug: 'tu-bsc-csit',
        description: 'TU BSc CSIT',
        structureType: StructureType.SEMESTER,
        durationUnits: 8,
        durationYears: 4,
        totalCreditHours: 126,
        careerProspects: 'Software Engineer, Data Scientist',
        baseEligibility: '+2 Science with 50%',
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: kuProgramId,
        universityId: kuId,
        levelId,
        name: 'BE Computer Engineering (KU)',
        code: 'BE-CE',
        slug: 'ku-be-ce',
        description: 'KU Computer Engineering',
        structureType: StructureType.SEMESTER,
        durationUnits: 8,
        durationYears: 4,
        totalCreditHours: 140,
        careerProspects: 'Systems Architect',
        baseEligibility: '+2 Science with KUCAT',
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
    );

    prisma.state.colleges.push(
      {
        id: tuCollegeId,
        userId: '33333333-3333-4333-8333-333333333331',
        universityId: tuId,
        name: 'Amrit Science Campus (ASCOL)',
        slug: 'amrit-science-campus',
        description: 'Premier TU science college',
        logoUrl: null,
        bannerUrl: null,
        address: 'Lainchaur, Kathmandu',
        provinceId: null,
        districtId: null,
        cityId: null,
        latitude: 27.7172,
        longitude: 85.314,
        contactEmail: 'tucollege@asc.edu.np',
        contactPhone: '+977-014411637',
        website: 'https://ascol.edu.np',
        establishedYear: 1962,
        facilities: ['Library', 'Computer Lab'],
        approvalStatus: ApprovalStatus.APPROVED,
        affiliationStatus: AffiliationStatus.APPROVED,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: kuCollegeId,
        userId: '33333333-3333-4333-8333-333333333332',
        universityId: kuId,
        name: 'KU School of Management',
        slug: 'kusom',
        description: 'KU affiliated college',
        logoUrl: null,
        bannerUrl: null,
        address: 'Balkumari, Lalitpur',
        provinceId: null,
        districtId: null,
        cityId: null,
        latitude: 27.671,
        longitude: 85.339,
        contactEmail: 'kucollege@kusom.edu.np',
        contactPhone: '+977-015544077',
        website: 'https://kusom.edu.np',
        establishedYear: 1993,
        facilities: ['Auditorium'],
        approvalStatus: ApprovalStatus.APPROVED,
        affiliationStatus: AffiliationStatus.APPROVED,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
    );

    const adminLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login/admin')
      .send({ email: 'admin@collegenepal.edu.np', password: 'CollegePass#2026' });
    adminToken = adminLogin.body.accessToken;

    const tuColLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login/college')
      .send({ email: 'tucollege@asc.edu.np', password: 'CollegePass#2026' });
    tuCollegeToken = tuColLogin.body.accessToken;

    const kuColLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login/college')
      .send({ email: 'kucollege@kusom.edu.np', password: 'CollegePass#2026' });
    kuCollegeToken = kuColLogin.body.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  it('allows a TU-affiliated college to offer a TU program with fees & scholarships', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/colleges/${tuCollegeId}/programs`)
      .set('Authorization', `Bearer ${tuCollegeToken}`)
      .send({
        programId: tuProgramId,
        seats: 72,
        intakeMonths: ['September', 'October'],
        minGpa: 2.8,
        entranceExam: 'TU IOST Entrance',
        feeStructure: {
          admissionFee: 50000,
          tuitionPerTerm: 45000,
          totalEstimatedFee: 410000,
          otherFees: 15000,
          currency: 'NPR',
        },
        scholarships: [
          {
            title: 'IOST Topper Merit Scholarship',
            type: 'Merit',
            criteria: 'Top 10% in IOST Entrance',
            percentage: 100,
          },
        ],
      });

    expect(res.status).toBe(201);
    expect(res.body.programId).toBe(tuProgramId);
    expect(res.body.feeStructure.totalEstimatedFee).toBe(410000);
    expect(res.body.scholarships).toHaveLength(1);
  });

  it('REJECTS (422) when a TU-affiliated college tries to select a Kathmandu University program', async () => {
    const violationRes = await request(app.getHttpServer())
      .post(`/api/v1/colleges/${tuCollegeId}/programs`)
      .set('Authorization', `Bearer ${tuCollegeToken}`)
      .send({
        programId: kuProgramId, // Belongs to KU, NOT TU!
        seats: 48,
      });

    expect(violationRes.status).toBe(422);
    expect(violationRes.body.code).toBe('AFFILIATION_PROGRAM_MISMATCH');

    // Also verify database-level trigger throws P0001 if invoked directly
    expect(() =>
      prisma.enforceCollegeProgramAffiliationTrigger(tuCollegeId, kuProgramId),
    ).toThrow(/AFFILIATION_VIOLATION/);
  });

  it('prevents a College from changing its affiliated universityId (403), while allowing Admin', async () => {
    const collegeAttempt = await request(app.getHttpServer())
      .patch(`/api/v1/colleges/${tuCollegeId}`)
      .set('Authorization', `Bearer ${tuCollegeToken}`)
      .send({
        universityId: kuId,
      });
    expect(collegeAttempt.status).toBe(403);

    // Also prevent TU college from editing KU college profile (anti-IDOR)
    const idorAttempt = await request(app.getHttpServer())
      .patch(`/api/v1/colleges/${kuCollegeId}`)
      .set('Authorization', `Bearer ${tuCollegeToken}`)
      .send({
        name: 'Unauthorized Rename',
      });
    expect(idorAttempt.status).toBe(403);

    // Admin can update universityId if needed
    const adminAttempt = await request(app.getHttpServer())
      .patch(`/api/v1/colleges/${tuCollegeId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        universityId: kuId,
      });
    expect(adminAttempt.status).toBe(200);
    expect(adminAttempt.body.universityId).toBe(kuId);
  });

  it('updates college hostel, facilities, and FAQs cleanly', async () => {
    const res = await request(app.getHttpServer())
      .patch(`/api/v1/colleges/${tuCollegeId}`)
      .set('Authorization', `Bearer ${tuCollegeToken}`)
      .send({
        hostel: {
          isAvailable: true,
          boysAvailable: true,
          girlsAvailable: true,
          capacity: 150,
          monthlyFee: 11500,
          facilities: ['Wi-Fi', '24/7 Security', 'Hot Water', 'Study Hall'],
        },
        faqs: [
          {
            question: 'Is IOST entrance mandatory for BSc CSIT?',
            answer: 'Yes, applicants must pass the TU IOST entrance exam.',
          },
        ],
      });

    expect(res.status).toBe(200);
    expect(res.body.hostel.isAvailable).toBe(true);
    expect(res.body.hostel.monthlyFee).toBe(11500);
    expect(res.body.faqs).toHaveLength(1);
  });
});

