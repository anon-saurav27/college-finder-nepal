import * as argon2 from 'argon2';
import {
  AffiliationStatus,
  ApprovalStatus,
  CollegeProgramStatus,
  NEPAL_GEOGRAPHY_SEED,
  ProgramLevelName,
  StructureType,
  TermType,
  UserRole,
  UserStatus,
} from '@collegenepal/shared';
import { PrismaService } from '../src/prisma/prisma.service';
import { addDemoAccounts } from './demo-accounts';

export async function seedDatabase(prisma: PrismaService): Promise<void> {
  if (process.env.NODE_ENV === 'production') throw new Error('Demo seed is disabled in production');
  if (prisma.storageMode !== 'memory' && Object.values(prisma.state).some(rows => rows.length)) {
    throw new Error('Demo seed requires an empty development database');
  }
  prisma.resetDatabase();
  const now = new Date();

  const hash = async (pw: string) =>
    argon2.hash(pw, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });

  // 1. Seed Nepal Geography (7 Provinces, Districts, Cities)
  const cityLookup = new Map<string, { cityId: string; districtId: string; provinceId: string }>();
  for (const prov of NEPAL_GEOGRAPHY_SEED) {
    const provId = prisma.uuid();
    prisma.state.provinces.push({ id: provId, name: prov.name });
    for (const dist of prov.districts) {
      const distId = prisma.uuid();
      prisma.state.districts.push({ id: distId, provinceId: provId, name: dist.name });
      for (const cityName of dist.cities) {
        const cityId = prisma.uuid();
        prisma.state.cities.push({ id: cityId, districtId: distId, name: cityName });
        cityLookup.set(cityName.toLowerCase(), { cityId, districtId: distId, provinceId: provId });
      }
    }
  }

  // 2. Seed Program Levels
  const levelMap = new Map<ProgramLevelName, string>();
  const levelDefs = [
    { name: ProgramLevelName.CERTIFICATE, rankOrder: 1 },
    { name: ProgramLevelName.DIPLOMA, rankOrder: 2 },
    { name: ProgramLevelName.BACHELOR, rankOrder: 3 },
    { name: ProgramLevelName.MASTER, rankOrder: 4 },
    { name: ProgramLevelName.MPHIL, rankOrder: 5 },
    { name: ProgramLevelName.PHD, rankOrder: 6 },
    { name: ProgramLevelName.OTHER, rankOrder: 7 },
  ];
  for (const ld of levelDefs) {
    const id = prisma.uuid();
    prisma.state.programLevels.push({ id, name: ld.name, rankOrder: ld.rankOrder });
    levelMap.set(ld.name, id);
  }

  // 3. Seed Demo Accounts for all 4 Roles
  const adminUser = {
    id: '00000000-0000-4000-8000-000000000001',
    email: 'admin@collegenepal.edu.np',
    passwordHash: await hash('AdminNepal#2026'),
    fullName: 'Rajesh Hamal (System Admin)',
    phone: '+977-9851000001',
    role: UserRole.ADMIN,
    status: UserStatus.ACTIVE,
    failedLoginAttempts: 0,
    lockedUntil: null,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
  };

  const tuUniUser = {
    id: '00000000-0000-4000-8000-000000000002',
    email: 'tu@edupool.com',
    passwordHash: await hash('tu@123'),
    fullName: 'Prof. Dr. Shiva Lal Bhusal (TU Registrar)',
    phone: '+977-014330433',
    role: UserRole.UNIVERSITY,
    status: UserStatus.ACTIVE,
    failedLoginAttempts: 0,
    lockedUntil: null,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
  };

  const sxcCollegeUser = {
    id: '00000000-0000-4000-8000-000000000003',
    email: 'admissions@sxc.edu.np',
    passwordHash: await hash('CollegeNepal#2026'),
    fullName: 'St. Xavier College Admissions',
    phone: '+977-014221365',
    role: UserRole.COLLEGE,
    status: UserStatus.ACTIVE,
    failedLoginAttempts: 0,
    lockedUntil: null,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
  };

  const studentUser = {
    id: '00000000-0000-4000-8000-000000000004',
    email: 'aarav.sharma@student.edu.np',
    passwordHash: await hash('StudentNepal#2026'),
    fullName: 'Aarav Sharma',
    phone: '+977-9841234567',
    role: UserRole.USER,
    status: UserStatus.ACTIVE,
    failedLoginAttempts: 0,
    lockedUntil: null,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
  };

  prisma.state.users.push(adminUser, tuUniUser, sxcCollegeUser, studentUser);

  // 4. Seed 8 Accredited Nepali Universities (from Edusanjal & CollegesNepal)
  const kirtipur = cityLookup.get('kirtipur')!;
  const dhulikhel = cityLookup.get('dhulikhel')!;
  const pokhara = cityLookup.get('pokhara')!;
  const biratnagar = cityLookup.get('biratnagar')!;
  const kathmandu = cityLookup.get('kathmandu')!;
  const lalitpur = cityLookup.get('lalitpur')!;
  const mahendranagar = cityLookup.get('mahendranagar')!;
  const birendranagar = cityLookup.get('birendranagar')!;
  const bharatpur = cityLookup.get('bharatpur')!;
  const tilottama = cityLookup.get('tilottama')!;

  const tuId = '10000000-0000-4000-8000-000000000001';
  const kuId = '10000000-0000-4000-8000-000000000002';
  const pouId = '10000000-0000-4000-8000-000000000003';
  const puId = '10000000-0000-4000-8000-000000000004';
  const fwuId = '10000000-0000-4000-8000-000000000005';
  const mwuId = '10000000-0000-4000-8000-000000000006';
  const afuId = '10000000-0000-4000-8000-000000000007';
  const lbuId = '10000000-0000-4000-8000-000000000008';

  prisma.state.universities.push(
    {
      id: tuId,
      userId: tuUniUser.id,
      name: 'Tribhuvan University',
      slug: 'tribhuvan-university',
      description:
        'Tribhuvan University (TU), established in 1959 in Kirtipur, is the oldest and largest national university of Nepal. Through IOST, IOE, IOM, FoM, and FoHSS, TU governs 62 constituent campuses and over 1,080 affiliated colleges nationwide.',
      logoUrl: 'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=300&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=1400&q=80',
      website: 'https://tu.edu.np',
      contactEmail: 'registrar@tu.edu.np',
      contactPhone: '+977-014330433',
      address: 'Kirtipur, Kathmandu, Bagmati Province',
      cityId: kirtipur.cityId,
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
      description:
        'Kathmandu University (KU), established in 1991 in Dhulikhel, Kavrepalanchok, is an autonomous public-service university renowned for strict academic calendars, research excellence, and flagship programs in Engineering, Science, Management, and Medical Sciences.',
      logoUrl: 'https://images.unsplash.com/photo-1592280771190-3e2e4d571952?auto=format&fit=crop&w=300&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1400&q=80',
      website: 'https://ku.edu.np',
      contactEmail: 'info@ku.edu.np',
      contactPhone: '+977-011415100',
      address: 'Dhulikhel, Kavrepalanchok, Bagmati Province',
      cityId: dhulikhel.cityId,
      establishedYear: 1991,
      approvalStatus: ApprovalStatus.APPROVED,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: pouId,
      userId: null,
      name: 'Pokhara University',
      slug: 'pokhara-university',
      description:
        'Pokhara University (PoU), established in 1997 in Lekhnath (Khudi, Dhungepatan), Kaski, operates a major network of constituent and affiliated colleges specializing in Management (BBA, MBA), Engineering (BE Computer, Civil, Software), and Health Sciences.',
      logoUrl: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=300&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1498243691581-b145c3f54a5a?auto=format&fit=crop&w=1400&q=80',
      website: 'https://pu.edu.np',
      contactEmail: 'info@pu.edu.np',
      contactPhone: '+977-061504046',
      address: 'Pokhara-30, Khudi, Dhungepatan, Kaski',
      cityId: pokhara.cityId,
      establishedYear: 1997,
      approvalStatus: ApprovalStatus.APPROVED,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: puId,
      userId: null,
      name: 'Purbanchal University',
      slug: 'purbanchal-university',
      description:
        'Purbanchal University (PU), established in 1993 and headquartered in Gothgaun/Biratnagar, Koshi Province, pioneered BIT, BCA, BPH, and professional engineering and management education across Nepal.',
      logoUrl: 'https://images.unsplash.com/photo-1519452635265-7b1fbfd1e4e0?auto=format&fit=crop&w=300&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1564981797816-1043664bf78d?auto=format&fit=crop&w=1400&q=80',
      website: 'https://purbuniv.edu.np',
      contactEmail: 'info@purbuniv.edu.np',
      contactPhone: '+977-021463700',
      address: 'Biratnagar, Morang, Koshi Province',
      cityId: biratnagar.cityId,
      establishedYear: 1993,
      approvalStatus: ApprovalStatus.APPROVED,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: fwuId,
      userId: null,
      name: 'Far-Western University',
      slug: 'far-western-university',
      description:
        'Far-Western University (FWU), established in 2010 in Bhimdatta (Mahendranagar), Kanchanpur, serves Sudurpashchim Province with constituent campuses offering CSIT, BBA, Civil Engineering, Agriculture, and Humanities degrees.',
      logoUrl: 'https://images.unsplash.com/photo-1541829070764-84a7d30dd3f3?auto=format&fit=crop&w=300&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1541829070764-84a7d30dd3f3?auto=format&fit=crop&w=1400&q=80',
      website: 'https://fwu.edu.np',
      contactEmail: 'info@fwu.edu.np',
      contactPhone: '+977-099520729',
      address: 'Bhimdatta, Mahendranagar, Kanchanpur, Sudurpashchim Province',
      cityId: mahendranagar.cityId,
      establishedYear: 2010,
      approvalStatus: ApprovalStatus.APPROVED,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: mwuId,
      userId: null,
      name: 'Mid-West University',
      slug: 'mid-west-university',
      description:
        'Mid-West University (MWU), established in 2010 in Birendranagar, Surkhet, is an autonomous public university in Karnali Province offering Hydropower Engineering, Civil Engineering, BBA, MBA, and IT programs.',
      logoUrl: 'https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=300&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=1400&q=80',
      website: 'https://mwu.edu.np',
      contactEmail: 'info@mwu.edu.np',
      contactPhone: '+977-083524681',
      address: 'Birendranagar, Surkhet, Karnali Province',
      cityId: birendranagar.cityId,
      establishedYear: 2010,
      approvalStatus: ApprovalStatus.APPROVED,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: afuId,
      userId: null,
      name: 'Agriculture and Forestry University',
      slug: 'agriculture-and-forestry-university',
      description:
        'Agriculture and Forestry University (AFU), founded in 2010 in Rampur, Chitwan, is Nepal’s premier technical university dedicated to Agricultural Sciences (BSc Ag), Veterinary Medicine (BVSc & AH), and Forestry (BSc Forestry).',
      logoUrl: 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=300&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=1400&q=80',
      website: 'https://afu.edu.np',
      contactEmail: 'info@afu.edu.np',
      contactPhone: '+977-056591141',
      address: 'Rampur, Bharatpur, Chitwan, Bagmati Province',
      cityId: bharatpur.cityId,
      establishedYear: 2010,
      approvalStatus: ApprovalStatus.APPROVED,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: lbuId,
      userId: null,
      name: 'Lumbini Buddhist University',
      slug: 'lumbini-buddhist-university',
      description:
        'Lumbini Buddhist University (LBU), established in 2005 in Lumbini, Rupandehi, offers specialized Bachelor, Master, and PhD programs in Buddhist Studies, Sustainable Tourism, Hospitality, Heritage, and Development Law.',
      logoUrl: 'https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=300&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1400&q=80',
      website: 'https://lbu.edu.np',
      contactEmail: 'info@lbu.edu.np',
      contactPhone: '+977-071580152',
      address: 'Lumbini Sanskritik / Tilottama, Rupandehi, Lumbini Province',
      cityId: tilottama.cityId,
      establishedYear: 2005,
      approvalStatus: ApprovalStatus.APPROVED,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
  );

  // 5. Seed Realistic Programs & Syllabuses (Semester & Yearly) from Edusanjal & CollegesNepal
  const progTuBitId = '20000000-0000-4000-8000-000000000001';
  const progPuBitId = '20000000-0000-4000-8000-000000000002';
  const progPouBbaId = '20000000-0000-4000-8000-000000000003';
  const progTuBbsId = '20000000-0000-4000-8000-000000000004';
  const progTuMscId = '20000000-0000-4000-8000-000000000005';
  const progKuBeId = '20000000-0000-4000-8000-000000000006';
  const progPuDipId = '20000000-0000-4000-8000-000000000007';
  const progTuCsitId = '20000000-0000-4000-8000-000000000008';
  const progTuBcaId = '20000000-0000-4000-8000-000000000009';
  const progTuBimId = '20000000-0000-4000-8000-000000000010';
  const progTuBeCivilId = '20000000-0000-4000-8000-000000000011';
  const progPouBeCompId = '20000000-0000-4000-8000-000000000012';
  const progPouMbaId = '20000000-0000-4000-8000-000000000013';
  const progAfuBscAgId = '20000000-0000-4000-8000-000000000014';

  prisma.state.programs.push(
    {
      id: progTuBitId,
      universityId: tuId,
      levelId: levelMap.get(ProgramLevelName.BACHELOR)!,
      name: 'Bachelor in Information Technology (BIT)',
      code: 'BIT',
      slug: 'tu-bit',
      description:
        'Tribhuvan University 4-Year (8 Semesters) Bachelor in Information Technology focusing on Software Engineering, Networking, Database Administration, AI, and Cloud Computing.',
      structureType: StructureType.SEMESTER,
      durationUnits: 8,
      durationYears: 4,
      totalCreditHours: 120,
      careerProspects: 'Software Engineer, Full-Stack Developer, Cloud Architect, Cybersecurity Analyst, Network Administrator',
      baseEligibility: 'Minimum C grade or 45% in +2 / Intermediate in any stream with Mathematics of 100 marks + TU IOST BIT Entrance.',
      accreditationBody: 'UGC Nepal',
      eligibleStreams: ['Science', 'Management', 'Humanities'],
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: progPuBitId,
      universityId: puId,
      levelId: levelMap.get(ProgramLevelName.BACHELOR)!,
      name: 'Bachelor in Information Technology (BIT)',
      code: 'BIT-PU',
      slug: 'pu-bit',
      description:
        'Purbanchal University 8-Semester BIT curriculum emphasizing Enterprise Java, Mobile App Development, Linux Administration, and Capstone Project work.',
      structureType: StructureType.SEMESTER,
      durationUnits: 8,
      durationYears: 4,
      totalCreditHours: 128,
      careerProspects: 'Enterprise Application Developer, Mobile Engineer, DevOps Specialist, IT Project Manager',
      baseEligibility: '10+2 Science or equivalent with minimum 45% aggregate or 2.0 CGPA + Purbanchal University Entrance.',
      accreditationBody: 'UGC Nepal',
      eligibleStreams: ['Science', 'Management'],
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: progPouBbaId,
      universityId: pouId,
      levelId: levelMap.get(ProgramLevelName.BACHELOR)!,
      name: 'Bachelor of Business Administration (BBA)',
      code: 'BBA',
      slug: 'pou-bba',
      description:
        'Pokhara University flagship 8-semester BBA program designed to prepare future business leaders, bankers, financial analysts, and entrepreneurs in Nepal.',
      structureType: StructureType.SEMESTER,
      durationUnits: 8,
      durationYears: 4,
      totalCreditHours: 120,
      careerProspects: 'Commercial Banker, Financial Analyst, Marketing Manager, Corporate Strategist, Entrepreneur',
      baseEligibility: 'Minimum 45% or CGPA 2.0 in +2 / A-Levels in any stream + Pokhara University UMATT Entrance.',
      accreditationBody: 'UGC Nepal',
      eligibleStreams: ['Science', 'Management', 'Humanities', 'Education'],
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: progTuBbsId,
      universityId: tuId,
      levelId: levelMap.get(ProgramLevelName.BACHELOR)!,
      name: 'Bachelor of Business Studies (BBS)',
      code: 'BBS',
      slug: 'tu-bbs',
      description:
        'Tribhuvan University 4-Year annual (YEARLY) system Bachelor of Business Studies covering Accounting, Finance, Taxation in Nepal, and Organizational Behavior.',
      structureType: StructureType.YEARLY,
      durationUnits: 4,
      durationYears: 4,
      totalCreditHours: 100,
      careerProspects: 'Chartered Accountancy Pathway, Tax Consultant, Commercial Banking Officer, Nepal Rastra Bank / Lok Sewa Officer',
      baseEligibility: 'Completed 10+2 in Management or Science with minimum D+ grade in each subject and CGPA 1.8.',
      accreditationBody: 'UGC Nepal',
      eligibleStreams: ['Management', 'Science', 'Humanities', 'Education'],
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: progTuMscId,
      universityId: tuId,
      levelId: levelMap.get(ProgramLevelName.MASTER)!,
      name: 'MSc in Computer Science and Information Technology (MSc CSIT)',
      code: 'MSC-CSIT',
      slug: 'tu-msc-csit',
      description:
        '2-Year (4 Semesters) Master program at Tribhuvan University IOST focusing on Advanced Algorithms, Machine Learning, Distributed Systems, High-Performance Computing, and Thesis Research.',
      structureType: StructureType.SEMESTER,
      durationUnits: 4,
      durationYears: 2,
      totalCreditHours: 64,
      careerProspects: 'AI Research Scientist, University Lecturer, Principal Software Architect, Chief Technology Officer (CTO)',
      baseEligibility: 'BSc CSIT, BE Computer, or BIT from a recognized university with minimum 2.0 CGPA + TU IOST MSc Entrance.',
      accreditationBody: 'UGC Nepal',
      eligibleStreams: ['Science'],
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: progKuBeId,
      universityId: kuId,
      levelId: levelMap.get(ProgramLevelName.BACHELOR)!,
      name: 'Bachelor of Engineering in Computer Engineering (BE CE)',
      code: 'BE-CE',
      slug: 'ku-be-ce',
      description:
        'Kathmandu University 4-Year (8 Semesters) Nepal Engineering Council (NEC) accredited Computer Engineering degree combining hardware systems, embedded computing, AI, and large-scale software systems.',
      structureType: StructureType.SEMESTER,
      durationUnits: 8,
      durationYears: 4,
      totalCreditHours: 142,
      careerProspects: 'Registered Computer Engineer (NEC), Embedded Systems Architect, AI/ML Engineer, Distributed Systems Engineer',
      baseEligibility: 'Minimum 50% or 2.4 CGPA in +2 Science (Physics, Chemistry, Mathematics) + KUCAT-CBT Entrance.',
      accreditationBody: 'NEC',
      eligibleStreams: ['Science'],
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: progPuDipId,
      universityId: puId,
      levelId: levelMap.get(ProgramLevelName.DIPLOMA)!,
      name: 'Diploma in Computer & IT Applications',
      code: 'DCITA',
      slug: 'pu-diploma-it',
      description: '3-Year yearly structured Diploma program in applied computing, networking, hardware maintenance, and web technologies.',
      structureType: StructureType.YEARLY,
      durationUnits: 3,
      durationYears: 3,
      totalCreditHours: 90,
      careerProspects: 'IT Support Engineer, Network Technician, Junior Web Developer, Sub-Engineer (IT)',
      baseEligibility: 'SEE / SLC pass with minimum C grade in Mathematics and Science.',
      accreditationBody: 'CTEVT',
      eligibleStreams: ['Science', 'Management', 'Humanities', 'Diploma'],
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: progTuCsitId,
      universityId: tuId,
      levelId: levelMap.get(ProgramLevelName.BACHELOR)!,
      name: 'BSc in Computer Science and Information Technology (BSc CSIT)',
      code: 'BSC-CSIT',
      slug: 'tu-bsc-csit',
      description:
        'Tribhuvan University IOST flagship 4-Year (8 Semesters, 126 Credit Hours) computing degree combining theoretical computer science, algorithms, operating systems, AI, compiler design, and industry internship.',
      structureType: StructureType.SEMESTER,
      durationUnits: 8,
      durationYears: 4,
      totalCreditHours: 126,
      careerProspects: 'Software Engineer, Data Scientist, Cybersecurity Specialist, Cloud & DevOps Engineer, Systems Architect, AI Researcher',
      baseEligibility: 'Passed +2 Science (Physical or Biological group with 100 marks Mathematics) with minimum C+ grade in each subject (or 55% aggregate) + TU IOST BSc CSIT Entrance Exam.',
      accreditationBody: 'UGC Nepal',
      eligibleStreams: ['Science'],
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: progTuBcaId,
      universityId: tuId,
      levelId: levelMap.get(ProgramLevelName.BACHELOR)!,
      name: 'Bachelor of Computer Application (BCA)',
      code: 'BCA',
      slug: 'tu-bca',
      description:
        'Tribhuvan University FoHSS 4-Year (8 Semesters, 126 Credit Hours) application-oriented software degree covering C, Java, Python, Web & Mobile Development, DotNet, MIS, three capstone projects, and mandatory internship.',
      structureType: StructureType.SEMESTER,
      durationUnits: 8,
      durationYears: 4,
      totalCreditHours: 126,
      careerProspects: 'Full-Stack Web Developer, Mobile App Developer, QA Automation Engineer, Database Administrator, UI/UX & Product Engineer',
      baseEligibility: 'Passed +2 / PCL in any stream (Science, Management, Humanities, Education) with minimum D+ grade in all subjects and 2.0 CGPA + TU FoHSS BCA Entrance.',
      accreditationBody: 'UGC Nepal',
      eligibleStreams: ['Science', 'Management', 'Humanities', 'Education'],
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: progTuBimId,
      universityId: tuId,
      levelId: levelMap.get(ProgramLevelName.BACHELOR)!,
      name: 'Bachelor of Information Management (BIM)',
      code: 'BIM',
      slug: 'tu-bim',
      description:
        'Tribhuvan University Faculty of Management 4-Year (8 Semesters, 126 Credit Hours) hybrid degree blending 60% Information Technology (Java, Python, DBMS, AI, Security) with 40% Management & Business Analytics.',
      structureType: StructureType.SEMESTER,
      durationUnits: 8,
      durationYears: 4,
      totalCreditHours: 126,
      careerProspects: 'Business Analyst, ERP Consultant, Product Manager, Information Systems Manager, FinTech Software Engineer',
      baseEligibility: 'Passed +2 or equivalent in any discipline with minimum C grade in all subjects (1.8 CGPA) + TU FoM CMAT Entrance Exam.',
      accreditationBody: 'UGC Nepal',
      eligibleStreams: ['Science', 'Management', 'Humanities'],
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: progTuBeCivilId,
      universityId: tuId,
      levelId: levelMap.get(ProgramLevelName.BACHELOR)!,
      name: 'Bachelor of Engineering in Civil Engineering (BE Civil)',
      code: 'BE-CIVIL',
      slug: 'tu-be-civil',
      description:
        'Tribhuvan University Institute of Engineering (IOE) 4-Year (8 Semesters, 140 Credit Hours) NEC-accredited Civil Engineering program covering Structural Design, Hydropower, Geotechnical, Highway Engineering, and Survey Camp.',
      structureType: StructureType.SEMESTER,
      durationUnits: 8,
      durationYears: 4,
      totalCreditHours: 140,
      careerProspects: 'Hydropower Engineer, Structural Design Consultant, Government Engineer (Lok Sewa Class III), Project Manager, Highway & Tunnel Engineer',
      baseEligibility: '+2 Science with Physics, Chemistry, and 200-marks Mathematics (minimum C grade in each subject) + IOE Pulchowk Computer-Based Entrance.',
      accreditationBody: 'NEC',
      eligibleStreams: ['Science', 'Diploma'],
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: progPouBeCompId,
      universityId: pouId,
      levelId: levelMap.get(ProgramLevelName.BACHELOR)!,
      name: 'Bachelor of Engineering in Computer Engineering (BE Computer)',
      code: 'BE-COMP-POU',
      slug: 'pou-be-computer',
      description:
        'Pokhara University 4-Year (8 Semesters, 136 Credit Hours) NEC-accredited Computer Engineering degree integrating Digital Logic, Microprocessors, Computer Networks, AI, Cloud Computing, and Minor/Major Engineering Projects.',
      structureType: StructureType.SEMESTER,
      durationUnits: 8,
      durationYears: 4,
      totalCreditHours: 136,
      careerProspects: 'Registered Computer Engineer, Network & Security Architect, Full-Stack Systems Developer, Embedded & IoT Engineer',
      baseEligibility: '+2 Science or A-Level with minimum C grade (45% aggregate) in Physics, Chemistry, and Mathematics + Pokhara University Engineering Entrance.',
      accreditationBody: 'NEC',
      eligibleStreams: ['Science', 'Diploma'],
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: progPouMbaId,
      universityId: pouId,
      levelId: levelMap.get(ProgramLevelName.MASTER)!,
      name: 'Master of Business Administration (MBA)',
      code: 'MBA-POU',
      slug: 'pou-mba',
      description:
        'Pokhara University 2-Year (4 Semesters / 6 Trimesters, 66 Credit Hours) postgraduate management degree developing executive leadership, corporate finance, strategic marketing, and entrepreneurship capabilities.',
      structureType: StructureType.SEMESTER,
      durationUnits: 4,
      durationYears: 2,
      totalCreditHours: 66,
      careerProspects: 'Commercial Bank Branch Manager, Investment Analyst, Management Consultant, Chief Operating Officer, Startup Founder',
      baseEligibility: 'Bachelor degree in any discipline with minimum 45% or 2.0 CGPA + Pokhara University Management Admission Test, GD & Personal Interview.',
      accreditationBody: 'UGC Nepal',
      eligibleStreams: ['Science', 'Management', 'Humanities', 'Education'],
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: progAfuBscAgId,
      universityId: afuId,
      levelId: levelMap.get(ProgramLevelName.BACHELOR)!,
      name: 'Bachelor of Science in Agriculture (BSc Ag)',
      code: 'BSC-AG',
      slug: 'afu-bsc-ag',
      description:
        'Agriculture and Forestry University (AFU) 4-Year (8 Semesters, 165 Credit Hours) degree in Agronomy, Horticulture, Plant Breeding, Soil Science, Entomology, Agricultural Economics, and Farm Practicum.',
      structureType: StructureType.SEMESTER,
      durationUnits: 8,
      durationYears: 4,
      totalCreditHours: 165,
      careerProspects: 'Agricultural Development Officer (Ministry of Agriculture), Agronomist, Seed & Plant Breeder, Agribusiness Consultant, FAO/INGO Specialist',
      baseEligibility: '+2 Science (or ISc Ag) with Biology, Chemistry, Physics, and English with minimum 50% or C+ grade + AFU Rampur Competitive Entrance.',
      accreditationBody: 'UGC Nepal',
      eligibleStreams: ['Science'],
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
  );

  // Helper to seed semester syllabuses cleanly
  const seedSemesterSyllabus = (
    programId: string,
    semesters: { sem: number; subjects: { code: string; name: string; cr: number; elective?: boolean; group?: string; th?: number; pr?: number }[] }[],
  ) => {
    for (const s of semesters) {
      const termId = prisma.uuid();
      prisma.state.terms.push({
        id: termId,
        programId,
        type: TermType.SEMESTER,
        termNumber: s.sem,
        title: `Semester ${s.sem}`,
      });
      s.subjects.forEach((sub, idx) => {
        prisma.state.subjects.push({
          id: prisma.uuid(),
          termId,
          code: sub.code,
          name: sub.name,
          creditHours: sub.cr,
          isElective: Boolean(sub.elective),
          electiveGroup: sub.group || null,
          description: null,
          theoryMarks: sub.th ?? 60,
          practicalMarks: sub.pr ?? 40,
          orderIndex: idx + 1,
        });
      });
    }
  };

  // 5A. Full 8-Semester Syllabus for TU BIT
  seedSemesterSyllabus(progTuBitId, [
    {
      sem: 1,
      subjects: [
        { code: 'BIT101', name: 'Introduction to Information Technology', cr: 3 },
        { code: 'BIT102', name: 'C Programming', cr: 3 },
        { code: 'BIT103', name: 'Digital Logic', cr: 3 },
        { code: 'MTH104', name: 'Basic Mathematics', cr: 3 },
        { code: 'SOC105', name: 'Sociology for IT', cr: 3 },
      ],
    },
    {
      sem: 2,
      subjects: [
        { code: 'BIT151', name: 'Microprocessor and Computer Architecture', cr: 3 },
        { code: 'BIT152', name: 'Discrete Structure', cr: 3 },
        { code: 'BIT153', name: 'Object Oriented Programming in Java', cr: 3 },
        { code: 'STA154', name: 'Basic Statistics', cr: 3 },
        { code: 'ECO155', name: 'Economics', cr: 3 },
      ],
    },
    {
      sem: 3,
      subjects: [
        { code: 'BIT201', name: 'Data Structures and Algorithms', cr: 3 },
        { code: 'BIT202', name: 'Database Management System', cr: 3 },
        { code: 'BIT203', name: 'Numerical Methods', cr: 3 },
        { code: 'BIT204', name: 'Operating Systems', cr: 3 },
        { code: 'MGT205', name: 'Principles of Management', cr: 3 },
      ],
    },
    {
      sem: 4,
      subjects: [
        { code: 'BIT251', name: 'Web Technology I', cr: 3 },
        { code: 'BIT252', name: 'Artificial Intelligence', cr: 3 },
        { code: 'BIT253', name: 'Systems Analysis and Design', cr: 3 },
        { code: 'BIT254', name: 'Network and Data Communications', cr: 3 },
        { code: 'OR255', name: 'Operations Research', cr: 3 },
      ],
    },
    {
      sem: 5,
      subjects: [
        { code: 'BIT301', name: 'Web Technology II (Full-Stack)', cr: 3 },
        { code: 'BIT302', name: 'Software Engineering', cr: 3 },
        { code: 'BIT303', name: 'Information Security', cr: 3 },
        { code: 'BIT304', name: 'Computer Graphics', cr: 3 },
        { code: 'ENG305', name: 'Technical Writing', cr: 3 },
      ],
    },
    {
      sem: 6,
      subjects: [
        { code: 'BIT351', name: 'NET Centric Computing', cr: 3 },
        { code: 'BIT352', name: 'Database Administration', cr: 3 },
        { code: 'BIT353', name: 'Management Information System', cr: 3 },
        { code: 'BIT354', name: 'Research Methodology', cr: 3 },
        { code: 'BIT355', name: 'Geographical Information System', cr: 3, elective: true, group: 'Elective I: Choose 1' },
      ],
    },
    {
      sem: 7,
      subjects: [
        { code: 'BIT401', name: 'Advanced Java Programming', cr: 3 },
        { code: 'BIT402', name: 'Software Project Management', cr: 3 },
        { code: 'BIT403', name: 'E-Commerce', cr: 3 },
        { code: 'BIT404', name: 'Project Work', cr: 3 },
        { code: 'BIT405', name: 'Mobile Application Development', cr: 3, elective: true, group: 'Elective II: Choose 1' },
      ],
    },
    {
      sem: 8,
      subjects: [
        { code: 'BIT451', name: 'Network System Administration', cr: 3 },
        { code: 'BIT452', name: 'E-Governance', cr: 3 },
        { code: 'BIT453', name: 'Internship', cr: 6 },
        { code: 'BIT454', name: 'Cloud Computing & Data Warehousing', cr: 3, elective: true, group: 'Elective III: Choose 1' },
      ],
    },
  ]);

  // 5B. Full 8-Semester Syllabus for TU BSc CSIT (126 Credits, Official IOST Curriculum from Edusanjal)
  seedSemesterSyllabus(progTuCsitId, [
    {
      sem: 1,
      subjects: [
        { code: 'CSC109', name: 'Introduction to Information Technology', cr: 3 },
        { code: 'CSC110', name: 'C Programming', cr: 3 },
        { code: 'CSC111', name: 'Digital Logic', cr: 3 },
        { code: 'MTH112', name: 'Mathematics I (Calculus)', cr: 3, th: 80, pr: 20 },
        { code: 'PHY113', name: 'Physics', cr: 3 },
      ],
    },
    {
      sem: 2,
      subjects: [
        { code: 'CSC160', name: 'Discrete Structure', cr: 3, th: 80, pr: 20 },
        { code: 'CSC161', name: 'Object-Oriented Programming (C++)', cr: 3 },
        { code: 'CSC162', name: 'Microprocessor', cr: 3 },
        { code: 'MTH163', name: 'Mathematics II (Linear Algebra)', cr: 3, th: 80, pr: 20 },
        { code: 'STA164', name: 'Statistics I', cr: 3 },
      ],
    },
    {
      sem: 3,
      subjects: [
        { code: 'CSC206', name: 'Data Structures and Algorithms', cr: 3 },
        { code: 'CSC207', name: 'Numerical Methods', cr: 3 },
        { code: 'CSC208', name: 'Computer Architecture', cr: 3 },
        { code: 'CSC209', name: 'Computer Graphics', cr: 3 },
        { code: 'STA210', name: 'Statistics II', cr: 3 },
      ],
    },
    {
      sem: 4,
      subjects: [
        { code: 'CSC257', name: 'Theory of Computation', cr: 3, th: 80, pr: 20 },
        { code: 'CSC258', name: 'Computer Networks', cr: 3 },
        { code: 'CSC259', name: 'Operating Systems', cr: 3 },
        { code: 'CSC260', name: 'Database Management System', cr: 3 },
        { code: 'CSC261', name: 'Artificial Intelligence', cr: 3 },
      ],
    },
    {
      sem: 5,
      subjects: [
        { code: 'CSC314', name: 'Design and Analysis of Algorithms', cr: 3, th: 80, pr: 20 },
        { code: 'CSC315', name: 'System Analysis and Design', cr: 3, th: 80, pr: 20 },
        { code: 'CSC316', name: 'Cryptography', cr: 3 },
        { code: 'CSC317', name: 'Simulation and Modeling', cr: 3 },
        { code: 'CSC318', name: 'Web Technology', cr: 3 },
        { code: 'CSC321', name: 'Image Processing', cr: 3, elective: true, group: 'Elective I: Choose 1' },
      ],
    },
    {
      sem: 6,
      subjects: [
        { code: 'CSC364', name: 'Software Engineering', cr: 3, th: 80, pr: 20 },
        { code: 'CSC365', name: 'Compiler Design and Construction', cr: 3 },
        { code: 'CSC366', name: 'E-Governance', cr: 3 },
        { code: 'CSC367', name: 'NET Centric Computing', cr: 3 },
        { code: 'CSC368', name: 'Technical Writing', cr: 3, th: 80, pr: 20 },
        { code: 'CSC372', name: 'Neural Networks', cr: 3, elective: true, group: 'Elective II: Choose 1' },
      ],
    },
    {
      sem: 7,
      subjects: [
        { code: 'CSC409', name: 'Advanced Java Programming', cr: 3 },
        { code: 'CSC410', name: 'Data Warehousing and Data Mining', cr: 3 },
        { code: 'MGT411', name: 'Principles of Management', cr: 3, th: 80, pr: 20 },
        { code: 'CSC412', name: 'Project Work', cr: 3, th: 0, pr: 100 },
        { code: 'CSC415', name: 'Software Project Management', cr: 3, elective: true, group: 'Elective III: Choose 1' },
      ],
    },
    {
      sem: 8,
      subjects: [
        { code: 'CSC461', name: 'Advanced Database', cr: 3 },
        { code: 'CSC462', name: 'Internship', cr: 6, th: 0, pr: 100 },
        { code: 'CSC465', name: 'Cloud Computing', cr: 3, elective: true, group: 'Elective IV: Choose 1' },
        { code: 'CSC468', name: 'Distributed & Cloud Networking', cr: 3, elective: true, group: 'Elective V: Choose 1' },
      ],
    },
  ]);

  // 5C. Full 8-Semester Syllabus for TU BCA (FoHSS Curriculum from Edusanjal & CollegesNepal)
  seedSemesterSyllabus(progTuBcaId, [
    {
      sem: 1,
      subjects: [
        { code: 'CACS101', name: 'Computer Fundamentals and Applications', cr: 4 },
        { code: 'CACO102', name: 'Society and Technology', cr: 3, th: 80, pr: 20 },
        { code: 'CAEN103', name: 'English I', cr: 3, th: 80, pr: 20 },
        { code: 'CAMT104', name: 'Mathematics I', cr: 3, th: 80, pr: 20 },
        { code: 'CACS105', name: 'Digital Logic', cr: 3 },
      ],
    },
    {
      sem: 2,
      subjects: [
        { code: 'CACS151', name: 'C Programming', cr: 4 },
        { code: 'CAAC152', name: 'Financial Accounting', cr: 3, th: 80, pr: 20 },
        { code: 'CAEN153', name: 'English II', cr: 3, th: 80, pr: 20 },
        { code: 'CAMT154', name: 'Mathematics II', cr: 3, th: 80, pr: 20 },
        { code: 'CACS155', name: 'Microprocessor and Computer Architecture', cr: 3 },
      ],
    },
    {
      sem: 3,
      subjects: [
        { code: 'CACS201', name: 'Data Structures and Algorithms', cr: 3 },
        { code: 'CAST202', name: 'Probability and Statistics', cr: 3 },
        { code: 'CACS203', name: 'System Analysis and Design', cr: 3 },
        { code: 'CACS204', name: 'OOP in Java', cr: 3 },
        { code: 'CACS205', name: 'Web Technology', cr: 3 },
      ],
    },
    {
      sem: 4,
      subjects: [
        { code: 'CACS251', name: 'Operating Systems', cr: 3 },
        { code: 'CACS252', name: 'Numerical Methods', cr: 3 },
        { code: 'CACS253', name: 'Software Engineering', cr: 3 },
        { code: 'CACS254', name: 'Scripting Language (JavaScript & PHP)', cr: 3 },
        { code: 'CACS255', name: 'Database Management System', cr: 3 },
        { code: 'CAPJ256', name: 'Project I', cr: 2, th: 0, pr: 100 },
      ],
    },
    {
      sem: 5,
      subjects: [
        { code: 'CACS301', name: 'MIS and E-Business', cr: 3 },
        { code: 'CACS302', name: 'DotNet Technology', cr: 3 },
        { code: 'CACS303', name: 'Computer Networking', cr: 3 },
        { code: 'CAMG304', name: 'Introduction to Management', cr: 3, th: 80, pr: 20 },
        { code: 'CACS305', name: 'Computer Graphics and Animation', cr: 3 },
      ],
    },
    {
      sem: 6,
      subjects: [
        { code: 'CACS351', name: 'Mobile Programming (Android/iOS)', cr: 3 },
        { code: 'CACS352', name: 'Distributed System', cr: 3 },
        { code: 'CAEC353', name: 'Applied Economics', cr: 3, th: 80, pr: 20 },
        { code: 'CACS354', name: 'Advanced Java Programming', cr: 3 },
        { code: 'CACS355', name: 'Network Programming', cr: 3 },
        { code: 'CAPJ356', name: 'Project II', cr: 2, th: 0, pr: 100 },
      ],
    },
    {
      sem: 7,
      subjects: [
        { code: 'CACS401', name: 'Cyber Law and Professional Ethics', cr: 3, th: 80, pr: 20 },
        { code: 'CACS402', name: 'Cloud Computing', cr: 3 },
        { code: 'CAIN403', name: 'Internship', cr: 3, th: 0, pr: 100 },
        { code: 'CACS404', name: 'Image Processing', cr: 3, elective: true, group: 'Elective I: Choose 1' },
        { code: 'CACS406', name: 'Advanced DotNet Technology', cr: 3, elective: true, group: 'Elective II: Choose 1' },
      ],
    },
    {
      sem: 8,
      subjects: [
        { code: 'CAOR451', name: 'Operations Research', cr: 3, th: 80, pr: 20 },
        { code: 'CAPJ452', name: 'Project III (Major Capstone)', cr: 6, th: 0, pr: 100 },
        { code: 'CACS453', name: 'Database Programming & Administration', cr: 3, elective: true, group: 'Elective III: Choose 1' },
        { code: 'CACS456', name: 'Artificial Intelligence & Machine Learning', cr: 3, elective: true, group: 'Elective IV: Choose 1' },
      ],
    },
  ]);

  // 5D. Syllabus for TU BIM, TU BE Civil, PoU BBA, KU BE Computer
  seedSemesterSyllabus(progTuBimId, [
    {
      sem: 1,
      subjects: [
        { code: 'IT231', name: 'Foundation of Information Technology', cr: 3 },
        { code: 'IT232', name: 'C Programming', cr: 3 },
        { code: 'ENG206', name: 'English I', cr: 3, th: 100, pr: 0 },
        { code: 'MGT231', name: 'Foundation of Business Management', cr: 3, th: 100, pr: 0 },
        { code: 'MTH201', name: 'Basic Mathematics', cr: 3, th: 100, pr: 0 },
      ],
    },
    {
      sem: 2,
      subjects: [
        { code: 'IT233', name: 'Digital Logic', cr: 3 },
        { code: 'IT234', name: 'Object Oriented Programming with Java', cr: 3 },
        { code: 'IT235', name: 'Discrete Structure', cr: 3 },
        { code: 'ENG207', name: 'Business Communications', cr: 3, th: 100, pr: 0 },
        { code: 'MGT241', name: 'Organizational Behavior & HRM', cr: 3, th: 100, pr: 0 },
      ],
    },
    {
      sem: 3,
      subjects: [
        { code: 'IT236', name: 'Microprocessor and Computer Architecture', cr: 3 },
        { code: 'IT237', name: 'Web Technology I', cr: 3 },
        { code: 'IT238', name: 'Data Structures and Algorithms', cr: 3 },
        { code: 'ACC201', name: 'Financial Accounting', cr: 3, th: 100, pr: 0 },
        { code: 'STT201', name: 'Business Statistics', cr: 3, th: 100, pr: 0 },
      ],
    },
    {
      sem: 4,
      subjects: [
        { code: 'IT239', name: 'Web Technology II', cr: 3 },
        { code: 'IT240', name: 'Database Management System', cr: 3 },
        { code: 'IT241', name: 'Operating Systems', cr: 3 },
        { code: 'IT242', name: 'Business Data Communication and Networking', cr: 3 },
        { code: 'ECO206', name: 'Economics for Business', cr: 3, th: 100, pr: 0 },
        { code: 'ACC202', name: 'Cost and Management Accounting', cr: 3, th: 100, pr: 0 },
      ],
    },
  ]);

  seedSemesterSyllabus(progTuBeCivilId, [
    {
      sem: 1,
      subjects: [
        { code: 'SH401', name: 'Engineering Mathematics I', cr: 4, th: 80, pr: 20 },
        { code: 'CE401', name: 'Applied Mechanics (Statics)', cr: 3, th: 80, pr: 20 },
        { code: 'EE401', name: 'Basic Electrical Engineering', cr: 3 },
        { code: 'SH402', name: 'Engineering Physics', cr: 4 },
        { code: 'ME401', name: 'Engineering Drawing I', cr: 2, th: 40, pr: 60 },
        { code: 'CT401', name: 'Computer Programming', cr: 3 },
      ],
    },
    {
      sem: 2,
      subjects: [
        { code: 'SH451', name: 'Engineering Mathematics II', cr: 3, th: 80, pr: 20 },
        { code: 'CE451', name: 'Strength of Materials', cr: 3 },
        { code: 'CE452', name: 'Engineering Materials', cr: 3 },
        { code: 'SH453', name: 'Engineering Chemistry', cr: 3 },
        { code: 'CE453', name: 'Engineering Geology I', cr: 2 },
      ],
    },
    {
      sem: 5,
      subjects: [
        { code: 'CE601', name: 'Theory of Structures II', cr: 3 },
        { code: 'CE602', name: 'Foundation Engineering', cr: 4 },
        { code: 'CE603', name: 'Water Supply Engineering', cr: 3 },
        { code: 'CE605', name: 'Concrete Technology and Masonry Structure', cr: 3 },
        { code: 'CE606', name: 'Survey Camp', cr: 2, th: 0, pr: 100 },
      ],
    },
    {
      sem: 7,
      subjects: [
        { code: 'CE701', name: 'Hydropower Engineering', cr: 4 },
        { code: 'CE702', name: 'Project Engineering', cr: 3 },
        { code: 'CE703', name: 'Transportation Engineering II', cr: 3 },
        { code: 'CE704', name: 'Design of RCC Structure', cr: 4 },
        { code: 'CE725', name: 'Earthquake Resistant Design of Structures', cr: 3, elective: true, group: 'Elective I: Choose 1' },
      ],
    },
  ]);

  seedSemesterSyllabus(progPouBbaId, [
    {
      sem: 1,
      subjects: [
        { code: 'ENG101', name: 'English I', cr: 3, th: 100, pr: 0 },
        { code: 'MGT111', name: 'Principles of Management', cr: 3, th: 100, pr: 0 },
        { code: 'ACC121', name: 'Financial Accounting I', cr: 3, th: 100, pr: 0 },
        { code: 'ECO131', name: 'Microeconomics', cr: 3, th: 100, pr: 0 },
        { code: 'MIS141', name: 'Computer and IT Applications', cr: 3 },
      ],
    },
    {
      sem: 2,
      subjects: [
        { code: 'ENG102', name: 'Business Communication', cr: 3, th: 100, pr: 0 },
        { code: 'MTH102', name: 'Business Mathematics I', cr: 3, th: 100, pr: 0 },
        { code: 'ACC122', name: 'Financial Accounting II', cr: 3, th: 100, pr: 0 },
        { code: 'ECO132', name: 'Macroeconomics', cr: 3, th: 100, pr: 0 },
        { code: 'PSY101', name: 'General Psychology', cr: 3, th: 100, pr: 0 },
      ],
    },
    {
      sem: 7,
      subjects: [
        { code: 'MGT411', name: 'Strategic Management', cr: 3, th: 100, pr: 0 },
        { code: 'ENT401', name: 'Entrepreneurship & Small Business Management', cr: 3, th: 100, pr: 0 },
        { code: 'PRJ490', name: 'Internship & Corporate Attachment', cr: 3, th: 0, pr: 100 },
        { code: 'FIN421', name: 'Commercial Bank Operations in Nepal', cr: 3, elective: true, group: 'Finance Specialization' },
      ],
    },
  ]);

  // Add 4-Year YEARLY syllabus for TU BBS
  for (let yr = 1; yr <= 4; yr++) {
    const termId = prisma.uuid();
    prisma.state.terms.push({
      id: termId,
      programId: progTuBbsId,
      type: TermType.YEAR,
      termNumber: yr,
      title: `Year ${yr}`,
    });
    const bbsSubjects = [
      { code: `MGT-20${yr}A`, name: `Business English & Communication Year ${yr}`, cr: 5, elective: false },
      { code: `MGT-20${yr}B`, name: `Financial Accounting & Analysis ${yr}`, cr: 10, elective: false },
      { code: `MGT-20${yr}C`, name: `Macroeconomics & Nepal Economy ${yr}`, cr: 5, elective: false },
      {
        code: `FIN-25${yr}`,
        name: `Commercial Banking Specialization ${yr}`,
        cr: 5,
        elective: yr === 4,
      },
    ];
    bbsSubjects.forEach((sub, idx) => {
      prisma.state.subjects.push({
        id: prisma.uuid(),
        termId,
        code: sub.code,
        name: sub.name,
        creditHours: sub.cr,
        isElective: sub.elective,
        electiveGroup: sub.elective ? 'Concentration Area (Choose 1)' : null,
        description: null,
        theoryMarks: 100,
        practicalMarks: null,
        orderIndex: idx + 1,
      });
    });
  }

  // 6. Seed 14 Realistic Nepali Colleges (strictly affiliated to ONE university each, from CollegesNepal & Edusanjal)
  const colSxcId = '30000000-0000-4000-8000-000000000001';
  const colAscolId = '30000000-0000-4000-8000-000000000002';
  const colAceId = '30000000-0000-4000-8000-000000000003';
  const colKusomId = '30000000-0000-4000-8000-000000000004';
  const colKantipurId = '30000000-0000-4000-8000-000000000005';
  const colPulchowkId = '30000000-0000-4000-8000-000000000006';
  const colAmritId = '30000000-0000-4000-8000-000000000007';
  const colDeerwalkId = '30000000-0000-4000-8000-000000000008';
  const colKistId = '30000000-0000-4000-8000-000000000009';
  const colPrimeId = '30000000-0000-4000-8000-000000000010';
  const colPkId = '30000000-0000-4000-8000-000000000011';
  const colNcitId = '30000000-0000-4000-8000-000000000012';
  const colApexId = '30000000-0000-4000-8000-000000000013';
  const colAfuRampurId = '30000000-0000-4000-8000-000000000014';

  prisma.state.colleges.push(
    {
      id: colSxcId,
      userId: sxcCollegeUser.id,
      universityId: tuId,
      name: "St. Xavier's College, Maitighar",
      slug: 'st-xaviers-college-maitighar',
      description:
        "St. Xavier's College (SXC), Maitighar, Kathmandu, founded by the Nepal Jesuit Society in 1988, is one of Nepal's most prestigious colleges affiliated with Tribhuvan University for BSc CSIT, BIT, BIM, and BBS.",
      logoUrl: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=300&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=1400&q=80',
      address: 'Maitighar, Kathmandu',
      provinceId: kathmandu.provinceId,
      districtId: kathmandu.districtId,
      cityId: kathmandu.cityId,
      latitude: 27.6931,
      longitude: 85.3216,
      contactEmail: 'admissions@sxc.edu.np',
      contactPhone: '+977-014221365',
      website: 'https://sxc.edu.np',
      establishedYear: 1988,
      facilities: ['Digital Library', 'Robotics & AI Lab', 'Basketball Court', 'Watrin Auditorium', 'Cafeteria'],
      accreditations: ['UGC Nepal', 'TU IOST Accredited'],
      approvalStatus: ApprovalStatus.APPROVED,
      affiliationStatus: AffiliationStatus.APPROVED,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: colAscolId,
      userId: null,
      universityId: tuId,
      name: 'Patan Multiple Campus',
      slug: 'patan-multiple-campus',
      description:
        'Patan Multiple Campus (PMC) in Patan Dhoka, Lalitpur is a historic constituent campus of Tribhuvan University renowned for BIT, BSc CSIT, BCA, MSc CSIT, and BBS programs at government-subsidized constituent fees.',
      logoUrl: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=300&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1498243691581-b145c3f54a5a?auto=format&fit=crop&w=1400&q=80',
      address: 'Patan Dhoka, Lalitpur',
      provinceId: lalitpur.provinceId,
      districtId: lalitpur.districtId,
      cityId: lalitpur.cityId,
      latitude: 27.6766,
      longitude: 85.3188,
      contactEmail: 'info@pmc.tu.edu.np',
      contactPhone: '+977-015526192',
      website: 'https://pmc.tu.edu.np',
      establishedYear: 1954,
      facilities: ['Central Computer Lab', 'Science Library', 'Sports Ground', 'Research Cell'],
      accreditations: ['UGC Nepal', 'TU Constituent'],
      approvalStatus: ApprovalStatus.APPROVED,
      affiliationStatus: AffiliationStatus.APPROVED,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: colAceId,
      userId: null,
      universityId: pouId,
      name: 'Ace Institute of Management',
      slug: 'ace-institute-of-management',
      description:
        'Ace Institute of Management in New Baneshwor, Kathmandu is a premier Pokhara University affiliated business school offering BBA, MBA, and executive management programs with strong corporate placement.',
      logoUrl: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=300&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1519452635265-7b1fbfd1e4e0?auto=format&fit=crop&w=1400&q=80',
      address: 'New Baneshwor, Kathmandu',
      provinceId: kathmandu.provinceId,
      districtId: kathmandu.districtId,
      cityId: kathmandu.cityId,
      latitude: 27.6915,
      longitude: 85.335,
      contactEmail: 'admissions@ace.edu.np',
      contactPhone: '+977-014474712',
      website: 'https://ace.edu.np',
      establishedYear: 1999,
      facilities: ['Incubation Center', 'Financial Simulation Lab', 'Executive Lounge', 'Career Placement Cell'],
      accreditations: ['UGC Nepal'],
      approvalStatus: ApprovalStatus.APPROVED,
      affiliationStatus: AffiliationStatus.APPROVED,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: colKusomId,
      userId: null,
      universityId: kuId,
      name: 'Kathmandu University School of Engineering (KUSOE)',
      slug: 'ku-school-of-engineering',
      description:
        'Located at the main Dhulikhel campus, KUSOE offers world-class Computer Engineering, AI, Mechanical, and Electrical Engineering programs under Kathmandu University.',
      logoUrl: 'https://images.unsplash.com/photo-1592280771190-3e2e4d571952?auto=format&fit=crop&w=300&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1400&q=80',
      address: 'Dhulikhel, Kavrepalanchok',
      provinceId: dhulikhel.provinceId,
      districtId: dhulikhel.districtId,
      cityId: dhulikhel.cityId,
      latitude: 27.6194,
      longitude: 85.5386,
      contactEmail: 'soe@ku.edu.np',
      contactPhone: '+977-011415100',
      website: 'https://soe.ku.edu.np',
      establishedYear: 1994,
      facilities: ['Supercomputing Lab', 'High-Voltage Lab', 'On-Campus Hostel', 'Medical Center'],
      accreditations: ['UGC Nepal', 'NEC'],
      approvalStatus: ApprovalStatus.APPROVED,
      affiliationStatus: AffiliationStatus.APPROVED,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: colKantipurId,
      userId: null,
      universityId: puId,
      name: 'Kantipur City College (KCC)',
      slug: 'kantipur-city-college',
      description:
        'Kantipur City College in Putalisadak, Kathmandu is the pioneer Purbanchal University affiliated college for BIT, BCA, BE Civil, and IT diplomas.',
      logoUrl: 'https://images.unsplash.com/photo-1564981797816-1043664bf78d?auto=format&fit=crop&w=300&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=1400&q=80',
      address: 'Putalisadak, Kathmandu',
      provinceId: kathmandu.provinceId,
      districtId: kathmandu.districtId,
      cityId: kathmandu.cityId,
      latitude: 27.7058,
      longitude: 85.3212,
      contactEmail: 'info@kcc.edu.np',
      contactPhone: '+977-014430239',
      website: 'https://kcc.edu.np',
      establishedYear: 2000,
      facilities: ['Software Development Cell', 'Networking Lab', 'Conference Hall'],
      accreditations: ['UGC Nepal', 'CTEVT'],
      approvalStatus: ApprovalStatus.APPROVED,
      affiliationStatus: AffiliationStatus.APPROVED,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: colPulchowkId,
      userId: null,
      universityId: tuId,
      name: 'IOE Pulchowk Campus',
      slug: 'ioe-pulchowk-campus',
      description:
        'Pulchowk Campus in Lalitpur is the central constituent campus of the Institute of Engineering (IOE), Tribhuvan University, and the #1 ranked engineering institution in Nepal for BE Civil, Computer, Mechanical, Electrical, and Architecture.',
      logoUrl: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=300&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1581092335397-9583fe92d232?auto=format&fit=crop&w=1400&q=80',
      address: 'Pulchowk, Lalitpur',
      provinceId: lalitpur.provinceId,
      districtId: lalitpur.districtId,
      cityId: lalitpur.cityId,
      latitude: 27.6815,
      longitude: 85.3186,
      contactEmail: 'dean@ioe.edu.np',
      contactPhone: '+977-015521260',
      website: 'https://pcampus.edu.np',
      establishedYear: 1972,
      facilities: ['Center for Energy Studies', 'Structural & Hydraulics Lab', 'LOCUS Robotics Hub', 'IOE Central Library', 'On-Campus Hostel'],
      accreditations: ['UGC Nepal', 'NEC', 'TU Constituent'],
      approvalStatus: ApprovalStatus.APPROVED,
      affiliationStatus: AffiliationStatus.APPROVED,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: colAmritId,
      userId: null,
      universityId: tuId,
      name: 'Amrit Science Campus (ASCOL)',
      slug: 'amrit-science-campus-ascol',
      description:
        'Amrit Science Campus (ASCOL), located in Lainchaur, Kathmandu, is the premier pure and applied science constituent campus of Tribhuvan University, offering BSc CSIT, BIT, and MSc programs.',
      logoUrl: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=300&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=1400&q=80',
      address: 'Lainchaur, Kathmandu',
      provinceId: kathmandu.provinceId,
      districtId: kathmandu.districtId,
      cityId: kathmandu.cityId,
      latitude: 27.7172,
      longitude: 85.3138,
      contactEmail: 'info@ascol.edu.np',
      contactPhone: '+977-014411637',
      website: 'https://ascol.edu.np',
      establishedYear: 1962,
      facilities: ['CSIT Systems Lab', 'Physics & Optics Lab', 'Science Reference Library', 'ASCOL Hostel'],
      accreditations: ['UGC Nepal', 'TU Constituent'],
      approvalStatus: ApprovalStatus.APPROVED,
      affiliationStatus: AffiliationStatus.APPROVED,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: colDeerwalkId,
      userId: null,
      universityId: tuId,
      name: 'Deerwalk Institute of Technology (DWIT)',
      slug: 'deerwalk-institute-of-technology',
      description:
        'Deerwalk Institute of Technology (DWIT) in Sifal, Kathmandu is a leading Tribhuvan University affiliated IT college offering BSc CSIT and BCA with mandatory industry internships, student clubs, and US software industry exposure.',
      logoUrl: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=300&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1400&q=80',
      address: 'Sifal, Jaya Bageshwori, Kathmandu',
      provinceId: kathmandu.provinceId,
      districtId: kathmandu.districtId,
      cityId: kathmandu.cityId,
      latitude: 27.7114,
      longitude: 85.3446,
      contactEmail: 'contact@deerwalk.edu.np',
      contactPhone: '+977-014585424',
      website: 'https://deerwalk.edu.np',
      establishedYear: 2010,
      facilities: ['Deerwalk R&D Software Center', 'Digital Media Studio', 'Futsal & Basketball Court', 'Organic Cafeteria'],
      accreditations: ['UGC Nepal'],
      approvalStatus: ApprovalStatus.APPROVED,
      affiliationStatus: AffiliationStatus.APPROVED,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: colKistId,
      userId: null,
      universityId: tuId,
      name: 'KIST College & SS, Kamalpokhari',
      slug: 'kist-college-kamalpokhari',
      description:
        'KIST College in Kamalpokhari, Kathmandu is an established Tribhuvan University affiliated institution known for high board rankings in BIM, BCA, BSc CSIT, and BBS.',
      logoUrl: 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=300&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=1400&q=80',
      address: 'Kamalpokhari, Kathmandu',
      provinceId: kathmandu.provinceId,
      districtId: kathmandu.districtId,
      cityId: kathmandu.cityId,
      latitude: 27.7105,
      longitude: 85.3264,
      contactEmail: 'info@kist.edu.np',
      contactPhone: '+977-014534990',
      website: 'https://kist.edu.np',
      establishedYear: 1995,
      facilities: ['E-Library', 'BIM & BCA Innovation Lab', 'Auditorium', 'Managed Student Hostels'],
      accreditations: ['UGC Nepal'],
      approvalStatus: ApprovalStatus.APPROVED,
      affiliationStatus: AffiliationStatus.APPROVED,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: colPrimeId,
      userId: null,
      universityId: tuId,
      name: 'Prime College, Khusibu',
      slug: 'prime-college-khusibu',
      description:
        'Prime College in Khusibu, Nayabazar, Kathmandu is a premier IT and Management college affiliated with Tribhuvan University offering BCA, BIM, BSc CSIT, BBM, and BBS.',
      logoUrl: 'https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=300&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=1400&q=80',
      address: 'Khusibu, Nayabazar, Kathmandu',
      provinceId: kathmandu.provinceId,
      districtId: kathmandu.districtId,
      cityId: kathmandu.cityId,
      latitude: 27.7192,
      longitude: 85.3075,
      contactEmail: 'info@prime.edu.np',
      contactPhone: '+977-014961690',
      website: 'https://prime.edu.np',
      establishedYear: 2001,
      facilities: ['Prime IT Club', 'Entrepreneurship Cell', 'Cisco Networking Lab', 'Digital Library'],
      accreditations: ['UGC Nepal'],
      approvalStatus: ApprovalStatus.APPROVED,
      affiliationStatus: AffiliationStatus.APPROVED,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: colPkId,
      userId: null,
      universityId: tuId,
      name: 'Padma Kanya Multiple Campus (PK Campus)',
      slug: 'padma-kanya-multiple-campus',
      description:
        'Padma Kanya Multiple Campus in Bagbazar, Kathmandu, established in 1951, is Nepal’s premier women’s constituent campus of Tribhuvan University offering BCA, BIM, BSc CSIT, BBA, and Humanities degrees.',
      logoUrl: 'https://images.unsplash.com/photo-1577962917302-cd874c4e31d2?auto=format&fit=crop&w=300&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1577962917302-cd874c4e31d2?auto=format&fit=crop&w=1400&q=80',
      address: 'Bagbazar, Kathmandu',
      provinceId: kathmandu.provinceId,
      districtId: kathmandu.districtId,
      cityId: kathmandu.cityId,
      latitude: 27.7056,
      longitude: 85.3189,
      contactEmail: 'info@pkcampus.edu.np',
      contactPhone: '+977-014225209',
      website: 'https://pkcampus.edu.np',
      establishedYear: 1951,
      facilities: ['Women Computing Wing', 'On-Campus Girls Hostel', 'Central Library', 'Seminar Complex'],
      accreditations: ['UGC Nepal', 'TU Constituent'],
      approvalStatus: ApprovalStatus.APPROVED,
      affiliationStatus: AffiliationStatus.APPROVED,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: colNcitId,
      userId: null,
      universityId: pouId,
      name: 'Nepal College of Information Technology (NCIT)',
      slug: 'nepal-college-of-information-technology-ncit',
      description:
        'NCIT in Balkumari, Lalitpur is one of the largest Pokhara University affiliated engineering and IT colleges in Nepal, offering BE Computer, BE Software, BE Civil, BCA, BBA, and ME/MSc programs.',
      logoUrl: 'https://images.unsplash.com/photo-1581092921461-eab62e97a780?auto=format&fit=crop&w=300&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1581092921461-eab62e97a780?auto=format&fit=crop&w=1400&q=80',
      address: 'Balkumari, Lalitpur',
      provinceId: lalitpur.provinceId,
      districtId: lalitpur.districtId,
      cityId: lalitpur.cityId,
      latitude: 27.6713,
      longitude: 85.3387,
      contactEmail: 'info@ncit.edu.np',
      contactPhone: '+977-015186354',
      website: 'https://ncit.edu.np',
      establishedYear: 2001,
      facilities: ['Microprocessor & IoT Lab', 'Software Incubation Center', 'Robotics Club', 'Central Engineering Library'],
      accreditations: ['UGC Nepal', 'NEC'],
      approvalStatus: ApprovalStatus.APPROVED,
      affiliationStatus: AffiliationStatus.APPROVED,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: colApexId,
      userId: null,
      universityId: pouId,
      name: 'Apex College, Mid-Baneshwor',
      slug: 'apex-college-mid-baneshwor',
      description:
        'Apex College in Mid-Baneshwor, Kathmandu is a flagship Pokhara University affiliated business and IT school offering BBA, BBA-BI, BCIS, and MBA degrees.',
      logoUrl: 'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=300&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=1400&q=80',
      address: 'Devkota Sadak, Mid-Baneshwor, Kathmandu',
      provinceId: kathmandu.provinceId,
      districtId: kathmandu.districtId,
      cityId: kathmandu.cityId,
      latitude: 27.6976,
      longitude: 85.3398,
      contactEmail: 'admissions@apexcollege.edu.np',
      contactPhone: '+977-014478841',
      website: 'https://apexcollege.edu.np',
      establishedYear: 2000,
      facilities: ['Case Method Amphitheatre', 'Business Research Center', 'Career Placement & Alumni Cell', 'Verified Partner Hostels'],
      accreditations: ['UGC Nepal'],
      approvalStatus: ApprovalStatus.APPROVED,
      affiliationStatus: AffiliationStatus.APPROVED,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: colAfuRampurId,
      userId: null,
      universityId: afuId,
      name: 'AFU Central Faculty of Agriculture, Rampur',
      slug: 'afu-central-campus-rampur',
      description:
        'Located in Rampur, Bharatpur, Chitwan, the Central Faculty of Agriculture at AFU provides extensive experimental farms, horticulture orchards, laboratories, and residential hostels for BSc Ag and postgraduate students.',
      logoUrl: 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=300&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=1400&q=80',
      address: 'Rampur, Bharatpur, Chitwan',
      provinceId: bharatpur.provinceId,
      districtId: bharatpur.districtId,
      cityId: bharatpur.cityId,
      latitude: 27.6495,
      longitude: 84.3518,
      contactEmail: 'foa@afu.edu.np',
      contactPhone: '+977-056591141',
      website: 'https://afu.edu.np',
      establishedYear: 1972,
      facilities: ['Agronomy Research Farm', 'Plant Breeding & Genetics Lab', 'Soil Testing Center', 'On-Campus Hostels'],
      accreditations: ['UGC Nepal'],
      approvalStatus: ApprovalStatus.APPROVED,
      affiliationStatus: AffiliationStatus.APPROVED,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
  );

  // 7. Seed Hostels & FAQs (Scraped from CollegesNepal & Edusanjal)
  prisma.state.hostels.push(
    {
      id: prisma.uuid(),
      collegeId: colSxcId,
      isAvailable: true,
      boysAvailable: true,
      girlsAvailable: true,
      capacity: 120,
      monthlyFee: 13500,
      facilities: ['High-Speed Fiber Wi-Fi', '24/7 Security', 'Hygienic Mess', 'Study Lounge'],
      description: 'Partner boys and girls residential blocks within walking distance of Maitighar campus.',
    },
    {
      id: prisma.uuid(),
      collegeId: colKusomId,
      isAvailable: true,
      boysAvailable: true,
      girlsAvailable: true,
      capacity: 450,
      monthlyFee: 8500,
      facilities: ['On-Campus Residence', 'Solar Hot Water', 'Sports Complex', 'Reading Room'],
      description: 'Full on-campus residential hostels in Dhulikhel.',
    },
    {
      id: prisma.uuid(),
      collegeId: colPulchowkId,
      isAvailable: true,
      boysAvailable: true,
      girlsAvailable: true,
      capacity: 380,
      monthlyFee: 4500,
      facilities: ['Subsidized Government Hostel', 'High-Speed Campus Wi-Fi', 'Mess & Canteen', 'Basketball & Football Ground'],
      description: 'On-campus IOE Pulchowk boys and girls hostels allocated on merit and regional quota.',
    },
    {
      id: prisma.uuid(),
      collegeId: colAmritId,
      isAvailable: true,
      boysAvailable: true,
      girlsAvailable: false,
      capacity: 90,
      monthlyFee: 5000,
      facilities: ['Lainchaur Campus Residence', 'Reading Hall', 'Mess Facility', '24/7 Guard'],
      description: 'TU constituent hostel facility for meritorious students from outside Kathmandu Valley.',
    },
    {
      id: prisma.uuid(),
      collegeId: colDeerwalkId,
      isAvailable: true,
      boysAvailable: true,
      girlsAvailable: true,
      capacity: 110,
      monthlyFee: 15500,
      facilities: ['Managed Sifal Student Apartments', 'Gigabit Wi-Fi', '4-Time Organic Meals', 'Laundry Service'],
      description: 'Verified residential student housing managed around Sifal/Gaushala.',
    },
    {
      id: prisma.uuid(),
      collegeId: colKistId,
      isAvailable: true,
      boysAvailable: true,
      girlsAvailable: true,
      capacity: 140,
      monthlyFee: 13000,
      facilities: ['Separate Boys & Girls Hostels', '24/7 Warden Supervision', 'Nutritious Meals', 'Power Backup'],
      description: 'Dedicated KIST partner hostels in Kamalpokhari and Dillibazar.',
    },
    {
      id: prisma.uuid(),
      collegeId: colPkId,
      isAvailable: true,
      boysAvailable: false,
      girlsAvailable: true,
      capacity: 200,
      monthlyFee: 5500,
      facilities: ['Exclusive Women On-Campus Hostel', '24/7 Female Warden & Security', 'Hygienic Mess', 'Study Room'],
      description: 'On-campus women hostel at Bagbazar for female students from all 7 provinces.',
    },
    {
      id: prisma.uuid(),
      collegeId: colApexId,
      isAvailable: true,
      boysAvailable: true,
      girlsAvailable: true,
      capacity: 100,
      monthlyFee: 14000,
      facilities: ['Verified Baneshwor Partner Hostels', 'Fiber Internet', 'Study Desks', 'Hygienic Dining'],
      description: 'Partner student hostels within 5-minute walk of Mid-Baneshwor campus.',
    },
    {
      id: prisma.uuid(),
      collegeId: colAfuRampurId,
      isAvailable: true,
      boysAvailable: true,
      girlsAvailable: true,
      capacity: 500,
      monthlyFee: 3500,
      facilities: ['On-Campus Rampur Dormitories', 'Research Farm Access', 'Sports Complex', 'Student Mess'],
      description: 'Full residential agricultural campus dormitories for BSc Ag and MSc students.',
    },
  );

  prisma.state.collegeFaqs.push(
    {
      id: prisma.uuid(),
      collegeId: colSxcId,
      question: 'What entrance exam is required for BIT and BSc CSIT admission?',
      answer: 'Applicants must pass the Tribhuvan University IOST Entrance Examination and attend the SXC personal interview.',
      sortOrder: 1,
    },
    {
      id: prisma.uuid(),
      collegeId: colSxcId,
      question: 'Are merit-based scholarships available?',
      answer: 'Yes, TU entrance toppers and semester toppers receive up to 100% tuition fee waiver.',
      sortOrder: 2,
    },
    {
      id: prisma.uuid(),
      collegeId: colPulchowkId,
      question: 'How are Regular vs Full-Fee seats allocated at IOE Pulchowk Campus?',
      answer: 'Both Regular (heavily subsidized ~NPR 55,000 total) and Full-Fee (~NPR 3,96,000 total) seats are allocated strictly by merit rank in the IOE CBT Entrance Exam.',
      sortOrder: 1,
    },
  );

  // Seed 4 curated Campus Gallery Images for every one of the 14 colleges (56 total rows)
  const campusGallerySeed: Array<{
    collegeId: string;
    photos: Array<{ url: string; caption: string }>;
  }> = [
    {
      collegeId: colSxcId,
      photos: [
        { url: 'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=1200&q=85', caption: "St. Xavier's Main Academic Quadrangle, Maitighar" },
        { url: 'https://images.unsplash.com/photo-1581092921461-eab62e97a780?auto=format&fit=crop&w=1200&q=85', caption: 'Robotics, AI & Systems Computing Laboratory' },
        { url: 'https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=1200&q=85', caption: 'Central Digital Reference Library & Study Hall' },
        { url: 'https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=1200&q=85', caption: 'Watrin Auditorium & Annual Symposium Hall' },
      ],
    },
    {
      collegeId: colAscolId,
      photos: [
        { url: 'https://images.unsplash.com/photo-1498243691581-b145c3f54a5a?auto=format&fit=crop&w=1200&q=85', caption: 'Historic Patan Dhoka Constituent Campus Grounds' },
        { url: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=1200&q=85', caption: 'BIT & MSc CSIT Central Computing Block' },
        { url: 'https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1200&q=85', caption: 'Science & Management Periodical Library' },
        { url: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=1200&q=85', caption: 'Student Research & Seminar Courtyard' },
      ],
    },
    {
      collegeId: colAceId,
      photos: [
        { url: 'https://images.unsplash.com/photo-1519452635265-7b1fbfd1e4e0?auto=format&fit=crop&w=1200&q=85', caption: 'Ace Institute New Baneshwor Management Wing' },
        { url: 'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=1200&q=85', caption: 'Entrepreneurship Incubation & Case Study Hall' },
        { url: 'https://images.unsplash.com/photo-1577962917302-cd874c4e31d2?auto=format&fit=crop&w=1200&q=85', caption: 'Executive Seminar & Financial Simulation Lab' },
        { url: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=85', caption: 'Collaborative Student Lounge & Terrace' },
      ],
    },
    {
      collegeId: colKusomId,
      photos: [
        { url: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1200&q=85', caption: 'KUSOE Dhulikhel Hilltop Engineering Campus' },
        { url: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=1200&q=85', caption: 'Supercomputing & AI Research Center' },
        { url: 'https://images.unsplash.com/photo-1568667256549-094345857637?auto=format&fit=crop&w=1200&q=85', caption: 'Kathmandu University Central Reference Library' },
        { url: 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=1200&q=85', caption: 'On-Campus Student Residence & Courtyard' },
      ],
    },
    {
      collegeId: colKantipurId,
      photos: [
        { url: 'https://images.unsplash.com/photo-1564981797816-1043664bf78d?auto=format&fit=crop&w=1200&q=85', caption: 'Kantipur City College Putalisadak Campus' },
        { url: 'https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=1200&q=85', caption: 'Software Development & Java Engineering Studio' },
        { url: 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?auto=format&fit=crop&w=1200&q=85', caption: 'IT & Engineering Resource Library' },
        { url: 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=1200&q=85', caption: 'Annual Tech Exhibit & Auditorium' },
      ],
    },
    {
      collegeId: colPulchowkId,
      photos: [
        { url: 'https://images.unsplash.com/photo-1581092335397-9583fe92d232?auto=format&fit=crop&w=1200&q=85', caption: 'IOE Pulchowk Historic Ananda Niketan Campus' },
        { url: 'https://images.unsplash.com/photo-1581092580497-e0d23cbdf1dc?auto=format&fit=crop&w=1200&q=85', caption: 'Civil Structures & Earthquake Testing Lab' },
        { url: 'https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=1200&q=85', caption: 'IOE Central Engineering Archive & Library' },
        { url: 'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=1200&q=85', caption: 'Pulchowk Academic Courtyard & Lawn' },
      ],
    },
    {
      collegeId: colAmritId,
      photos: [
        { url: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=1200&q=85', caption: 'Amrit Science Campus (ASCOL) Lainchaur Block' },
        { url: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=1200&q=85', caption: 'Department of Computer Science & IT Lab' },
        { url: 'https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1200&q=85', caption: 'ASCOL Science Reference Library' },
        { url: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=1200&q=85', caption: 'Lainchaur Campus Courtyard & Lecture Wing' },
      ],
    },
    {
      collegeId: colDeerwalkId,
      photos: [
        { url: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1200&q=85', caption: 'Deerwalk Sifal Software R&D Courtyard' },
        { url: 'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=1200&q=85', caption: 'DWIT Software Engineering & Product Lab' },
        { url: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=85', caption: 'Digital Media & Reading Commons' },
        { url: 'https://images.unsplash.com/photo-1515187029135-18ee286d815b?auto=format&fit=crop&w=1200&q=85', caption: 'Sagarmatha Hall & Student Tech Meetups' },
      ],
    },
    {
      collegeId: colKistId,
      photos: [
        { url: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=1200&q=85', caption: 'KIST College Kamalpokhari Academic Complex' },
        { url: 'https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=1200&q=85', caption: 'BIM & Business Information Systems Lab' },
        { url: 'https://images.unsplash.com/photo-1568667256549-094345857637?auto=format&fit=crop&w=1200&q=85', caption: 'Kamalpokhari Quiet Study & Research Library' },
        { url: 'https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=1200&q=85', caption: 'KIST Seminar & Career Fair Auditorium' },
      ],
    },
    {
      collegeId: colPrimeId,
      photos: [
        { url: 'https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=1200&q=85', caption: 'Prime College Khusibu Main Campus Building' },
        { url: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=1200&q=85', caption: 'BCA Full-Stack Computing & Design Lab' },
        { url: 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?auto=format&fit=crop&w=1200&q=85', caption: 'Prime Knowledge & Digital Library' },
        { url: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=1200&q=85', caption: 'Student Innovation & Cultural Plaza' },
      ],
    },
    {
      collegeId: colPkId,
      photos: [
        { url: 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=1200&q=85', caption: 'Padma Kanya Multiple Campus Bagbazar' },
        { url: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=1200&q=85', caption: 'PK Campus BCA & Computing Laboratory' },
        { url: 'https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1200&q=85', caption: 'Padma Kanya Heritage Campus Library' },
        { url: 'https://images.unsplash.com/photo-1498243691581-b145c3f54a5a?auto=format&fit=crop&w=1200&q=85', caption: 'Green Quadrangle & Bagbazar Hostel Courtyard' },
      ],
    },
    {
      collegeId: colNcitId,
      photos: [
        { url: 'https://images.unsplash.com/photo-1581092921461-eab62e97a780?auto=format&fit=crop&w=1200&q=85', caption: 'NCIT Balkumari Engineering & IT Campus' },
        { url: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=1200&q=85', caption: 'Embedded Hardware & Robotics Workshop' },
        { url: 'https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=1200&q=85', caption: 'NCIT Engineering Periodical Library' },
        { url: 'https://images.unsplash.com/photo-1564981797816-1043664bf78d?auto=format&fit=crop&w=1200&q=85', caption: 'Lalitpur Balkumari Academic Courtyard' },
      ],
    },
    {
      collegeId: colApexId,
      photos: [
        { url: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=1200&q=85', caption: 'Apex College Mid-Baneshwor Business Wing' },
        { url: 'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=1200&q=85', caption: 'Graduate Business Case & Finance Lab' },
        { url: 'https://images.unsplash.com/photo-1577962917302-cd874c4e31d2?auto=format&fit=crop&w=1200&q=85', caption: 'Executive MBA Leadership Colloquium Hall' },
        { url: 'https://images.unsplash.com/photo-1519452635265-7b1fbfd1e4e0?auto=format&fit=crop&w=1200&q=85', caption: 'Apex Student Lounge & Career Center' },
      ],
    },
    {
      collegeId: colAfuRampurId,
      photos: [
        { url: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=85', caption: 'AFU Rampur Chitwan Agricultural Research Farm' },
        { url: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=1200&q=85', caption: 'Plant Biotechnology & Soil Science Lab' },
        { url: 'https://images.unsplash.com/photo-1568667256549-094345857637?auto=format&fit=crop&w=1200&q=85', caption: 'Rampur Central Agronomy Library' },
        { url: 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=1200&q=85', caption: 'Rampur Residential Student Campus' },
      ],
    },
  ];

  campusGallerySeed.forEach((entry) => {
    entry.photos.forEach((photo, idx) => {
      prisma.state.images.push({
        id: prisma.uuid(),
        collegeId: entry.collegeId,
        url: photo.url,
        caption: photo.caption,
        sortOrder: idx + 1,
        createdAt: now,
      });
    });
  });

  // 8. Seed CollegePrograms (Strictly matching affiliated university!) + Fees + Scholarships + Eligibility + Career Prospects
  const cpSxcBitId = '40000000-0000-4000-8000-000000000001';
  const cpSxcBbsId = '40000000-0000-4000-8000-000000000002';
  const cpPmcBitId = '40000000-0000-4000-8000-000000000003';
  const cpPmcMscId = '40000000-0000-4000-8000-000000000004';
  const cpAceBbaId = '40000000-0000-4000-8000-000000000005';
  const cpKuBeId = '40000000-0000-4000-8000-000000000006';
  const cpKccBitId = '40000000-0000-4000-8000-000000000007';
  const cpSxcCsitId = '40000000-0000-4000-8000-000000000008';
  const cpAscolCsitId = '40000000-0000-4000-8000-000000000009';
  const cpDwitCsitId = '40000000-0000-4000-8000-000000000010';
  const cpPrimeBcaId = '40000000-0000-4000-8000-000000000011';
  const cpPkBcaId = '40000000-0000-4000-8000-000000000012';
  const cpKistBimId = '40000000-0000-4000-8000-000000000013';
  const cpPulchowkCivilId = '40000000-0000-4000-8000-000000000014';
  const cpNcitBeCompId = '40000000-0000-4000-8000-000000000015';
  const cpApexMbaId = '40000000-0000-4000-8000-000000000016';
  const cpAfuAgId = '40000000-0000-4000-8000-000000000017';

  const offeringsSeed = [
    {
      id: cpSxcBitId,
      collegeId: colSxcId,
      programId: progTuBitId,
      seats: 48,
      intakeMonths: ['September', 'October'],
      minGpa: 2.8,
      entranceExam: 'TU IOST BIT Entrance',
      eligibility: 'Minimum C grade in +2 / A-Levels with 100-marks Mathematics and TU IOST BIT Entrance pass.',
      careerProspects: 'Software Engineer, Full-Stack Developer, Cloud Architect, Cybersecurity Analyst, Systems Administrator.',
      admissionFee: 65000,
      tuitionPerTerm: 70000,
      totalEstimatedFee: 625000,
      scholarshipTitle: 'Jesuit Merit & Need Scholarship',
      scholarshipPct: 100,
    },
    {
      id: cpSxcBbsId,
      collegeId: colSxcId,
      programId: progTuBbsId,
      seats: 120,
      intakeMonths: ['August', 'September'],
      minGpa: 2.4,
      entranceExam: 'College CMAT / Interview',
      eligibility: 'Completed +2 in Management or Science with minimum D+ grade in all subjects (2.4 GPA recommended).',
      careerProspects: 'Chartered Accountancy Pathway, Tax Advisor, Commercial Bank Officer, Civil Service Officer.',
      admissionFee: 35000,
      tuitionPerTerm: 60000,
      totalEstimatedFee: 275000,
      scholarshipTitle: 'Academic Excellence Waiver',
      scholarshipPct: 50,
    },
    {
      id: cpPmcBitId,
      collegeId: colAscolId,
      programId: progTuBitId,
      seats: 72,
      intakeMonths: ['September'],
      minGpa: 2.4,
      entranceExam: 'TU IOST BIT Entrance',
      eligibility: 'Minimum C grade in +2 with 100 marks Mathematics & TU IOST BIT Entrance merit list.',
      careerProspects: 'Software Developer, Database Administrator, Government IT Officer, Network Engineer.',
      admissionFee: 25000,
      tuitionPerTerm: 38000,
      totalEstimatedFee: 330000,
      scholarshipTitle: 'TU Constituent Quota Scholarship',
      scholarshipPct: 100,
    },
    {
      id: cpPmcMscId,
      collegeId: colAscolId,
      programId: progTuMscId,
      seats: 36,
      intakeMonths: ['November'],
      minGpa: 3.0,
      entranceExam: 'TU IOST MSc CSIT Entrance',
      eligibility: 'BSc CSIT, BIT, or BE Computer with minimum 2.0 CGPA and TU IOST MSc CSIT Entrance qualification.',
      careerProspects: 'AI Research Scientist, University Faculty / Lecturer, Principal Software Architect.',
      admissionFee: 30000,
      tuitionPerTerm: 45000,
      totalEstimatedFee: 210000,
      scholarshipTitle: 'Graduate Research Fellowship',
      scholarshipPct: 75,
    },
    {
      id: cpAceBbaId,
      collegeId: colAceId,
      programId: progPouBbaId,
      seats: 120,
      intakeMonths: ['August', 'September'],
      minGpa: 2.6,
      entranceExam: 'Pokhara University UMATT + Interview',
      eligibility: 'Minimum 45% or CGPA 2.0 in +2 / A-Levels (2.6 GPA preferred at Ace) + UMATT Entrance.',
      careerProspects: 'Commercial Banker, Corporate Strategist, Financial Analyst, Marketing & Brand Manager.',
      admissionFee: 75000,
      tuitionPerTerm: 85000,
      totalEstimatedFee: 755000,
      scholarshipTitle: 'Pokhara University Topper Scholarship',
      scholarshipPct: 100,
    },
    {
      id: cpKuBeId,
      collegeId: colKusomId,
      programId: progKuBeId,
      seats: 60,
      intakeMonths: ['September'],
      minGpa: 3.0,
      entranceExam: 'KUCAT-CBT Entrance',
      eligibility: 'Minimum 50% or 2.4 CGPA in +2 Science (PCM) and qualifying score in KUCAT-CBT.',
      careerProspects: 'Registered Computer Engineer (NEC), AI Systems Engineer, Embedded Hardware Architect.',
      admissionFee: 80000,
      tuitionPerTerm: 95000,
      totalEstimatedFee: 840000,
      scholarshipTitle: 'KU Dean List Merit Scholarship',
      scholarshipPct: 100,
    },
    {
      id: cpKccBitId,
      collegeId: colKantipurId,
      programId: progPuBitId,
      seats: 48,
      intakeMonths: ['September', 'October'],
      minGpa: 2.2,
      entranceExam: 'Purbanchal University IT Entrance',
      eligibility: '+2 Science or equivalent with minimum 45% / 2.0 CGPA and Purbanchal University IT Entrance.',
      careerProspects: 'Enterprise Java Developer, Mobile App Engineer, Network & Linux Administrator.',
      admissionFee: 45000,
      tuitionPerTerm: 55000,
      totalEstimatedFee: 485000,
      scholarshipTitle: 'KCC IT Pioneer Scholarship',
      scholarshipPct: 50,
    },
    {
      id: cpSxcCsitId,
      collegeId: colSxcId,
      programId: progTuCsitId,
      seats: 48,
      intakeMonths: ['September', 'October'],
      minGpa: 3.0,
      entranceExam: 'TU IOST BSc CSIT Entrance',
      eligibility: 'Passed +2 Science (Physical or Bio with Math) with minimum C+ grade in each subject + top rank in TU IOST BSc CSIT Entrance.',
      careerProspects: 'Software Engineer, Data Scientist, AI/ML Engineer, Cybersecurity Specialist, Cloud Architect.',
      admissionFee: 70000,
      tuitionPerTerm: 78000,
      totalEstimatedFee: 694000,
      scholarshipTitle: 'TU IOST Merit & Jesuit Scholarship',
      scholarshipPct: 100,
    },
    {
      id: cpAscolCsitId,
      collegeId: colAmritId,
      programId: progTuCsitId,
      seats: 72,
      intakeMonths: ['September', 'October'],
      minGpa: 2.6,
      entranceExam: 'TU IOST BSc CSIT Entrance',
      eligibility: '+2 Science with Physics & Mathematics (minimum C+ grade in each subject) + high merit rank in TU IOST CSIT Entrance.',
      careerProspects: 'Systems Programmer, Software Engineer, Government IT Officer, Data Engineer, Academic Researcher.',
      admissionFee: 20000,
      tuitionPerTerm: 35000,
      totalEstimatedFee: 300000,
      scholarshipTitle: 'IOST Constituent Merit & Inclusive Scholarship',
      scholarshipPct: 100,
    },
    {
      id: cpDwitCsitId,
      collegeId: colDeerwalkId,
      programId: progTuCsitId,
      seats: 48,
      intakeMonths: ['September', 'October'],
      minGpa: 2.8,
      entranceExam: 'TU IOST BSc CSIT Entrance + DWIT Aptitude Test',
      eligibility: '+2 Science with minimum C+ in all subjects + TU IOST BSc CSIT Entrance + Deerwalk Aptitude & Interview.',
      careerProspects: 'US Healthcare Data Engineer, Full-Stack Software Engineer, DevOps & Cloud Specialist, Product Manager.',
      admissionFee: 95000,
      tuitionPerTerm: 125000,
      totalEstimatedFee: 1095000,
      scholarshipTitle: 'Deerwalk Fellowship & IOST Quota Scholarship',
      scholarshipPct: 100,
    },
    {
      id: cpPrimeBcaId,
      collegeId: colPrimeId,
      programId: progTuBcaId,
      seats: 35,
      intakeMonths: ['September', 'October'],
      minGpa: 2.2,
      entranceExam: 'TU FoHSS BCA Entrance',
      eligibility: 'Passed +2 in any stream with minimum D+ grade in all subjects and 2.0 CGPA + TU FoHSS BCA Entrance.',
      careerProspects: 'Full-Stack Web Developer, Android/iOS Developer, QA Engineer, UI/UX Designer, Database Administrator.',
      admissionFee: 55000,
      tuitionPerTerm: 65000,
      totalEstimatedFee: 575000,
      scholarshipTitle: 'Prime Tech Achiever Scholarship',
      scholarshipPct: 75,
    },
    {
      id: cpPkBcaId,
      collegeId: colPkId,
      programId: progTuBcaId,
      seats: 35,
      intakeMonths: ['September', 'October'],
      minGpa: 2.0,
      entranceExam: 'TU FoHSS BCA Entrance',
      eligibility: 'Female applicants with minimum 2.0 CGPA (D+ in all subjects) in +2 any stream + TU FoHSS BCA Entrance.',
      careerProspects: 'Software Developer, Web Application Engineer, IT Officer in Banking & Civil Service.',
      admissionFee: 18000,
      tuitionPerTerm: 32000,
      totalEstimatedFee: 274000,
      scholarshipTitle: 'Women in Tech Constituent Scholarship',
      scholarshipPct: 100,
    },
    {
      id: cpKistBimId,
      collegeId: colKistId,
      programId: progTuBimId,
      seats: 66,
      intakeMonths: ['August', 'September'],
      minGpa: 2.2,
      entranceExam: 'TU FoM CMAT Entrance',
      eligibility: 'Minimum C grade in all subjects of Grade 11 & 12 (1.8+ CGPA) in any stream + TU CMAT Entrance & Interview.',
      careerProspects: 'Business Analyst, ERP & FinTech Consultant, IT Project Manager, Software Developer, Bank IT Officer.',
      admissionFee: 60000,
      tuitionPerTerm: 72000,
      totalEstimatedFee: 636000,
      scholarshipTitle: 'KIST CMAT Topper & Board Merit Scholarship',
      scholarshipPct: 100,
    },
    {
      id: cpPulchowkCivilId,
      collegeId: colPulchowkId,
      programId: progTuBeCivilId,
      seats: 192,
      intakeMonths: ['October', 'November'],
      minGpa: 3.2,
      entranceExam: 'IOE Pulchowk CBT Entrance Exam',
      eligibility: '+2 Science with Physics, Chemistry, and 200-marks Mathematics (minimum C grade in each) + top IOE Entrance Rank.',
      careerProspects: 'Hydropower & Tunnel Engineer, Structural Engineer, Government Class-III Engineer (Lok Sewa), Infrastructure Consultant.',
      admissionFee: 15000,
      tuitionPerTerm: 47000,
      totalEstimatedFee: 396000,
      scholarshipTitle: 'IOE Regular Merit Scholarship (108 Regular Seats)',
      scholarshipPct: 100,
    },
    {
      id: cpNcitBeCompId,
      collegeId: colNcitId,
      programId: progPouBeCompId,
      seats: 96,
      intakeMonths: ['September', 'October'],
      minGpa: 2.4,
      entranceExam: 'Pokhara University Engineering Entrance',
      eligibility: '+2 Science with minimum C grade (45% aggregate) in Physics, Chemistry & Mathematics + PoU Entrance.',
      careerProspects: 'NEC Registered Computer Engineer, Software Architect, Network & Cybersecurity Engineer, Embedded Systems Developer.',
      admissionFee: 85000,
      tuitionPerTerm: 98000,
      totalEstimatedFee: 869000,
      scholarshipTitle: 'Pokhara University 20% Quota & NCIT Merit Scholarship',
      scholarshipPct: 100,
    },
    {
      id: cpApexMbaId,
      collegeId: colApexId,
      programId: progPouMbaId,
      seats: 60,
      intakeMonths: ['February', 'August'],
      minGpa: 2.5,
      entranceExam: 'PoU Management Admission Test + GD & Interview',
      eligibility: 'Bachelor degree in any discipline with minimum 45% or 2.0 CGPA + PoU MBA Entrance, Group Discussion & Personal Interview.',
      careerProspects: 'Commercial Bank Manager, Corporate Finance Director, Brand Strategist, Management Consultant, Entrepreneur.',
      admissionFee: 65000,
      tuitionPerTerm: 135000,
      totalEstimatedFee: 605000,
      scholarshipTitle: 'Apex Graduate Leadership Scholarship',
      scholarshipPct: 100,
    },
    {
      id: cpAfuAgId,
      collegeId: colAfuRampurId,
      programId: progAfuBscAgId,
      seats: 165,
      intakeMonths: ['November', 'December'],
      minGpa: 2.8,
      entranceExam: 'AFU Rampur BSc Ag Entrance Exam',
      eligibility: '+2 Science with Biology, Chemistry, Physics & English (minimum 50% aggregate or C+ grade) + AFU Entrance Merit.',
      careerProspects: 'Agriculture Extension Officer (Lok Sewa), Agronomist, Plant Breeder, Agribusiness Manager, International Development Specialist.',
      admissionFee: 18000,
      tuitionPerTerm: 22000,
      totalEstimatedFee: 194000,
      scholarshipTitle: 'AFU Provincial & Merit Full Scholarship',
      scholarshipPct: 100,
    },
  ];

  for (const item of offeringsSeed) {
    prisma.enforceCollegeProgramAffiliationTrigger(item.collegeId, item.programId);

    prisma.state.collegePrograms.push({
      id: item.id,
      collegeId: item.collegeId,
      programId: item.programId,
      seats: item.seats,
      intakeMonths: item.intakeMonths,
      eligibility: item.eligibility,
      minGpa: item.minGpa,
      entranceExam: item.entranceExam,
      requiredDocuments: [
        'Citizenship / National ID',
        'SEE & +2 Transcripts / Marksheets',
        'Character & Migration Certificate',
        'Entrance Score Card & Passport Size Photograph',
      ],
      admissionRequirements: `Pass ${item.entranceExam} + Personal Interview`,
      careerProspects: item.careerProspects,
      durationNotes: 'Full-time regular academic program',
      applicationDeadline: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
      status: CollegeProgramStatus.ACTIVE,
      createdAt: now,
      updatedAt: now,
    });

    prisma.state.feeStructures.push({
      id: prisma.uuid(),
      collegeProgramId: item.id,
      admissionFee: item.admissionFee,
      tuitionPerTerm: item.tuitionPerTerm,
      totalEstimatedFee: item.totalEstimatedFee,
      otherFees: 10000,
      currency: 'NPR',
      notes: 'Installment plans available per semester/year.',
    });

    prisma.state.scholarships.push({
      id: prisma.uuid(),
      collegeProgramId: item.id,
      title: item.scholarshipTitle,
      type: 'Merit & Entrance Quota',
      criteria: 'Based on university entrance score rank, +2 GPA, and inclusive provincial quota.',
      percentage: item.scholarshipPct,
      seatsCount: null,
      minGpa: null,
      meritTier: null,
      deadline: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000),
    });
  }

  // 9. Seed Tier 1 & Community Engagement Data (Profiles, Exams, Reviews, Q&A)
  prisma.state.studentProfiles.push({
    id: prisma.uuid(),
    userId: studentUser.id,
    phone: '+977-9841234567',
    dateOfBirth: '2005-04-15',
    gender: 'Male',
    address: 'Baneshwor, Kathmandu, Bagmati Province',
    seeGpa: 3.85,
    plusTwoGpa: 3.65,
    plusTwoStream: 'Science',
    plusTwoBoard: 'NEB Nepal',
    previousInstitution: 'Trinity International College, Dillibazar',
    passingYear: 2025,
    entranceExamName: 'TU IOST BSc CSIT Entrance',
    entranceScore: '84',
    citizenshipNo: '27-01-79-04512',
    createdAt: now,
    updatedAt: now,
  });

  const daysFromNow = (d: number) => new Date(now.getTime() + d * 24 * 60 * 60 * 1000);

  prisma.state.entranceExams.push(
    {
      id: prisma.uuid(),
      slug: 'ioe-entrance-tu',
      name: 'IOE Central Entrance Examination (BE / BArch)',
      shortCode: 'IOE Entrance',
      universityId: tuId,
      conductingBody: 'Institute of Engineering (IOE), Tribhuvan University',
      applicableStreams: ['Science', 'Diploma'],
      minGpa: 2.4,
      examDate: daysFromNow(48),
      formOpenDate: daysFromNow(-10),
      formDeadline: daysFromNow(28),
      examFeeNpr: 2000,
      syllabusSummary:
        'Computer-based 2-hour test (140 marks): Mathematics (50), Physics (40), Chemistry (30), English & Engineering Aptitude (20). Zero negative marking for attempts over pass threshold.',
      cutoffNotes: 'Pulchowk Regular: top ~450 rank; Constituent Campuses: rank ~2,500; Affiliated Engineering Colleges: rank up to 10,000.',
      officialUrl: 'https://entrance.ioe.edu.np',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: prisma.uuid(),
      slug: 'tu-bsc-csit-entrance',
      name: 'TU IOST BSc CSIT / BIT Central Entrance Exam',
      shortCode: 'IOST CSIT / BIT',
      universityId: tuId,
      conductingBody: 'Institute of Science & Technology (IOST), Tribhuvan University',
      applicableStreams: ['Science', 'Management'],
      minGpa: 2.2,
      examDate: daysFromNow(38),
      formOpenDate: daysFromNow(-7),
      formDeadline: daysFromNow(22),
      examFeeNpr: 1650,
      syllabusSummary:
        '100 MCQ questions (2 hours, pass mark 35): English (25), Mathematics (25), Physics (25), Chemistry/Computer Fundamentals (25).',
      cutoffNotes: 'St. Xavier’s / ASCOL / Patan merit lists typically require 65+ score in open category.',
      officialUrl: 'https://iost.tu.edu.np',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: prisma.uuid(),
      slug: 'tu-fom-cmat',
      name: 'Central Management Admission Test (CMAT)',
      shortCode: 'CMAT',
      universityId: tuId,
      conductingBody: 'Faculty of Management (FoM), Tribhuvan University',
      applicableStreams: ['Science', 'Management', 'Humanities', 'Education'],
      minGpa: 1.8,
      examDate: daysFromNow(30),
      formOpenDate: daysFromNow(-12),
      formDeadline: daysFromNow(16),
      examFeeNpr: 1200,
      syllabusSummary:
        '100 MCQs (90 minutes): Verbal Ability (25), Quantitative Ability (25), Logical Reasoning (25), General Awareness (25). Mandatory pass >= 40 marks + college interview.',
      cutoffNotes: 'Required across TU BBA, BIM, BBM, BHM, and BTTM constituent & affiliated colleges.',
      officialUrl: 'https://fomecd.edu.np',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: prisma.uuid(),
      slug: 'kucat-cbt-ku',
      name: 'Kathmandu University Common Admission Test (KUCAT-CBT)',
      shortCode: 'KUCAT-CBT',
      universityId: kuId,
      conductingBody: 'Kathmandu University School of Engineering & Science',
      applicableStreams: ['Science'],
      minGpa: 2.4,
      examDate: daysFromNow(44),
      formOpenDate: daysFromNow(-5),
      formDeadline: daysFromNow(25),
      examFeeNpr: 1500,
      syllabusSummary:
        'Computer-based test held at Dhulikhel Campus covering +2 Physics, Chemistry, and Mathematics with instant score reporting.',
      cutoffNotes: 'BE Computer Engineering & AI cutoffs in Dhulikhel typically range above 780/1200.',
      officialUrl: 'https://apply.ku.edu.np',
      createdAt: now,
      updatedAt: now,
    },
  );

  prisma.state.collegeReviews.push(
    {
      id: prisma.uuid(),
      collegeId: colSxcId,
      userId: studentUser.id,
      authorName: 'Prakriti Adhikari (BSc CSIT Batch 2024)',
      programAttended: 'BSc CSIT',
      graduationYear: 2024,
      academicsRating: 5,
      infrastructureRating: 4,
      placementsRating: 5,
      valueRating: 5,
      campusLifeRating: 5,
      overallRating: 4.8,
      title: 'Strong academic discipline and supportive faculty',
      comment:
        'The Maitighar campus has consistent lab schedules, active tech clubs, and strong alumni referrals across Kathmandu software companies.',
      isVerified: true,
      isHidden: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: prisma.uuid(),
      collegeId: colSxcId,
      userId: studentUser.id,
      authorName: 'Rohan Maharjan (BIM Cohort)',
      programAttended: 'BIM',
      graduationYear: 2025,
      academicsRating: 5,
      infrastructureRating: 4,
      placementsRating: 4,
      valueRating: 5,
      campusLifeRating: 4,
      overallRating: 4.4,
      title: 'Transparent fee structure with zero surprise charges',
      comment:
        'Fees remain very reasonable compared to private colleges in Kathmandu, and library resources plus Watrin Hall events keep campus lively.',
      isVerified: true,
      isHidden: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: prisma.uuid(),
      collegeId: colPulchowkId,
      userId: studentUser.id,
      authorName: 'Suman Thapa (BE Civil Alumni)',
      programAttended: 'BE Civil',
      graduationYear: 2024,
      academicsRating: 5,
      infrastructureRating: 4,
      placementsRating: 5,
      valueRating: 5,
      campusLifeRating: 5,
      overallRating: 4.8,
      title: 'Unmatched peer network and hydropower lab exposure',
      comment:
        'Peer learning through LOCUS and CESS-Nepal makes Pulchowk unmatched in Nepal, especially at regular constituent fees.',
      isVerified: true,
      isHidden: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: prisma.uuid(),
      collegeId: colKusomId,
      userId: studentUser.id,
      authorName: 'Anisha Gurung (BE Computer)',
      programAttended: 'BE Computer Engineering',
      graduationYear: 2024,
      academicsRating: 5,
      infrastructureRating: 5,
      placementsRating: 5,
      valueRating: 4,
      campusLifeRating: 5,
      overallRating: 4.8,
      title: 'Peaceful residential campus and research culture in Dhulikhel',
      comment:
        'Timely exams, modern computing labs, and on-campus hostels allow you to focus deeply on engineering projects without valley traffic.',
      isVerified: true,
      isHidden: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: prisma.uuid(),
      collegeId: colDeerwalkId,
      userId: studentUser.id,
      authorName: 'Kushal Shrestha (BSc CSIT)',
      programAttended: 'BSc CSIT',
      graduationYear: 2025,
      academicsRating: 4,
      infrastructureRating: 5,
      placementsRating: 5,
      valueRating: 4,
      campusLifeRating: 5,
      overallRating: 4.6,
      title: 'Mandatory internship & weekly tech talks prepare you for industry',
      comment:
        'DWIT pairs TU theory with real Agile sprints, clean cafeterias, and direct placement pipelines at local & US partner software firms.',
      isVerified: true,
      isHidden: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: prisma.uuid(),
      collegeId: colAceId,
      userId: studentUser.id,
      authorName: 'Shreya Basnet (BBA)',
      programAttended: 'BBA',
      graduationYear: 2024,
      academicsRating: 5,
      infrastructureRating: 5,
      placementsRating: 5,
      valueRating: 4,
      campusLifeRating: 4,
      overallRating: 4.6,
      title: 'Case-based management training with corporate mentors',
      comment:
        'Regular banking & FMCG guest sessions plus Toastmasters-style presentations significantly improve confidence before final-year placements.',
      isVerified: true,
      isHidden: false,
      createdAt: now,
      updatedAt: now,
    },
  );

  prisma.state.collegeQuestions.push(
    {
      id: prisma.uuid(),
      collegeId: colSxcId,
      userId: studentUser.id,
      authorName: 'Aarav Sharma',
      question: 'Do students from Management (+2) with 100-marks Mathematics qualify for BIT at St. Xavier’s College?',
      answer:
        'Yes. Students from any +2 stream who have passed Mathematics or Computer Science (100 marks) with minimum C grade and clear the TU IOST BIT Entrance are eligible to apply.',
      answeredByName: 'St. Xavier College Admissions',
      answeredByRole: 'COLLEGE',
      answeredAt: daysFromNow(-1),
      createdAt: daysFromNow(-2),
      updatedAt: daysFromNow(-1),
    },
    {
      id: prisma.uuid(),
      collegeId: colSxcId,
      userId: studentUser.id,
      authorName: 'Bipina Karki',
      question: 'Are merit scholarships renewable across all 8 semesters for BSc CSIT?',
      answer:
        'Entrance merit scholarships cover first-year tuition, while semester-topper & need-based waivers are awarded every semester based on TU board GPA and attendance.',
      answeredByName: 'St. Xavier College Admissions',
      answeredByRole: 'COLLEGE',
      answeredAt: daysFromNow(-1),
      createdAt: daysFromNow(-3),
      updatedAt: daysFromNow(-1),
    },
    {
      id: prisma.uuid(),
      collegeId: colPulchowkId,
      userId: studentUser.id,
      authorName: 'Nabin Pokhrel',
      question: 'How are hostel seats allotted for students coming from outside Kathmandu Valley?',
      answer:
        'Constituent hostel rooms at Pulchowk give priority to regular-category and remote-district students based on IOE Entrance rank and distance from Lalitpur.',
      answeredByName: 'Rajesh Hamal (System Admin)',
      answeredByRole: 'ADMIN',
      answeredAt: daysFromNow(-2),
      createdAt: daysFromNow(-4),
      updatedAt: daysFromNow(-2),
    },
    {
      id: prisma.uuid(),
      collegeId: colKusomId,
      userId: studentUser.id,
      authorName: 'Samikshya Lama',
      question: 'Is there bus shuttle service from Kathmandu/Bhaktapur to Dhulikhel campus?',
      answer:
        'Yes, KU operates morning and evening shuttle buses along Kalanki-Koteshwor-Suryabinayak routes alongside on-campus residential hostels.',
      answeredByName: 'Rajesh Hamal (System Admin)',
      answeredByRole: 'ADMIN',
      answeredAt: daysFromNow(-1),
      createdAt: daysFromNow(-2),
      updatedAt: daysFromNow(-1),
    },
  );

  prisma.state.inquiryMessages.push({
    id: prisma.uuid(),
    collegeId: colSxcId,
    studentUserId: studentUser.id,
    senderUserId: studentUser.id,
    senderName: 'Aarav Sharma',
    senderRole: UserRole.USER,
    body: 'Namaste! I scored 3.65 GPA in +2 Science. Could you share the expected cutoff for BSc CSIT merit seats this intake?',
    createdAt: daysFromNow(-1),
  });

  await addDemoAccounts(prisma);
  prisma.persistToDisk();
}

if (require.main === module) {
  (async () => {
    const prisma = new PrismaService();
    try {
      await prisma.connect();
      await seedDatabase(prisma);
      await prisma.flush();
      await prisma.disconnect();
      console.log(
        `CollegeNepal database seeded successfully (mode=${prisma.storageMode}): ` +
          `${prisma.state.universities.length} universities, ` +
          `${prisma.state.colleges.length} colleges, ` +
          `${prisma.state.programs.length} programs, ` +
          `${prisma.state.terms.length} terms, ` +
          `${prisma.state.subjects.length} subjects, ` +
          `${prisma.state.collegePrograms.length} collegePrograms.`,
      );
    } catch (err) {
      await prisma.disconnect().catch(() => undefined);
      console.error('Seed failed:', err);
      process.exit(1);
    }
  })();
}
