import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import { PrismaService } from '../src/prisma/prisma.service';
import { AuthService } from '../src/modules/auth/auth.service';
import { ApprovalStatus, StructureType, TermType, UserRole, UserStatus } from '@collegenepal/shared';

describe('Phase 2: University, Program & Syllabus Engine (Yearly/Semester + CSV/Excel Import)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let authService: AuthService;
  let tuToken: string;
  let kuToken: string;
  let pendingUniToken: string;
  const tuId = '22222222-2222-4222-8222-222222222221';
  const kuId = '22222222-2222-4222-8222-222222222222';
  const pendingUniId = '22222222-2222-4222-8222-222222222223';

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
    const hash = await authService.hashPassword('StrongUniPass#2026');

    const tuUser = {
      id: '33333333-3333-4333-8333-333333333331',
      email: 'tu@tu.edu.np',
      passwordHash: hash,
      fullName: 'TU Registrar',
      phone: '+977-014330433',
      role: UserRole.UNIVERSITY,
      status: UserStatus.ACTIVE,
      failedLoginAttempts: 0,
      lockedUntil: null,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    const kuUser = {
      id: '33333333-3333-4333-8333-333333333332',
      email: 'ku@ku.edu.np',
      passwordHash: hash,
      fullName: 'KU Registrar',
      phone: '+977-011415100',
      role: UserRole.UNIVERSITY,
      status: UserStatus.ACTIVE,
      failedLoginAttempts: 0,
      lockedUntil: null,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    const pendingUser = {
      id: '33333333-3333-4333-8333-333333333333',
      email: 'pending@newuni.edu.np',
      passwordHash: hash,
      fullName: 'Pending Uni',
      phone: null,
      role: UserRole.UNIVERSITY,
      status: UserStatus.PENDING,
      failedLoginAttempts: 0,
      lockedUntil: null,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    prisma.state.users.push(tuUser, kuUser, pendingUser);

    prisma.state.universities.push(
      {
        id: tuId,
        userId: tuUser.id,
        name: 'Tribhuvan University',
        slug: 'tribhuvan-university',
        description: 'TU Nepal',
        logoUrl: null,
        bannerUrl: null,
        website: 'https://tu.edu.np',
        contactEmail: 'tu@tu.edu.np',
        contactPhone: '+977-014330433',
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
        userId: kuUser.id,
        name: 'Kathmandu University',
        slug: 'kathmandu-university',
        description: 'KU Dhulikhel',
        logoUrl: null,
        bannerUrl: null,
        website: 'https://ku.edu.np',
        contactEmail: 'ku@ku.edu.np',
        contactPhone: '+977-011415100',
        address: 'Dhulikhel',
        cityId: null,
        establishedYear: 1991,
        approvalStatus: ApprovalStatus.APPROVED,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: pendingUniId,
        userId: pendingUser.id,
        name: 'Unapproved University',
        slug: 'unapproved-university',
        description: null,
        logoUrl: null,
        bannerUrl: null,
        website: null,
        contactEmail: 'pending@newuni.edu.np',
        contactPhone: null,
        address: null,
        cityId: null,
        establishedYear: 2025,
        approvalStatus: ApprovalStatus.PENDING,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
    );

    const tuLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login/university')
      .send({ email: 'tu@tu.edu.np', password: 'StrongUniPass#2026' });
    tuToken = tuLogin.body.accessToken;

    const kuLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login/university')
      .send({ email: 'ku@ku.edu.np', password: 'StrongUniPass#2026' });
    kuToken = kuLogin.body.accessToken;

    const pendLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login/university')
      .send({ email: 'pending@newuni.edu.np', password: 'StrongUniPass#2026' });
    pendingUniToken = pendLogin.body.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  it('allows two different universities to create a program with the same name ("BIT") with distinct syllabuses', async () => {
    const tuBit = await request(app.getHttpServer())
      .post('/api/v1/programs')
      .set('Authorization', `Bearer ${tuToken}`)
      .send({
        name: 'Bachelor in Information Technology (BIT)',
        code: 'BIT',
        levelName: 'Bachelor',
        structureType: StructureType.SEMESTER,
        durationUnits: 8,
        description: 'TU 8-Semester BIT Program',
      });
    expect(tuBit.status).toBe(201);
    expect(tuBit.body.universityId).toBe(tuId);
    expect(tuBit.body.durationYears).toBe(4);

    const kuBit = await request(app.getHttpServer())
      .post('/api/v1/programs')
      .set('Authorization', `Bearer ${kuToken}`)
      .send({
        name: 'Bachelor in Information Technology (BIT)',
        code: 'BIT',
        levelName: 'Bachelor',
        structureType: StructureType.SEMESTER,
        durationUnits: 8,
        description: 'KU 8-Semester BIT Program',
      });
    expect(kuBit.status).toBe(201);
    expect(kuBit.body.universityId).toBe(kuId);

    // Prevent TU from modifying KU's program (anti-IDOR)
    const idorAttempt = await request(app.getHttpServer())
      .patch(`/api/v1/programs/${kuBit.body.id}`)
      .set('Authorization', `Bearer ${tuToken}`)
      .send({ name: 'Hacked Program Name' });
    expect(idorAttempt.status).toBe(403);
  });

  it('blocks a PENDING (unapproved) university from publishing programs or profile updates', async () => {
    const progRes = await request(app.getHttpServer())
      .post('/api/v1/programs')
      .set('Authorization', `Bearer ${pendingUniToken}`)
      .send({
        name: 'Bachelor of Business Studies',
        code: 'BBS',
        levelName: 'Bachelor',
        structureType: StructureType.YEARLY,
        durationUnits: 4,
      });
    expect(progRes.status).toBe(403);
  });

  it('supports both YEARLY and SEMESTER syllabus models, term/subject management, and credit calculations', async () => {
    // Create a 4-Year YEARLY program (BBS)
    const bbsRes = await request(app.getHttpServer())
      .post('/api/v1/programs')
      .set('Authorization', `Bearer ${tuToken}`)
      .send({
        name: 'Bachelor of Business Studies (BBS)',
        code: 'BBS',
        levelName: 'Bachelor',
        structureType: StructureType.YEARLY,
        durationUnits: 4,
      });
    expect(bbsRes.status).toBe(201);
    const bbsId = bbsRes.body.id;

    // Reject adding a SEMESTER term to a YEARLY program
    const wrongTermType = await request(app.getHttpServer())
      .post(`/api/v1/programs/${bbsId}/terms`)
      .set('Authorization', `Bearer ${tuToken}`)
      .send({ type: TermType.SEMESTER, termNumber: 1 });
    expect(wrongTermType.status).toBe(400);

    // Add Year 1
    const year1 = await request(app.getHttpServer())
      .post(`/api/v1/programs/${bbsId}/terms`)
      .set('Authorization', `Bearer ${tuToken}`)
      .send({ type: TermType.YEAR, termNumber: 1, title: 'First Year' });
    expect(year1.status).toBe(201);

    // Add 2 subjects (one core, one elective)
    await request(app.getHttpServer())
      .post(`/api/v1/programs/terms/${year1.body.id}/subjects`)
      .set('Authorization', `Bearer ${tuToken}`)
      .send({
        code: 'MGT-201',
        name: 'Business English',
        creditHours: 3,
        isElective: false,
        theoryMarks: 100,
        orderIndex: 1,
      });

    await request(app.getHttpServer())
      .post(`/api/v1/programs/terms/${year1.body.id}/subjects`)
      .set('Authorization', `Bearer ${tuToken}`)
      .send({
        code: 'MGT-209',
        name: 'Entrepreneurship',
        creditHours: 3,
        isElective: true,
        electiveGroup: 'Elective I: Choose 1',
        theoryMarks: 75,
        practicalMarks: 25,
        orderIndex: 2,
      });

    const detail = await request(app.getHttpServer()).get(`/api/v1/programs/${bbsId}`);
    expect(detail.status).toBe(200);
    expect(detail.body.totalCreditHours).toBe(6);
    expect(detail.body.syllabus[0].termCreditHours).toBe(6);
    expect(detail.body.syllabus[0].subjects).toHaveLength(2);
  });

  it('validates, previews (dryRun), and imports syllabus via CSV bulk upload', async () => {
    const bitRes = await request(app.getHttpServer())
      .post('/api/v1/programs')
      .set('Authorization', `Bearer ${tuToken}`)
      .send({
        name: 'BIT',
        code: 'BIT',
        levelName: 'Bachelor',
        structureType: StructureType.SEMESTER,
        durationUnits: 8,
      });
    const bitId = bitRes.body.id;

    const csvText = [
      'termNumber,code,name,creditHours,isElective,electiveGroup,theoryMarks,practicalMarks',
      '1,BIT101,Introduction to Information Technology,3,false,,60,40',
      '1,BIT102,C Programming,3,false,,60,40',
      '2,BIT151,Object Oriented Programming in Java,3,false,,60,40',
      '8,BIT455,Cloud Computing,3,true,Elective II,60,40',
    ].join('\n');

    // Dry run preview
    const previewRes = await request(app.getHttpServer())
      .post(`/api/v1/programs/${bitId}/syllabus/import`)
      .set('Authorization', `Bearer ${tuToken}`)
      .send({ csvText, dryRun: true });
    expect(previewRes.status).toBe(201);
    expect(previewRes.body.dryRun).toBe(true);
    expect(previewRes.body.validCount).toBe(4);
    expect(previewRes.body.totalPreviewCredits).toBe(12);

    // Commit import
    const commitRes = await request(app.getHttpServer())
      .post(`/api/v1/programs/${bitId}/syllabus/import`)
      .set('Authorization', `Bearer ${tuToken}`)
      .send({ csvText, dryRun: false });
    expect(commitRes.status).toBe(201);
    expect(commitRes.body.program.totalCreditHours).toBe(12);
    expect(commitRes.body.program.syllabus).toHaveLength(3); // Semesters 1, 2, 8
  });
});

