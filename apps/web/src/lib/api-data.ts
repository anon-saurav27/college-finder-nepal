const publicApi = process.env.NEXT_PUBLIC_API_URL;
export const API_BASE_URL = typeof window === 'undefined'
  ? (process.env.BACKEND_INTERNAL_URL ? process.env.BACKEND_INTERNAL_URL.replace(/\/$/, '') + '/api/v1' :
     publicApi?.startsWith('http') ? publicApi : 'http://localhost:4000/api/v1')
  : publicApi || '/api/v1';

// Dashboards filter their loaded records locally. Follow the API page count
// so a user's older records remain reachable through those controls.
export async function readPagedRows(url: string, init?: RequestInit): Promise<any[]> {
  const endpoint = new URL(url, window.location.origin);
  const rows: any[] = [];
  for (let page = 1; ; page++) {
    endpoint.searchParams.set('page', String(page));
    const response = await fetch(endpoint, init);
    if (!response.ok) throw new Error('Could not load the requested records.');
    const result = await response.json();
    if (!Array.isArray(result.data)) throw new Error('Could not read the requested records.');
    rows.push(...result.data);
    if (!result.data.length || page >= (result.meta?.totalPages || 1)) return rows;
  }
}

export interface SyllabusSubject {
  id: string;
  code: string;
  name: string;
  creditHours: number;
  isElective: boolean;
  electiveGroup?: string | null;
  theoryMarks?: number | null;
  practicalMarks?: number | null;
  orderIndex: number;
}

export interface SyllabusTerm {
  id: string;
  type: 'YEAR' | 'SEMESTER';
  termNumber: number;
  title: string;
  termCreditHours: number;
  subjects: SyllabusSubject[];
}

export interface ProgramItem {
  id: string;
  universityId: string;
  universityName: string;
  universitySlug: string;
  name: string;
  code: string;
  slug: string;
  levelName: string;
  structureType: 'YEARLY' | 'SEMESTER';
  durationUnits: number;
  durationYears: number;
  totalCreditHours: number;
  description: string;
  careerProspects: string;
  baseEligibility: string;
  accreditationBody?: string | null;
  eligibleStreams?: string[];
  syllabus: SyllabusTerm[];
}

export interface OfferingItem {
  id: string;
  collegeId: string;
  programId: string;
  seats: number;
  intakeMonths: string[];
  eligibility: string;
  minGpa: number;
  entranceExam: string;
  requiredDocuments: string[];
  admissionRequirements: string;
  careerProspects: string;
  feeStructure: {
    admissionFee: number;
    tuitionPerTerm: number;
    totalEstimatedFee: number;
    otherFees: number;
    currency: string;
    notes?: string;
  };
  scholarships: {
    id: string;
    title: string;
    type: string;
    criteria: string;
    percentage: number;
    seatsCount?: number | null;
    minGpa?: number | null;
    meritTier?: string | null;
  }[];
  college: {
    id: string;
    name: string;
    slug: string;
    logoUrl: string;
    bannerUrl: string;
    galleryImages: {
      id: string;
      url: string;
      caption: string;
    }[];
    address: string;
    cityName: string;
    districtName: string;
    provinceName: string;
    contactEmail: string;
    contactPhone: string;
    website: string;
    establishedYear: number;
    latitude?: number;
    longitude?: number;
    facilities?: string[];
    accreditations?: string[];
    reviewSummary?: {
      count: number;
      averageOverall: number;
    };
    hostel?: {
      isAvailable: boolean;
      boysAvailable: boolean;
      girlsAvailable: boolean;
      capacity: number;
      monthlyFee: number;
      facilities: string[];
    } | null;
  };
  university: {
    id: string;
    name: string;
    slug: string;
    logoUrl?: string;
    bannerUrl?: string;
  };
  program: ProgramItem;
}

export const FALLBACK_PROGRAMS: ProgramItem[] = [
  {
    id: '20000000-0000-4000-8000-000000000001',
    universityId: '10000000-0000-4000-8000-000000000001',
    universityName: 'Tribhuvan University',
    universitySlug: 'tribhuvan-university',
    name: 'Bachelor in Information Technology (BIT)',
    code: 'BIT',
    slug: 'tu-bit',
    levelName: 'Bachelor',
    structureType: 'SEMESTER',
    durationUnits: 8,
    durationYears: 4,
    totalCreditHours: 120,
    description:
      'Tribhuvan University 4-Year (8 Semesters) Bachelor in Information Technology focusing on Software Engineering, Networking, Database Administration, AI, and Cloud Computing.',
    careerProspects:
      'Software Engineer, Full-Stack Developer, Cloud Architect, Cybersecurity Analyst, Network Administrator',
    baseEligibility:
      'Minimum C grade or 45% in +2 / Intermediate in any stream with Mathematics of 100 marks + TU IOST BIT Entrance.',
    syllabus: [
      {
        id: 'term-bit-1',
        type: 'SEMESTER',
        termNumber: 1,
        title: 'Semester 1',
        termCreditHours: 15,
        subjects: [
          { id: 's1', code: 'BIT101', name: 'Introduction to Information Technology', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 1 },
          { id: 's2', code: 'BIT102', name: 'C Programming', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 2 },
          { id: 's3', code: 'BIT103', name: 'Digital Logic', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 3 },
          { id: 's4', code: 'MTH104', name: 'Basic Mathematics', creditHours: 3, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 4 },
          { id: 's5', code: 'SOC105', name: 'Sociology for IT', creditHours: 3, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 5 },
        ],
      },
      {
        id: 'term-bit-2',
        type: 'SEMESTER',
        termNumber: 2,
        title: 'Semester 2',
        termCreditHours: 15,
        subjects: [
          { id: 's6', code: 'BIT151', name: 'Microprocessor and Computer Architecture', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 1 },
          { id: 's7', code: 'BIT152', name: 'Discrete Structure', creditHours: 3, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 2 },
          { id: 's8', code: 'BIT153', name: 'Object Oriented Programming in Java', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 3 },
          { id: 's9', code: 'STA154', name: 'Basic Statistics', creditHours: 3, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 4 },
          { id: 's10', code: 'ECO155', name: 'Economics', creditHours: 3, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 5 },
        ],
      },
      {
        id: 'term-bit-3',
        type: 'SEMESTER',
        termNumber: 3,
        title: 'Semester 3',
        termCreditHours: 15,
        subjects: [
          { id: 's10a', code: 'BIT201', name: 'Data Structures and Algorithms', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 1 },
          { id: 's10b', code: 'BIT202', name: 'Database Management System', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 2 },
          { id: 's10c', code: 'BIT203', name: 'Numerical Methods', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 3 },
          { id: 's10d', code: 'BIT204', name: 'Operating Systems', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 4 },
          { id: 's10e', code: 'MGT205', name: 'Principles of Management', creditHours: 3, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 5 },
        ],
      },
      {
        id: 'term-bit-8',
        type: 'SEMESTER',
        termNumber: 8,
        title: 'Semester 8',
        termCreditHours: 15,
        subjects: [
          { id: 's11', code: 'BIT451', name: 'Network System Administration', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 1 },
          { id: 's12', code: 'BIT452', name: 'E-Governance', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 2 },
          { id: 's13', code: 'BIT453', name: 'Internship Capstone', creditHours: 6, isElective: false, theoryMarks: 0, practicalMarks: 100, orderIndex: 3 },
          { id: 's14', code: 'BIT454', name: 'Cloud Computing & Data Warehousing', creditHours: 3, isElective: true, electiveGroup: 'Elective III: Choose 1', theoryMarks: 60, practicalMarks: 40, orderIndex: 4 },
        ],
      },
    ],
  },
  {
    id: '20000000-0000-4000-8000-000000000002',
    universityId: '10000000-0000-4000-8000-000000000004',
    universityName: 'Purbanchal University',
    universitySlug: 'purbanchal-university',
    name: 'Bachelor in Information Technology (BIT)',
    code: 'BIT-PU',
    slug: 'pu-bit',
    levelName: 'Bachelor',
    structureType: 'SEMESTER',
    durationUnits: 8,
    durationYears: 4,
    totalCreditHours: 128,
    description:
      'Purbanchal University 8-Semester BIT curriculum emphasizing Enterprise Java, Mobile App Development, Linux Administration, and Capstone Project work.',
    careerProspects: 'Enterprise Application Developer, Mobile Engineer, DevOps Specialist, IT Project Manager',
    baseEligibility: '10+2 Science or equivalent with minimum 45% aggregate or 2.0 CGPA + Purbanchal University Entrance.',
    syllabus: [
      {
        id: 'term-pubit-1',
        type: 'SEMESTER',
        termNumber: 1,
        title: 'Semester 1',
        termCreditHours: 16,
        subjects: [
          { id: 'ps1', code: 'BIT111', name: 'Fundamentals of IT', creditHours: 4, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 1 },
          { id: 'ps2', code: 'BIT112', name: 'Structured Programming in C', creditHours: 4, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 2 },
          { id: 'ps3', code: 'BIT113', name: 'Engineering Mathematics I', creditHours: 4, isElective: false, theoryMarks: 100, practicalMarks: 0, orderIndex: 3 },
          { id: 'ps4', code: 'BIT114', name: 'Technical Communication English', creditHours: 4, isElective: false, theoryMarks: 100, practicalMarks: 0, orderIndex: 4 },
        ],
      },
    ],
  },
  {
    id: '20000000-0000-4000-8000-000000000003',
    universityId: '10000000-0000-4000-8000-000000000003',
    universityName: 'Pokhara University',
    universitySlug: 'pokhara-university',
    name: 'Bachelor of Business Administration (BBA)',
    code: 'BBA',
    slug: 'pou-bba',
    levelName: 'Bachelor',
    structureType: 'SEMESTER',
    durationUnits: 8,
    durationYears: 4,
    totalCreditHours: 120,
    description:
      'Pokhara University flagship 8-semester BBA program designed to prepare future business leaders, bankers, financial analysts, and entrepreneurs in Nepal.',
    careerProspects: 'Commercial Banker, Financial Analyst, Marketing Manager, Corporate Strategist, Entrepreneur',
    baseEligibility: 'Minimum 45% or CGPA 2.0 in +2 / A-Levels or equivalent + Pokhara University UMATT Entrance.',
    syllabus: [
      {
        id: 'term-bba-1',
        type: 'SEMESTER',
        termNumber: 1,
        title: 'Semester 1',
        termCreditHours: 15,
        subjects: [
          { id: 'bs1', code: 'ENG101', name: 'English I', creditHours: 3, isElective: false, theoryMarks: 100, orderIndex: 1 },
          { id: 'bs2', code: 'MGT111', name: 'Principles of Management', creditHours: 3, isElective: false, theoryMarks: 100, orderIndex: 2 },
          { id: 'bs3', code: 'ACC121', name: 'Financial Accounting I', creditHours: 3, isElective: false, theoryMarks: 100, orderIndex: 3 },
          { id: 'bs4', code: 'ECO131', name: 'Microeconomics', creditHours: 3, isElective: false, theoryMarks: 100, orderIndex: 4 },
          { id: 'bs5', code: 'MIS141', name: 'Computer and IT Applications', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 5 },
        ],
      },
      {
        id: 'term-bba-2',
        type: 'SEMESTER',
        termNumber: 2,
        title: 'Semester 2',
        termCreditHours: 15,
        subjects: [
          { id: 'bs6', code: 'ENG102', name: 'Business Communication', creditHours: 3, isElective: false, theoryMarks: 100, orderIndex: 1 },
          { id: 'bs7', code: 'MTH102', name: 'Business Mathematics I', creditHours: 3, isElective: false, theoryMarks: 100, orderIndex: 2 },
          { id: 'bs8', code: 'ACC122', name: 'Financial Accounting II', creditHours: 3, isElective: false, theoryMarks: 100, orderIndex: 3 },
          { id: 'bs9', code: 'ECO132', name: 'Macroeconomics', creditHours: 3, isElective: false, theoryMarks: 100, orderIndex: 4 },
          { id: 'bs10', code: 'PSY101', name: 'General Psychology', creditHours: 3, isElective: false, theoryMarks: 100, orderIndex: 5 },
        ],
      },
    ],
  },
  {
    id: '20000000-0000-4000-8000-000000000004',
    universityId: '10000000-0000-4000-8000-000000000001',
    universityName: 'Tribhuvan University',
    universitySlug: 'tribhuvan-university',
    name: 'Bachelor of Business Studies (BBS)',
    code: 'BBS',
    slug: 'tu-bbs',
    levelName: 'Bachelor',
    structureType: 'YEARLY',
    durationUnits: 4,
    durationYears: 4,
    totalCreditHours: 100,
    description:
      'Tribhuvan University 4-Year annual (YEARLY) system Bachelor of Business Studies covering Accounting, Finance, Taxation in Nepal, and Organizational Behavior.',
    careerProspects: 'Chartered Accountancy Pathway, Tax Consultant, Commercial Banking Officer, Civil Service Officer',
    baseEligibility: 'Completed 10+2 in Management or Science with minimum D+ grade in each subject (1.8 CGPA).',
    syllabus: [
      {
        id: 'term-bbs-1',
        type: 'YEAR',
        termNumber: 1,
        title: 'Year 1',
        termCreditHours: 25,
        subjects: [
          { id: 'bbs1', code: 'MGT-201', name: 'Business English', creditHours: 5, isElective: false, theoryMarks: 100, orderIndex: 1 },
          { id: 'bbs2', code: 'MGT-202', name: 'Business Statistics', creditHours: 5, isElective: false, theoryMarks: 100, orderIndex: 2 },
          { id: 'bbs3', code: 'MGT-203', name: 'Microeconomics for Business', creditHours: 5, isElective: false, theoryMarks: 100, orderIndex: 3 },
          { id: 'bbs4', code: 'MGT-211', name: 'Financial Accounting and Analysis', creditHours: 5, isElective: false, theoryMarks: 100, orderIndex: 4 },
          { id: 'bbs5', code: 'MGT-213', name: 'Principles of Management', creditHours: 5, isElective: false, theoryMarks: 100, orderIndex: 5 },
        ],
      },
      {
        id: 'term-bbs-4',
        type: 'YEAR',
        termNumber: 4,
        title: 'Year 4',
        termCreditHours: 25,
        subjects: [
          { id: 'bbs6', code: 'MGT-225', name: 'Entrepreneurship', creditHours: 5, isElective: false, theoryMarks: 100, orderIndex: 1 },
          { id: 'bbs7', code: 'MGT-221', name: 'Business Research Methods & Final Project', creditHours: 5, isElective: false, theoryMarks: 50, practicalMarks: 50, orderIndex: 2 },
          { id: 'bbs8', code: 'FIN-250', name: 'Commercial Bank Management in Nepal', creditHours: 15, isElective: true, electiveGroup: 'Concentration Area (Choose Finance / Marketing / Accounting)', theoryMarks: 100, orderIndex: 3 },
        ],
      },
    ],
  },
  {
    id: '20000000-0000-4000-8000-000000000005',
    universityId: '10000000-0000-4000-8000-000000000001',
    universityName: 'Tribhuvan University',
    universitySlug: 'tribhuvan-university',
    name: 'MSc in Computer Science and Information Technology (MSc CSIT)',
    code: 'MSC-CSIT',
    slug: 'tu-msc-csit',
    levelName: 'Master',
    structureType: 'SEMESTER',
    durationUnits: 4,
    durationYears: 2,
    totalCreditHours: 64,
    description:
      '2-Year (4 Semesters) Master program at Tribhuvan University IOST focusing on Advanced Algorithms, Machine Learning, Distributed Systems, and Thesis Research.',
    careerProspects: 'AI Research Scientist, University Lecturer, Principal Software Architect, CTO',
    baseEligibility: 'BSc CSIT, BE Computer, or BIT from a recognized university + TU IOST MSc Entrance.',
    syllabus: [
      {
        id: 'term-msc-1',
        type: 'SEMESTER',
        termNumber: 1,
        title: 'Semester 1',
        termCreditHours: 16,
        subjects: [
          { id: 'msc1', code: 'CSC501', name: 'Advanced Design and Analysis of Algorithms', creditHours: 4, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 1 },
          { id: 'msc2', code: 'CSC502', name: 'Advanced Computer Architecture', creditHours: 4, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 2 },
          { id: 'msc3', code: 'CSC503', name: 'Compiler Optimization & Principles', creditHours: 4, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 3 },
          { id: 'msc4', code: 'CSC504', name: 'Distributed Operating Systems', creditHours: 4, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 4 },
        ],
      },
    ],
  },
  {
    id: '20000000-0000-4000-8000-000000000006',
    universityId: '10000000-0000-4000-8000-000000000002',
    universityName: 'Kathmandu University',
    universitySlug: 'kathmandu-university',
    name: 'Bachelor of Engineering in Computer Engineering (BE CE)',
    code: 'BE-CE',
    slug: 'ku-be-ce',
    levelName: 'Bachelor',
    structureType: 'SEMESTER',
    durationUnits: 8,
    durationYears: 4,
    totalCreditHours: 142,
    description:
      'Kathmandu University 4-Year (8 Semesters) NEC-accredited Computer Engineering degree combining hardware systems, embedded computing, AI, and large-scale software systems.',
    careerProspects: 'Registered Computer Engineer (NEC), Embedded Systems Engineer, ML Engineer, Systems Architect',
    baseEligibility: 'Minimum 50% or 2.4 CGPA in +2 Science (PCM) + KUCAT-CBT Entrance.',
    syllabus: [
      {
        id: 'term-kube-1',
        type: 'SEMESTER',
        termNumber: 1,
        title: 'Semester 1',
        termCreditHours: 18,
        subjects: [
          { id: 'k1', code: 'COMP102', name: 'Computer Programming I (C)', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 1 },
          { id: 'k2', code: 'MATH101', name: 'Calculus and Linear Algebra', creditHours: 4, isElective: false, theoryMarks: 100, orderIndex: 2 },
          { id: 'k3', code: 'PHYS101', name: 'General Physics I', creditHours: 4, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 3 },
          { id: 'k4', code: 'EEEG101', name: 'Basic Electrical Engineering', creditHours: 4, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 4 },
          { id: 'k5', code: 'EDRG101', name: 'Engineering Drawing I', creditHours: 3, isElective: false, theoryMarks: 40, practicalMarks: 60, orderIndex: 5 },
        ],
      },
    ],
  },
  {
    id: '20000000-0000-4000-8000-000000000008',
    universityId: '10000000-0000-4000-8000-000000000001',
    universityName: 'Tribhuvan University',
    universitySlug: 'tribhuvan-university',
    name: 'BSc in Computer Science and Information Technology (BSc CSIT)',
    code: 'BSC-CSIT',
    slug: 'tu-bsc-csit',
    levelName: 'Bachelor',
    structureType: 'SEMESTER',
    durationUnits: 8,
    durationYears: 4,
    totalCreditHours: 126,
    description:
      'Tribhuvan University IOST flagship 4-Year (8 Semesters, 126 Credit Hours) computing degree combining theoretical computer science, algorithms, operating systems, AI, compiler design, and industry internship.',
    careerProspects:
      'Software Engineer, Data Scientist, Cybersecurity Specialist, Cloud & DevOps Engineer, Systems Architect, AI Researcher',
    baseEligibility:
      'Passed +2 Science (Physical or Biological group with 100 marks Mathematics) with minimum C+ grade in each subject + TU IOST BSc CSIT Entrance Exam.',
    syllabus: [
      {
        id: 'term-csit-1',
        type: 'SEMESTER',
        termNumber: 1,
        title: 'Semester 1',
        termCreditHours: 15,
        subjects: [
          { id: 'csit101', code: 'CSC109', name: 'Introduction to Information Technology', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 1 },
          { id: 'csit102', code: 'CSC110', name: 'C Programming', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 2 },
          { id: 'csit103', code: 'CSC111', name: 'Digital Logic', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 3 },
          { id: 'csit104', code: 'MTH112', name: 'Mathematics I (Calculus)', creditHours: 3, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 4 },
          { id: 'csit105', code: 'PHY113', name: 'Physics', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 5 },
        ],
      },
      {
        id: 'term-csit-2',
        type: 'SEMESTER',
        termNumber: 2,
        title: 'Semester 2',
        termCreditHours: 15,
        subjects: [
          { id: 'csit201', code: 'CSC160', name: 'Discrete Structure', creditHours: 3, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 1 },
          { id: 'csit202', code: 'CSC161', name: 'Object-Oriented Programming (C++)', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 2 },
          { id: 'csit203', code: 'CSC162', name: 'Microprocessor', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 3 },
          { id: 'csit204', code: 'MTH163', name: 'Mathematics II', creditHours: 3, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 4 },
          { id: 'csit205', code: 'STA164', name: 'Statistics I', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 5 },
        ],
      },
      {
        id: 'term-csit-3',
        type: 'SEMESTER',
        termNumber: 3,
        title: 'Semester 3',
        termCreditHours: 15,
        subjects: [
          { id: 'csit301', code: 'CSC206', name: 'Data Structures and Algorithms', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 1 },
          { id: 'csit302', code: 'CSC207', name: 'Numerical Methods', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 2 },
          { id: 'csit303', code: 'CSC208', name: 'Computer Architecture', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 3 },
          { id: 'csit304', code: 'CSC209', name: 'Computer Graphics', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 4 },
          { id: 'csit305', code: 'STA210', name: 'Statistics II', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 5 },
        ],
      },
      {
        id: 'term-csit-4',
        type: 'SEMESTER',
        termNumber: 4,
        title: 'Semester 4',
        termCreditHours: 15,
        subjects: [
          { id: 'csit401', code: 'CSC257', name: 'Theory of Computation', creditHours: 3, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 1 },
          { id: 'csit402', code: 'CSC258', name: 'Computer Networks', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 2 },
          { id: 'csit403', code: 'CSC259', name: 'Operating Systems', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 3 },
          { id: 'csit404', code: 'CSC260', name: 'Database Management System', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 4 },
          { id: 'csit405', code: 'CSC261', name: 'Artificial Intelligence', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 5 },
        ],
      },
      {
        id: 'term-csit-5',
        type: 'SEMESTER',
        termNumber: 5,
        title: 'Semester 5',
        termCreditHours: 18,
        subjects: [
          { id: 'csit501', code: 'CSC314', name: 'Design and Analysis of Algorithms', creditHours: 3, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 1 },
          { id: 'csit502', code: 'CSC315', name: 'System Analysis and Design', creditHours: 3, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 2 },
          { id: 'csit503', code: 'CSC316', name: 'Cryptography', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 3 },
          { id: 'csit504', code: 'CSC317', name: 'Simulation and Modeling', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 4 },
          { id: 'csit505', code: 'CSC318', name: 'Web Technology', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 5 },
          { id: 'csit506', code: 'CSC321', name: 'Image Processing', creditHours: 3, isElective: true, electiveGroup: 'Elective I: Choose 1', theoryMarks: 60, practicalMarks: 40, orderIndex: 6 },
        ],
      },
      {
        id: 'term-csit-6',
        type: 'SEMESTER',
        termNumber: 6,
        title: 'Semester 6',
        termCreditHours: 18,
        subjects: [
          { id: 'csit601', code: 'CSC364', name: 'Software Engineering', creditHours: 3, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 1 },
          { id: 'csit602', code: 'CSC365', name: 'Compiler Design and Construction', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 2 },
          { id: 'csit603', code: 'CSC366', name: 'E-Governance', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 3 },
          { id: 'csit604', code: 'CSC367', name: 'NET Centric Computing', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 4 },
          { id: 'csit605', code: 'CSC368', name: 'Technical Writing', creditHours: 3, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 5 },
          { id: 'csit606', code: 'CSC372', name: 'Neural Networks', creditHours: 3, isElective: true, electiveGroup: 'Elective II: Choose 1', theoryMarks: 60, practicalMarks: 40, orderIndex: 6 },
        ],
      },
      {
        id: 'term-csit-7',
        type: 'SEMESTER',
        termNumber: 7,
        title: 'Semester 7',
        termCreditHours: 15,
        subjects: [
          { id: 'csit701', code: 'CSC409', name: 'Advanced Java Programming', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 1 },
          { id: 'csit702', code: 'CSC410', name: 'Data Warehousing and Data Mining', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 2 },
          { id: 'csit703', code: 'MGT411', name: 'Principles of Management', creditHours: 3, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 3 },
          { id: 'csit704', code: 'CSC412', name: 'Project Work', creditHours: 3, isElective: false, theoryMarks: 0, practicalMarks: 100, orderIndex: 4 },
          { id: 'csit705', code: 'CSC415', name: 'Software Project Management', creditHours: 3, isElective: true, electiveGroup: 'Elective III: Choose 1', theoryMarks: 80, practicalMarks: 20, orderIndex: 5 },
        ],
      },
      {
        id: 'term-csit-8',
        type: 'SEMESTER',
        termNumber: 8,
        title: 'Semester 8',
        termCreditHours: 15,
        subjects: [
          { id: 'csit801', code: 'CSC461', name: 'Advanced Database', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 1 },
          { id: 'csit802', code: 'CSC462', name: 'Internship', creditHours: 6, isElective: false, theoryMarks: 0, practicalMarks: 100, orderIndex: 2 },
          { id: 'csit803', code: 'CSC465', name: 'Cloud Computing', creditHours: 3, isElective: true, electiveGroup: 'Elective IV: Choose 1', theoryMarks: 60, practicalMarks: 40, orderIndex: 3 },
          { id: 'csit804', code: 'CSC468', name: 'Distributed & Cloud Networking', creditHours: 3, isElective: true, electiveGroup: 'Elective V: Choose 1', theoryMarks: 60, practicalMarks: 40, orderIndex: 4 },
        ],
      },
    ],
  },
  {
    id: '20000000-0000-4000-8000-000000000009',
    universityId: '10000000-0000-4000-8000-000000000001',
    universityName: 'Tribhuvan University',
    universitySlug: 'tribhuvan-university',
    name: 'Bachelor of Computer Application (BCA)',
    code: 'BCA',
    slug: 'tu-bca',
    levelName: 'Bachelor',
    structureType: 'SEMESTER',
    durationUnits: 8,
    durationYears: 4,
    totalCreditHours: 126,
    description:
      'Tribhuvan University FoHSS 4-Year (8 Semesters, 126 Credit Hours) application-oriented software degree covering C, Java, Python, Web & Mobile Development, DotNet, MIS, three capstone projects, and mandatory internship.',
    careerProspects:
      'Full-Stack Web Developer, Mobile App Developer, QA Automation Engineer, Database Administrator, UI/UX & Product Engineer',
    baseEligibility:
      'Passed +2 / PCL in any stream (Science, Management, Humanities, Education) with minimum D+ grade in all subjects and 2.0 CGPA + TU FoHSS BCA Entrance.',
    syllabus: [
      {
        id: 'term-bca-1',
        type: 'SEMESTER',
        termNumber: 1,
        title: 'Semester 1',
        termCreditHours: 16,
        subjects: [
          { id: 'bca1', code: 'CACS101', name: 'Computer Fundamentals and Applications', creditHours: 4, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 1 },
          { id: 'bca2', code: 'CACO102', name: 'Society and Technology', creditHours: 3, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 2 },
          { id: 'bca3', code: 'CAEN103', name: 'English I', creditHours: 3, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 3 },
          { id: 'bca4', code: 'CAMT104', name: 'Mathematics I', creditHours: 3, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 4 },
          { id: 'bca5', code: 'CACS105', name: 'Digital Logic', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 5 },
        ],
      },
      {
        id: 'term-bca-4',
        type: 'SEMESTER',
        termNumber: 4,
        title: 'Semester 4',
        termCreditHours: 17,
        subjects: [
          { id: 'bca6', code: 'CACS251', name: 'Operating Systems', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 1 },
          { id: 'bca7', code: 'CACS252', name: 'Numerical Methods', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 2 },
          { id: 'bca8', code: 'CACS253', name: 'Software Engineering', creditHours: 3, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 3 },
          { id: 'bca9', code: 'CACS254', name: 'Scripting Language (JS & PHP)', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 4 },
          { id: 'bca10', code: 'CACS255', name: 'Database Management System', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 5 },
          { id: 'bca11', code: 'CAPJ256', name: 'Project I', creditHours: 2, isElective: false, theoryMarks: 0, practicalMarks: 100, orderIndex: 6 },
        ],
      },
      {
        id: 'term-bca-8',
        type: 'SEMESTER',
        termNumber: 8,
        title: 'Semester 8',
        termCreditHours: 15,
        subjects: [
          { id: 'bca12', code: 'CAOR451', name: 'Operations Research', creditHours: 3, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 1 },
          { id: 'bca13', code: 'CAPJ452', name: 'Project III (Major Capstone)', creditHours: 6, isElective: false, theoryMarks: 0, practicalMarks: 100, orderIndex: 2 },
          { id: 'bca14', code: 'CACS453', name: 'Database Administration', creditHours: 3, isElective: true, electiveGroup: 'Elective III: Choose 1', theoryMarks: 60, practicalMarks: 40, orderIndex: 3 },
          { id: 'bca15', code: 'CACS456', name: 'Artificial Intelligence & ML', creditHours: 3, isElective: true, electiveGroup: 'Elective IV: Choose 1', theoryMarks: 60, practicalMarks: 40, orderIndex: 4 },
        ],
      },
    ],
  },
  {
    id: '20000000-0000-4000-8000-000000000010',
    universityId: '10000000-0000-4000-8000-000000000001',
    universityName: 'Tribhuvan University',
    universitySlug: 'tribhuvan-university',
    name: 'Bachelor of Information Management (BIM)',
    code: 'BIM',
    slug: 'tu-bim',
    levelName: 'Bachelor',
    structureType: 'SEMESTER',
    durationUnits: 8,
    durationYears: 4,
    totalCreditHours: 126,
    description:
      'Tribhuvan University Faculty of Management 4-Year (8 Semesters, 126 Credit Hours) hybrid degree blending 60% Information Technology (Java, Python, DBMS, AI, Security) with 40% Management & Business Analytics.',
    careerProspects:
      'Business Analyst, ERP Consultant, Product Manager, Information Systems Manager, FinTech Software Engineer',
    baseEligibility:
      'Passed +2 or equivalent in any discipline with minimum C grade in all subjects (1.8 CGPA) + TU FoM CMAT Entrance Exam.',
    syllabus: [
      {
        id: 'term-bim-1',
        type: 'SEMESTER',
        termNumber: 1,
        title: 'Semester 1',
        termCreditHours: 15,
        subjects: [
          { id: 'bim1', code: 'IT231', name: 'Foundation of Information Technology', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 1 },
          { id: 'bim2', code: 'IT232', name: 'C Programming', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 2 },
          { id: 'bim3', code: 'ENG206', name: 'English I', creditHours: 3, isElective: false, theoryMarks: 100, orderIndex: 3 },
          { id: 'bim4', code: 'MGT231', name: 'Foundation of Business Management', creditHours: 3, isElective: false, theoryMarks: 100, orderIndex: 4 },
          { id: 'bim5', code: 'MTH201', name: 'Basic Mathematics', creditHours: 3, isElective: false, theoryMarks: 100, orderIndex: 5 },
        ],
      },
      {
        id: 'term-bim-2',
        type: 'SEMESTER',
        termNumber: 2,
        title: 'Semester 2',
        termCreditHours: 15,
        subjects: [
          { id: 'bim6', code: 'IT233', name: 'Digital Logic', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 1 },
          { id: 'bim7', code: 'IT234', name: 'Object Oriented Programming with Java', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 2 },
          { id: 'bim8', code: 'IT235', name: 'Discrete Structure', creditHours: 3, isElective: false, theoryMarks: 100, orderIndex: 3 },
          { id: 'bim9', code: 'ENG207', name: 'Business Communications', creditHours: 3, isElective: false, theoryMarks: 100, orderIndex: 4 },
          { id: 'bim10', code: 'MGT241', name: 'Organizational Behavior & HRM', creditHours: 3, isElective: false, theoryMarks: 100, orderIndex: 5 },
        ],
      },
    ],
  },
  {
    id: '20000000-0000-4000-8000-000000000011',
    universityId: '10000000-0000-4000-8000-000000000001',
    universityName: 'Tribhuvan University',
    universitySlug: 'tribhuvan-university',
    name: 'Bachelor of Engineering in Civil Engineering (BE Civil)',
    code: 'BE-CIVIL',
    slug: 'tu-be-civil',
    levelName: 'Bachelor',
    structureType: 'SEMESTER',
    durationUnits: 8,
    durationYears: 4,
    totalCreditHours: 140,
    description:
      'Tribhuvan University Institute of Engineering (IOE) 4-Year (8 Semesters, 140 Credit Hours) NEC-accredited Civil Engineering program covering Structural Design, Hydropower, Geotechnical, Highway Engineering, and Survey Camp.',
    careerProspects:
      'Hydropower Engineer, Structural Design Consultant, Government Engineer (Lok Sewa Class III), Project Manager, Highway & Tunnel Engineer',
    baseEligibility:
      '+2 Science with Physics, Chemistry, and 200-marks Mathematics (minimum C grade in each subject) + IOE Pulchowk Computer-Based Entrance.',
    syllabus: [
      {
        id: 'term-civil-1',
        type: 'SEMESTER',
        termNumber: 1,
        title: 'Semester 1',
        termCreditHours: 19,
        subjects: [
          { id: 'civ1', code: 'SH401', name: 'Engineering Mathematics I', creditHours: 4, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 1 },
          { id: 'civ2', code: 'CE401', name: 'Applied Mechanics (Statics)', creditHours: 3, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 2 },
          { id: 'civ3', code: 'EE401', name: 'Basic Electrical Engineering', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 3 },
          { id: 'civ4', code: 'SH402', name: 'Engineering Physics', creditHours: 4, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 4 },
          { id: 'civ5', code: 'ME401', name: 'Engineering Drawing I', creditHours: 2, isElective: false, theoryMarks: 40, practicalMarks: 60, orderIndex: 5 },
          { id: 'civ6', code: 'CT401', name: 'Computer Programming', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 6 },
        ],
      },
      {
        id: 'term-civil-7',
        type: 'SEMESTER',
        termNumber: 7,
        title: 'Semester 7',
        termCreditHours: 17,
        subjects: [
          { id: 'civ7', code: 'CE701', name: 'Hydropower Engineering', creditHours: 4, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 1 },
          { id: 'civ8', code: 'CE702', name: 'Project Engineering', creditHours: 3, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 2 },
          { id: 'civ9', code: 'CE703', name: 'Transportation Engineering II', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 3 },
          { id: 'civ10', code: 'CE704', name: 'Design of RCC Structure', creditHours: 4, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 4 },
          { id: 'civ11', code: 'CE725', name: 'Earthquake Resistant Design of Structures', creditHours: 3, isElective: true, electiveGroup: 'Elective I: Choose 1', theoryMarks: 80, practicalMarks: 20, orderIndex: 5 },
        ],
      },
    ],
  },
  {
    id: '20000000-0000-4000-8000-000000000012',
    universityId: '10000000-0000-4000-8000-000000000003',
    universityName: 'Pokhara University',
    universitySlug: 'pokhara-university',
    name: 'Bachelor of Engineering in Computer Engineering (BE Computer)',
    code: 'BE-COMP-POU',
    slug: 'pou-be-computer',
    levelName: 'Bachelor',
    structureType: 'SEMESTER',
    durationUnits: 8,
    durationYears: 4,
    totalCreditHours: 136,
    description:
      'Pokhara University 4-Year (8 Semesters, 136 Credit Hours) NEC-accredited Computer Engineering degree integrating Digital Logic, Microprocessors, Computer Networks, AI, Cloud Computing, and Minor/Major Engineering Projects.',
    careerProspects:
      'Registered Computer Engineer, Network & Security Architect, Full-Stack Systems Developer, Embedded & IoT Engineer',
    baseEligibility:
      '+2 Science or A-Level with minimum C grade (45% aggregate) in Physics, Chemistry, and Mathematics + Pokhara University Engineering Entrance.',
    syllabus: [
      {
        id: 'term-poube-1',
        type: 'SEMESTER',
        termNumber: 1,
        title: 'Semester 1',
        termCreditHours: 17,
        subjects: [
          { id: 'pbe1', code: 'MTH110', name: 'Engineering Mathematics I', creditHours: 3, isElective: false, theoryMarks: 100, orderIndex: 1 },
          { id: 'pbe2', code: 'PHY110', name: 'Engineering Physics', creditHours: 4, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 2 },
          { id: 'pbe3', code: 'CMP113', name: 'Programming in C', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 3 },
          { id: 'pbe4', code: 'ELE110', name: 'Basic Electrical Engineering', creditHours: 3, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 4 },
          { id: 'pbe5', code: 'MEC110', name: 'Mechanical Workshop & Drawing', creditHours: 4, isElective: false, theoryMarks: 40, practicalMarks: 60, orderIndex: 5 },
        ],
      },
    ],
  },
  {
    id: '20000000-0000-4000-8000-000000000013',
    universityId: '10000000-0000-4000-8000-000000000003',
    universityName: 'Pokhara University',
    universitySlug: 'pokhara-university',
    name: 'Master of Business Administration (MBA)',
    code: 'MBA-POU',
    slug: 'pou-mba',
    levelName: 'Master',
    structureType: 'SEMESTER',
    durationUnits: 4,
    durationYears: 2,
    totalCreditHours: 66,
    description:
      'Pokhara University 2-Year (4 Semesters / 6 Trimesters, 66 Credit Hours) postgraduate management degree developing executive leadership, corporate finance, strategic marketing, and entrepreneurship capabilities.',
    careerProspects:
      'Commercial Bank Branch Manager, Investment Analyst, Management Consultant, Chief Operating Officer, Startup Founder',
    baseEligibility:
      'Bachelor degree in any discipline with minimum 45% or 2.0 CGPA + Pokhara University Management Admission Test, GD & Personal Interview.',
    syllabus: [
      {
        id: 'term-mba-1',
        type: 'SEMESTER',
        termNumber: 1,
        title: 'Semester 1',
        termCreditHours: 16,
        subjects: [
          { id: 'mba1', code: 'ACC511', name: 'Financial Reporting and Analysis', creditHours: 3, isElective: false, theoryMarks: 100, orderIndex: 1 },
          { id: 'mba2', code: 'ECO521', name: 'Managerial Economics', creditHours: 3, isElective: false, theoryMarks: 100, orderIndex: 2 },
          { id: 'mba3', code: 'STT501', name: 'Quantitative Methods for Business', creditHours: 3, isElective: false, theoryMarks: 100, orderIndex: 3 },
          { id: 'mba4', code: 'MGT531', name: 'Organizational Behavior & Leadership', creditHours: 3, isElective: false, theoryMarks: 100, orderIndex: 4 },
          { id: 'mba5', code: 'MKT541', name: 'Marketing Management', creditHours: 4, isElective: false, theoryMarks: 100, orderIndex: 5 },
        ],
      },
    ],
  },
  {
    id: '20000000-0000-4000-8000-000000000014',
    universityId: '10000000-0000-4000-8000-000000000007',
    universityName: 'Agriculture and Forestry University',
    universitySlug: 'agriculture-and-forestry-university',
    name: 'Bachelor of Science in Agriculture (BSc Ag)',
    code: 'BSC-AG',
    slug: 'afu-bsc-ag',
    levelName: 'Bachelor',
    structureType: 'SEMESTER',
    durationUnits: 8,
    durationYears: 4,
    totalCreditHours: 165,
    description:
      'Agriculture and Forestry University (AFU) 4-Year (8 Semesters, 165 Credit Hours) degree in Agronomy, Horticulture, Plant Breeding, Soil Science, Entomology, Agricultural Economics, and Farm Practicum.',
    careerProspects:
      'Agricultural Development Officer (Ministry of Agriculture), Agronomist, Seed & Plant Breeder, Agribusiness Consultant, FAO/INGO Specialist',
    baseEligibility:
      '+2 Science (or ISc Ag) with Biology, Chemistry, Physics, and English with minimum 50% or C+ grade + AFU Rampur Competitive Entrance.',
    syllabus: [
      {
        id: 'term-ag-1',
        type: 'SEMESTER',
        termNumber: 1,
        title: 'Semester 1',
        termCreditHours: 21,
        subjects: [
          { id: 'ag1', code: 'AGR101', name: 'Principles of Agronomy', creditHours: 4, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 1 },
          { id: 'ag2', code: 'SSC101', name: 'Fundamentals of Soil Science', creditHours: 4, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 2 },
          { id: 'ag3', code: 'HRT101', name: 'Introductory Horticulture', creditHours: 4, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 3 },
          { id: 'ag4', code: 'AEC101', name: 'Principles of Agricultural Economics', creditHours: 3, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 4 },
          { id: 'ag5', code: 'BCH101', name: 'Plant Biochemistry', creditHours: 3, isElective: false, theoryMarks: 60, practicalMarks: 40, orderIndex: 5 },
          { id: 'ag6', code: 'EXT101', name: 'Rural Sociology & Agricultural Extension', creditHours: 3, isElective: false, theoryMarks: 80, practicalMarks: 20, orderIndex: 6 },
        ],
      },
    ],
  },
];

const getProg = (id: string) =>
  FALLBACK_PROGRAMS.find((p) => p.id === id) || FALLBACK_PROGRAMS[0];

export const FALLBACK_OFFERINGS: OfferingItem[] = [
  {
    id: '40000000-0000-4000-8000-000000000001',
    collegeId: '30000000-0000-4000-8000-000000000001',
    programId: '20000000-0000-4000-8000-000000000001',
    seats: 48,
    intakeMonths: ['September', 'October'],
    eligibility: 'Minimum +2 / Intermediate pass with C grade (2.8 GPA recommended) & TU IOST Entrance.',
    minGpa: 2.8,
    entranceExam: 'TU IOST BIT Entrance',
    requiredDocuments: [
      'Citizenship / National ID',
      'SEE & +2 Transcripts / Marksheets',
      'Character Certificate',
      'Passport Size Photograph',
    ],
    admissionRequirements: 'Pass TU IOST BIT Entrance + Personal Interview at St. Xavier College.',
    careerProspects: 'Software Engineer, Cloud Architect, Full-Stack Developer, Systems Analyst.',
    feeStructure: {
      admissionFee: 65000,
      tuitionPerTerm: 70000,
      totalEstimatedFee: 625000,
      otherFees: 10000,
      currency: 'NPR',
      notes: 'Payable in 8 semester installments.',
    },
    scholarships: [
      {
        id: 'sch-1',
        title: 'Jesuit Merit & Need Scholarship',
        type: 'Merit & Entrance Quota',
        criteria: 'Top 10% in TU IOST Entrance and financially deserving students from all 7 provinces.',
        percentage: 100,
      },
    ],
    college: {
      id: '30000000-0000-4000-8000-000000000001',
      name: "St. Xavier's College, Maitighar",
      slug: 'st-xaviers-college-maitighar',
      logoUrl:
        'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=300&q=80',
      bannerUrl:
        'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=1400&q=80',
      galleryImages: [
        {
          id: 'sxc-img-1',
          url: 'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=900&q=80',
          caption: "St. Xavier's Main Academic Quadrangle, Maitighar",
        },
        {
          id: 'sxc-img-2',
          url: 'https://images.unsplash.com/photo-1581092921461-eab62e97a780?auto=format&fit=crop&w=900&q=80',
          caption: 'Robotics, AI & Systems Computing Laboratory',
        },
        {
          id: 'sxc-img-3',
          url: 'https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=900&q=80',
          caption: 'Central Digital Reference Library & Study Hall',
        },
        {
          id: 'sxc-img-4',
          url: 'https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=900&q=80',
          caption: 'Watrin Auditorium & Annual Symposium Hall',
        },
      ],
      address: 'Maitighar, Kathmandu',
      cityName: 'Kathmandu',
      districtName: 'Kathmandu',
      provinceName: 'Bagmati Province',
      contactEmail: 'admissions@sxc.edu.np',
      contactPhone: '+977-014221365',
      website: 'https://sxc.edu.np',
      establishedYear: 1988,
      latitude: 27.6931,
      longitude: 85.3216,
      facilities: ['Digital Library', 'Robotics & AI Lab', 'Basketball Court', 'Auditorium', 'Cafeteria'],
      hostel: {
        isAvailable: true,
        boysAvailable: true,
        girlsAvailable: true,
        capacity: 120,
        monthlyFee: 13500,
        facilities: ['High-Speed Fiber Wi-Fi', '24/7 Security', 'Hygienic Mess', 'Study Lounge'],
      },
    },
    university: {
      id: '10000000-0000-4000-8000-000000000001',
      name: 'Tribhuvan University',
      slug: 'tribhuvan-university',
      logoUrl:
        'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=300&q=80',
      bannerUrl:
        'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=1400&q=80',
    },
    program: getProg('20000000-0000-4000-8000-000000000001'),
  },
  {
    id: '40000000-0000-4000-8000-000000000008',
    collegeId: '30000000-0000-4000-8000-000000000001',
    programId: '20000000-0000-4000-8000-000000000008',
    seats: 48,
    intakeMonths: ['September', 'October'],
    eligibility: 'Passed +2 Science with minimum C+ grade in all subjects & top rank in TU IOST BSc CSIT Entrance.',
    minGpa: 3.0,
    entranceExam: 'TU IOST BSc CSIT Entrance',
    requiredDocuments: [
      'Citizenship / National ID',
      'SEE & +2 Science Transcripts',
      'TU IOST CSIT Score Card',
      'Character Certificate & Photo',
    ],
    admissionRequirements: 'TU IOST BSc CSIT Entrance Merit + Personal Interview at St. Xavier’s College.',
    careerProspects: 'Software Engineer, Data Scientist, AI/ML Researcher, Cybersecurity Specialist, Cloud Architect.',
    feeStructure: {
      admissionFee: 70000,
      tuitionPerTerm: 78000,
      totalEstimatedFee: 694000,
      otherFees: 10000,
      currency: 'NPR',
      notes: 'Includes robotics, AI & cloud computing lab access across 8 semesters.',
    },
    scholarships: [
      {
        id: 'sch-sxc-csit',
        title: 'TU IOST Merit & Jesuit Scholarship',
        type: 'Merit & Inclusive Quota',
        criteria: 'TU IOST CSIT entrance top rankers and need-based provincial scholars.',
        percentage: 100,
      },
    ],
    college: {
      id: '30000000-0000-4000-8000-000000000001',
      name: "St. Xavier's College, Maitighar",
      slug: 'st-xaviers-college-maitighar',
      logoUrl:
        'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=300&q=80',
      bannerUrl:
        'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=1400&q=80',
      galleryImages: [
        {
          id: 'sxc-img-1',
          url: 'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=900&q=80',
          caption: "St. Xavier's Main Academic Quadrangle, Maitighar",
        },
        {
          id: 'sxc-img-2',
          url: 'https://images.unsplash.com/photo-1581092921461-eab62e97a780?auto=format&fit=crop&w=900&q=80',
          caption: 'Robotics, AI & Systems Computing Laboratory',
        },
      ],
      address: 'Maitighar, Kathmandu',
      cityName: 'Kathmandu',
      districtName: 'Kathmandu',
      provinceName: 'Bagmati Province',
      contactEmail: 'admissions@sxc.edu.np',
      contactPhone: '+977-014221365',
      website: 'https://sxc.edu.np',
      establishedYear: 1988,
      latitude: 27.6931,
      longitude: 85.3216,
      facilities: ['Digital Library', 'Robotics & AI Lab', 'Basketball Court', 'Auditorium', 'Cafeteria'],
      hostel: {
        isAvailable: true,
        boysAvailable: true,
        girlsAvailable: true,
        capacity: 120,
        monthlyFee: 13500,
        facilities: ['High-Speed Fiber Wi-Fi', '24/7 Security', 'Hygienic Mess', 'Study Lounge'],
      },
    },
    university: {
      id: '10000000-0000-4000-8000-000000000001',
      name: 'Tribhuvan University',
      slug: 'tribhuvan-university',
      logoUrl:
        'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=300&q=80',
      bannerUrl:
        'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=1400&q=80',
    },
    program: getProg('20000000-0000-4000-8000-000000000008'),
  },
  {
    id: '40000000-0000-4000-8000-000000000003',
    collegeId: '30000000-0000-4000-8000-000000000002',
    programId: '20000000-0000-4000-8000-000000000001',
    seats: 72,
    intakeMonths: ['September'],
    eligibility: 'Minimum C grade in +2 with 100 marks Mathematics & TU IOST Entrance.',
    minGpa: 2.4,
    entranceExam: 'TU IOST BIT Entrance',
    requiredDocuments: [
      'Citizenship / National ID',
      'SEE & +2 Transcripts / Marksheets',
      'Character Certificate',
      'Passport Size Photograph',
    ],
    admissionRequirements: 'Merit list based on TU IOST BIT Entrance score.',
    careerProspects: 'Software Developer, Database Administrator, Government IT Officer.',
    feeStructure: {
      admissionFee: 25000,
      tuitionPerTerm: 38000,
      totalEstimatedFee: 330000,
      otherFees: 5000,
      currency: 'NPR',
      notes: 'Affordable TU Constituent Campus fee structure.',
    },
    scholarships: [
      {
        id: 'sch-2',
        title: 'TU Constituent Quota Scholarship',
        type: 'Merit & Inclusive Quota',
        criteria: 'Government school graduates and IOST rank holders.',
        percentage: 100,
      },
    ],
    college: {
      id: '30000000-0000-4000-8000-000000000002',
      name: 'Patan Multiple Campus',
      slug: 'patan-multiple-campus',
      logoUrl:
        'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=300&q=80',
      bannerUrl:
        'https://images.unsplash.com/photo-1498243691581-b145c3f54a5a?auto=format&fit=crop&w=1400&q=80',
      galleryImages: [
        {
          id: 'pmc-img-1',
          url: 'https://images.unsplash.com/photo-1498243691581-b145c3f54a5a?auto=format&fit=crop&w=900&q=80',
          caption: 'Historic Patan Dhoka Constituent Campus Grounds',
        },
        {
          id: 'pmc-img-2',
          url: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=900&q=80',
          caption: 'BIT & MSc CSIT Central Computing Block',
        },
        {
          id: 'pmc-img-3',
          url: 'https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=900&q=80',
          caption: 'Science & Management Periodical Library',
        },
        {
          id: 'pmc-img-4',
          url: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=900&q=80',
          caption: 'Student Research & Seminar Courtyard',
        },
      ],
      address: 'Patan Dhoka, Lalitpur',
      cityName: 'Lalitpur',
      districtName: 'Lalitpur',
      provinceName: 'Bagmati Province',
      contactEmail: 'info@pmc.tu.edu.np',
      contactPhone: '+977-015526192',
      website: 'https://pmc.tu.edu.np',
      establishedYear: 1954,
      latitude: 27.6766,
      longitude: 85.3188,
      facilities: ['Central Computer Lab', 'Science Library', 'Sports Ground', 'Research Cell'],
      hostel: null,
    },
    university: {
      id: '10000000-0000-4000-8000-000000000001',
      name: 'Tribhuvan University',
      slug: 'tribhuvan-university',
      logoUrl:
        'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=300&q=80',
      bannerUrl:
        'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=1400&q=80',
    },
    program: getProg('20000000-0000-4000-8000-000000000001'),
  },
  {
    id: '40000000-0000-4000-8000-000000000007',
    collegeId: '30000000-0000-4000-8000-000000000005',
    programId: '20000000-0000-4000-8000-000000000002',
    seats: 48,
    intakeMonths: ['September', 'October'],
    eligibility: '+2 Science or equivalent with 45% / 2.2 GPA.',
    minGpa: 2.2,
    entranceExam: 'Purbanchal University IT Entrance',
    requiredDocuments: [
      'Citizenship / National ID',
      'SEE & +2 Transcripts / Marksheets',
      'Character Certificate',
      'Passport Size Photograph',
    ],
    admissionRequirements: 'Pass Purbanchal University Entrance Examination.',
    careerProspects: 'Enterprise Java Developer, Mobile App Engineer, Network Administrator.',
    feeStructure: {
      admissionFee: 45000,
      tuitionPerTerm: 55000,
      totalEstimatedFee: 485000,
      otherFees: 10000,
      currency: 'NPR',
    },
    scholarships: [
      {
        id: 'sch-3',
        title: 'KCC IT Pioneer Scholarship',
        type: 'Merit',
        criteria: 'GPA >= 3.6 in +2 Science.',
        percentage: 50,
      },
    ],
    college: {
      id: '30000000-0000-4000-8000-000000000005',
      name: 'Kantipur City College (KCC)',
      slug: 'kantipur-city-college',
      logoUrl:
        'https://images.unsplash.com/photo-1564981797816-1043664bf78d?auto=format&fit=crop&w=300&q=80',
      bannerUrl:
        'https://images.unsplash.com/photo-1519452635265-7b1fbfd1e4e0?auto=format&fit=crop&w=1400&q=80',
      galleryImages: [
        {
          id: 'kcc-img-1',
          url: 'https://images.unsplash.com/photo-1519452635265-7b1fbfd1e4e0?auto=format&fit=crop&w=900&q=80',
          caption: 'Kantipur City College Putalisadak Academic Building',
        },
        {
          id: 'kcc-img-2',
          url: 'https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=900&q=80',
          caption: 'Software Development & Enterprise Java Studio',
        },
        {
          id: 'kcc-img-3',
          url: 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=900&q=80',
          caption: 'Annual KCC Exhibit & Tech Innovation Fair',
        },
        {
          id: 'kcc-img-4',
          url: 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?auto=format&fit=crop&w=900&q=80',
          caption: 'IT & Engineering Reference Resource Center',
        },
      ],
      address: 'Putalisadak, Kathmandu',
      cityName: 'Kathmandu',
      districtName: 'Kathmandu',
      provinceName: 'Bagmati Province',
      contactEmail: 'info@kcc.edu.np',
      contactPhone: '+977-014430239',
      website: 'https://kcc.edu.np',
      establishedYear: 2000,
      latitude: 27.7058,
      longitude: 85.3212,
      facilities: ['Software Development Cell', 'Networking Lab', 'Conference Hall'],
      hostel: null,
    },
    university: {
      id: '10000000-0000-4000-8000-000000000004',
      name: 'Purbanchal University',
      slug: 'purbanchal-university',
      logoUrl:
        'https://images.unsplash.com/photo-1519452635265-7b1fbfd1e4e0?auto=format&fit=crop&w=300&q=80',
      bannerUrl:
        'https://images.unsplash.com/photo-1564981797816-1043664bf78d?auto=format&fit=crop&w=1400&q=80',
    },
    program: getProg('20000000-0000-4000-8000-000000000002'),
  },
  {
    id: '40000000-0000-4000-8000-000000000005',
    collegeId: '30000000-0000-4000-8000-000000000003',
    programId: '20000000-0000-4000-8000-000000000003',
    seats: 120,
    intakeMonths: ['August', 'September'],
    eligibility: 'Minimum 45% or 2.6 GPA in +2 Management/Science.',
    minGpa: 2.6,
    entranceExam: 'Pokhara University UMATT + Interview',
    requiredDocuments: [
      'Citizenship / National ID',
      'SEE & +2 Transcripts / Marksheets',
      'Character Certificate',
      'Passport Size Photograph',
    ],
    admissionRequirements: 'Pokhara University UMATT entrance + GD & Personal Interview.',
    careerProspects: 'Commercial Banker, Corporate Strategist, Financial Analyst.',
    feeStructure: {
      admissionFee: 75000,
      tuitionPerTerm: 85000,
      totalEstimatedFee: 755000,
      otherFees: 10000,
      currency: 'NPR',
    },
    scholarships: [
      {
        id: 'sch-4',
        title: 'Pokhara University Topper Scholarship',
        type: 'Merit & Entrance Quota',
        criteria: 'Top UMATT entrance rank holders.',
        percentage: 100,
      },
    ],
    college: {
      id: '30000000-0000-4000-8000-000000000003',
      name: 'Ace Institute of Management',
      slug: 'ace-institute-of-management',
      logoUrl:
        'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=300&q=80',
      bannerUrl:
        'https://images.unsplash.com/photo-1519452635265-7b1fbfd1e4e0?auto=format&fit=crop&w=1400&q=80',
      galleryImages: [
        {
          id: 'ace-img-1',
          url: 'https://images.unsplash.com/photo-1519452635265-7b1fbfd1e4e0?auto=format&fit=crop&w=900&q=80',
          caption: 'Ace Institute New Baneshwor Management Wing',
        },
        {
          id: 'ace-img-2',
          url: 'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=900&q=80',
          caption: 'Entrepreneurship Incubation & Case Study Hall',
        },
        {
          id: 'ace-img-3',
          url: 'https://images.unsplash.com/photo-1577962917302-cd874c4e31d2?auto=format&fit=crop&w=900&q=80',
          caption: 'Executive Seminar & Financial Simulation Lab',
        },
        {
          id: 'ace-img-4',
          url: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=900&q=80',
          caption: 'Student Collaborative Lounge',
        },
      ],
      address: 'New Baneshwor, Kathmandu',
      cityName: 'Kathmandu',
      districtName: 'Kathmandu',
      provinceName: 'Bagmati Province',
      contactEmail: 'admissions@ace.edu.np',
      contactPhone: '+977-014474712',
      website: 'https://ace.edu.np',
      establishedYear: 1999,
      latitude: 27.6915,
      longitude: 85.335,
      facilities: ['Incubation Center', 'Bloomberg Lab', 'Executive Lounge', 'Career Placement Cell'],
      hostel: null,
    },
    university: {
      id: '10000000-0000-4000-8000-000000000003',
      name: 'Pokhara University',
      slug: 'pokhara-university',
      logoUrl:
        'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=300&q=80',
      bannerUrl:
        'https://images.unsplash.com/photo-1498243691581-b145c3f54a5a?auto=format&fit=crop&w=1400&q=80',
    },
    program: getProg('20000000-0000-4000-8000-000000000003'),
  },
  {
    id: '40000000-0000-4000-8000-000000000002',
    collegeId: '30000000-0000-4000-8000-000000000001',
    programId: '20000000-0000-4000-8000-000000000004',
    seats: 120,
    intakeMonths: ['August', 'September'],
    eligibility: 'Minimum 2.4 GPA in +2 Management or Science.',
    minGpa: 2.4,
    entranceExam: 'College CMAT / Interview',
    requiredDocuments: [
      'Citizenship / National ID',
      'SEE & +2 Transcripts / Marksheets',
      'Character Certificate',
      'Passport Size Photograph',
    ],
    admissionRequirements: 'College Entrance & Personal Interview.',
    careerProspects: 'Chartered Accountant Pathway, Tax Advisor, Banking Officer.',
    feeStructure: {
      admissionFee: 35000,
      tuitionPerTerm: 60000,
      totalEstimatedFee: 275000,
      otherFees: 10000,
      currency: 'NPR',
    },
    scholarships: [
      {
        id: 'sch-5',
        title: 'Academic Excellence Waiver',
        type: 'Merit',
        criteria: 'Annual TU board exam toppers.',
        percentage: 50,
      },
    ],
    college: {
      id: '30000000-0000-4000-8000-000000000001',
      name: "St. Xavier's College, Maitighar",
      slug: 'st-xaviers-college-maitighar',
      logoUrl:
        'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=300&q=80',
      bannerUrl:
        'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=1400&q=80',
      galleryImages: [
        {
          id: 'sxc-img-1',
          url: 'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=900&q=80',
          caption: "St. Xavier's Main Academic Quadrangle, Maitighar",
        },
        {
          id: 'sxc-img-2',
          url: 'https://images.unsplash.com/photo-1581092921461-eab62e97a780?auto=format&fit=crop&w=900&q=80',
          caption: 'Robotics, AI & Systems Computing Laboratory',
        },
        {
          id: 'sxc-img-3',
          url: 'https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=900&q=80',
          caption: 'Central Digital Reference Library & Study Hall',
        },
        {
          id: 'sxc-img-4',
          url: 'https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=900&q=80',
          caption: 'Watrin Auditorium & Annual Symposium Hall',
        },
      ],
      address: 'Maitighar, Kathmandu',
      cityName: 'Kathmandu',
      districtName: 'Kathmandu',
      provinceName: 'Bagmati Province',
      contactEmail: 'admissions@sxc.edu.np',
      contactPhone: '+977-014221365',
      website: 'https://sxc.edu.np',
      establishedYear: 1988,
      latitude: 27.6931,
      longitude: 85.3216,
      facilities: ['Digital Library', 'Robotics & AI Lab', 'Basketball Court', 'Auditorium', 'Cafeteria'],
      hostel: {
        isAvailable: true,
        boysAvailable: true,
        girlsAvailable: true,
        capacity: 120,
        monthlyFee: 13500,
        facilities: ['High-Speed Fiber Wi-Fi', '24/7 Security', 'Hygienic Mess', 'Study Lounge'],
      },
    },
    university: {
      id: '10000000-0000-4000-8000-000000000001',
      name: 'Tribhuvan University',
      slug: 'tribhuvan-university',
      logoUrl:
        'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=300&q=80',
      bannerUrl:
        'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=1400&q=80',
    },
    program: getProg('20000000-0000-4000-8000-000000000004'),
  },
  {
    id: '40000000-0000-4000-8000-000000000006',
    collegeId: '30000000-0000-4000-8000-000000000004',
    programId: '20000000-0000-4000-8000-000000000006',
    seats: 60,
    intakeMonths: ['September'],
    eligibility: 'Minimum 50% or 2.4 CGPA in +2 Science (PCM) + KUCAT Entrance.',
    minGpa: 3.0,
    entranceExam: 'KUCAT-CBT Entrance',
    requiredDocuments: [
      'Citizenship / National ID',
      'SEE & +2 Transcripts / Marksheets',
      'Character Certificate',
      'Passport Size Photograph',
    ],
    admissionRequirements: 'KUCAT-CBT Merit Score.',
    careerProspects: 'Computer Engineer, AI Systems Engineer, Embedded Architect.',
    feeStructure: {
      admissionFee: 80000,
      tuitionPerTerm: 95000,
      totalEstimatedFee: 840000,
      otherFees: 10000,
      currency: 'NPR',
    },
    scholarships: [
      {
        id: 'sch-6',
        title: 'KU Dean List Merit Scholarship',
        type: 'Merit',
        criteria: 'Top KUCAT entrance scorer & semester topper.',
        percentage: 100,
      },
    ],
    college: {
      id: '30000000-0000-4000-8000-000000000004',
      name: 'Kathmandu University School of Engineering (KUSOE)',
      slug: 'ku-school-of-engineering',
      logoUrl:
        'https://images.unsplash.com/photo-1592280771190-3e2e4d571952?auto=format&fit=crop&w=300&q=80',
      bannerUrl:
        'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1400&q=80',
      galleryImages: [
        {
          id: 'kusoe-img-1',
          url: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=900&q=80',
          caption: 'KUSOE Dhulikhel Hilltop Engineering Campus',
        },
        {
          id: 'kusoe-img-2',
          url: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=900&q=80',
          caption: 'High-Performance Supercomputing & AI Research Center',
        },
        {
          id: 'kusoe-img-3',
          url: 'https://images.unsplash.com/photo-1581092335397-9583fe92d232?auto=format&fit=crop&w=900&q=80',
          caption: 'High-Voltage & Embedded Hardware Turbine Laboratory',
        },
        {
          id: 'kusoe-img-4',
          url: 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=900&q=80',
          caption: 'On-Campus Student Residence & Himalayan View Courtyard',
        },
      ],
      address: 'Dhulikhel, Kavrepalanchok',
      cityName: 'Dhulikhel',
      districtName: 'Kavrepalanchok',
      provinceName: 'Bagmati Province',
      contactEmail: 'soe@ku.edu.np',
      contactPhone: '+977-011415100',
      website: 'https://soe.ku.edu.np',
      establishedYear: 1994,
      latitude: 27.6194,
      longitude: 85.5386,
      facilities: ['Supercomputing Lab', 'High-Voltage Lab', 'On-Campus Hostel', 'Medical Center'],
      hostel: {
        isAvailable: true,
        boysAvailable: true,
        girlsAvailable: true,
        capacity: 450,
        monthlyFee: 8500,
        facilities: ['On-Campus Residence', 'Solar Hot Water', 'Sports Complex', 'Reading Room'],
      },
    },
    university: {
      id: '10000000-0000-4000-8000-000000000002',
      name: 'Kathmandu University',
      slug: 'kathmandu-university',
      logoUrl:
        'https://images.unsplash.com/photo-1592280771190-3e2e4d571952?auto=format&fit=crop&w=300&q=80',
      bannerUrl:
        'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1400&q=80',
    },
    program: getProg('20000000-0000-4000-8000-000000000006'),
  },
  {
    id: '40000000-0000-4000-8000-000000000009',
    collegeId: '30000000-0000-4000-8000-000000000007',
    programId: '20000000-0000-4000-8000-000000000008',
    seats: 72,
    intakeMonths: ['September', 'October'],
    eligibility: '+2 Science with Physics & Mathematics (minimum C+ grade in each subject) + high merit rank in TU IOST CSIT Entrance.',
    minGpa: 2.6,
    entranceExam: 'TU IOST BSc CSIT Entrance',
    requiredDocuments: [
      'Citizenship / National ID',
      'SEE & +2 Science Transcripts',
      'TU IOST CSIT Entrance Score Card',
      'Character Certificate & Photo',
    ],
    admissionRequirements: 'Merit list rank in TU IOST BSc CSIT Entrance Exam.',
    careerProspects: 'Systems Programmer, Software Engineer, Government IT Officer, Data Engineer, Academic Researcher.',
    feeStructure: {
      admissionFee: 20000,
      tuitionPerTerm: 35000,
      totalEstimatedFee: 300000,
      otherFees: 5000,
      currency: 'NPR',
      notes: 'Heavily subsidized Tribhuvan University Constituent Science Campus fee.',
    },
    scholarships: [
      {
        id: 'sch-ascol-csit',
        title: 'IOST Constituent Merit & Inclusive Scholarship',
        type: 'Merit & Government Quota',
        criteria: 'Top IOST entrance rankers and government school graduates.',
        percentage: 100,
      },
    ],
    college: {
      id: '30000000-0000-4000-8000-000000000007',
      name: 'Amrit Science Campus (ASCOL)',
      slug: 'amrit-science-campus-ascol',
      logoUrl:
        'https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=300&q=80',
      bannerUrl:
        'https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=1400&q=80',
      galleryImages: [
        {
          id: 'ascol-img-1',
          url: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=900&q=80',
          caption: 'Amrit Science Campus (ASCOL) Lainchaur Main Science Block',
        },
        {
          id: 'ascol-img-2',
          url: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=900&q=80',
          caption: 'Department of Computer Science & IT Laboratory',
        },
      ],
      address: 'Lainchaur, Kathmandu',
      cityName: 'Kathmandu',
      districtName: 'Kathmandu',
      provinceName: 'Bagmati Province',
      contactEmail: 'info@ascol.edu.np',
      contactPhone: '+977-014411637',
      website: 'https://ascol.edu.np',
      establishedYear: 1962,
      latitude: 27.7172,
      longitude: 85.3138,
      facilities: ['CSIT Systems Lab', 'Physics & Optics Lab', 'Science Reference Library', 'ASCOL Hostel'],
      hostel: {
        isAvailable: true,
        boysAvailable: true,
        girlsAvailable: false,
        capacity: 90,
        monthlyFee: 5000,
        facilities: ['Lainchaur Campus Residence', 'Reading Hall', 'Mess Facility', '24/7 Guard'],
      },
    },
    university: {
      id: '10000000-0000-4000-8000-000000000001',
      name: 'Tribhuvan University',
      slug: 'tribhuvan-university',
      logoUrl:
        'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=300&q=80',
      bannerUrl:
        'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=1400&q=80',
    },
    program: getProg('20000000-0000-4000-8000-000000000008'),
  },
  {
    id: '40000000-0000-4000-8000-000000000010',
    collegeId: '30000000-0000-4000-8000-000000000008',
    programId: '20000000-0000-4000-8000-000000000008',
    seats: 48,
    intakeMonths: ['September', 'October'],
    eligibility: '+2 Science with minimum C+ in all subjects + TU IOST BSc CSIT Entrance + Deerwalk Aptitude Test.',
    minGpa: 2.8,
    entranceExam: 'TU IOST BSc CSIT Entrance + DWIT Aptitude Test',
    requiredDocuments: [
      'Citizenship / National ID',
      'SEE & +2 Science Transcripts',
      'TU IOST CSIT Entrance Score Card',
      'Character Certificate & Photo',
    ],
    admissionRequirements: 'Pass TU IOST BSc CSIT Entrance + DWIT Aptitude Test & Interview.',
    careerProspects: 'US Healthcare Data Engineer, Full-Stack Software Engineer, DevOps & Cloud Specialist, Product Manager.',
    feeStructure: {
      admissionFee: 95000,
      tuitionPerTerm: 125000,
      totalEstimatedFee: 1095000,
      otherFees: 15000,
      currency: 'NPR',
      notes: 'Includes mandatory industry internships, student club fellowships, and R&D lab mentorship.',
    },
    scholarships: [
      {
        id: 'sch-dwit-csit',
        title: 'Deerwalk Fellowship & IOST Quota Scholarship',
        type: 'Merit & Industry Fellowship',
        criteria: 'IOST quota scholars and top Deerwalk engineering fellows.',
        percentage: 100,
      },
    ],
    college: {
      id: '30000000-0000-4000-8000-000000000008',
      name: 'Deerwalk Institute of Technology (DWIT)',
      slug: 'deerwalk-institute-of-technology',
      logoUrl:
        'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=300&q=80',
      bannerUrl:
        'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1400&q=80',
      galleryImages: [
        {
          id: 'dwit-img-1',
          url: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=900&q=80',
          caption: 'Deerwalk Sifal Software R&D & CSIT Campus Courtyard',
        },
        {
          id: 'dwit-img-2',
          url: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=900&q=80',
          caption: 'DWIT Software Engineering & Media Production Lab',
        },
      ],
      address: 'Sifal, Jaya Bageshwori, Kathmandu',
      cityName: 'Kathmandu',
      districtName: 'Kathmandu',
      provinceName: 'Bagmati Province',
      contactEmail: 'contact@deerwalk.edu.np',
      contactPhone: '+977-014585424',
      website: 'https://deerwalk.edu.np',
      establishedYear: 2010,
      latitude: 27.7114,
      longitude: 85.3446,
      facilities: ['Deerwalk R&D Software Center', 'Digital Media Studio', 'Futsal & Basketball Court', 'Organic Cafeteria'],
      hostel: {
        isAvailable: true,
        boysAvailable: true,
        girlsAvailable: true,
        capacity: 110,
        monthlyFee: 15500,
        facilities: ['Managed Sifal Student Apartments', 'Gigabit Wi-Fi', '4-Time Organic Meals', 'Laundry Service'],
      },
    },
    university: {
      id: '10000000-0000-4000-8000-000000000001',
      name: 'Tribhuvan University',
      slug: 'tribhuvan-university',
      logoUrl:
        'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=300&q=80',
      bannerUrl:
        'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=1400&q=80',
    },
    program: getProg('20000000-0000-4000-8000-000000000008'),
  },
  {
    id: '40000000-0000-4000-8000-000000000011',
    collegeId: '30000000-0000-4000-8000-000000000010',
    programId: '20000000-0000-4000-8000-000000000009',
    seats: 35,
    intakeMonths: ['September', 'October'],
    eligibility: 'Passed +2 in any stream with minimum D+ grade in all subjects and 2.0 CGPA + TU FoHSS BCA Entrance.',
    minGpa: 2.2,
    entranceExam: 'TU FoHSS BCA Entrance',
    requiredDocuments: [
      'Citizenship / National ID',
      'SEE & +2 Transcripts',
      'TU FoHSS BCA Entrance Score Card',
      'Character Certificate & Photo',
    ],
    admissionRequirements: 'Pass TU FoHSS BCA Entrance + Personal Interview at Prime College.',
    careerProspects: 'Full-Stack Web Developer, Android/iOS Developer, QA Engineer, UI/UX Designer, Database Administrator.',
    feeStructure: {
      admissionFee: 55000,
      tuitionPerTerm: 65000,
      totalEstimatedFee: 575000,
      otherFees: 10000,
      currency: 'NPR',
    },
    scholarships: [
      {
        id: 'sch-prime-bca',
        title: 'Prime Tech Achiever Scholarship',
        type: 'Merit & Entrance Quota',
        criteria: '+2 GPA >= 3.4 and top BCA entrance rankers.',
        percentage: 75,
      },
    ],
    college: {
      id: '30000000-0000-4000-8000-000000000010',
      name: 'Prime College, Khusibu',
      slug: 'prime-college-khusibu',
      logoUrl:
        'https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=300&q=80',
      bannerUrl:
        'https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=1400&q=80',
      galleryImages: [
        {
          id: 'prime-img-1',
          url: 'https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=900&q=80',
          caption: 'Prime College Khusibu IT & Management Block',
        },
        {
          id: 'prime-img-2',
          url: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=900&q=80',
          caption: 'Prime IT Club Hackathon & Cisco Networking Studio',
        },
      ],
      address: 'Khusibu, Nayabazar, Kathmandu',
      cityName: 'Kathmandu',
      districtName: 'Kathmandu',
      provinceName: 'Bagmati Province',
      contactEmail: 'info@prime.edu.np',
      contactPhone: '+977-014961690',
      website: 'https://prime.edu.np',
      establishedYear: 2001,
      latitude: 27.7192,
      longitude: 85.3075,
      facilities: ['Prime IT Club', 'Entrepreneurship Cell', 'Cisco Networking Lab', 'Digital Library'],
      hostel: null,
    },
    university: {
      id: '10000000-0000-4000-8000-000000000001',
      name: 'Tribhuvan University',
      slug: 'tribhuvan-university',
      logoUrl:
        'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=300&q=80',
      bannerUrl:
        'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=1400&q=80',
    },
    program: getProg('20000000-0000-4000-8000-000000000009'),
  },
  {
    id: '40000000-0000-4000-8000-000000000012',
    collegeId: '30000000-0000-4000-8000-000000000011',
    programId: '20000000-0000-4000-8000-000000000009',
    seats: 35,
    intakeMonths: ['September', 'October'],
    eligibility: 'Female applicants with minimum 2.0 CGPA (D+ in all subjects) in +2 any stream + TU FoHSS BCA Entrance.',
    minGpa: 2.0,
    entranceExam: 'TU FoHSS BCA Entrance',
    requiredDocuments: [
      'Citizenship / National ID',
      'SEE & +2 Transcripts',
      'TU FoHSS BCA Entrance Score Card',
      'Character Certificate & Photo',
    ],
    admissionRequirements: 'Merit list rank in TU FoHSS BCA Entrance at Padma Kanya Multiple Campus.',
    careerProspects: 'Software Developer, Web Application Engineer, IT Officer in Banking & Civil Service.',
    feeStructure: {
      admissionFee: 18000,
      tuitionPerTerm: 32000,
      totalEstimatedFee: 274000,
      otherFees: 5000,
      currency: 'NPR',
      notes: 'Subsidized TU Women Constituent Campus fee.',
    },
    scholarships: [
      {
        id: 'sch-pk-bca',
        title: 'Women in Tech Constituent Scholarship',
        type: 'Merit & Inclusive Quota',
        criteria: 'Female scholars from all 7 provinces based on BCA entrance rank.',
        percentage: 100,
      },
    ],
    college: {
      id: '30000000-0000-4000-8000-000000000011',
      name: 'Padma Kanya Multiple Campus (PK Campus)',
      slug: 'padma-kanya-multiple-campus',
      logoUrl:
        'https://images.unsplash.com/photo-1577962917302-cd874c4e31d2?auto=format&fit=crop&w=300&q=80',
      bannerUrl:
        'https://images.unsplash.com/photo-1577962917302-cd874c4e31d2?auto=format&fit=crop&w=1400&q=80',
      galleryImages: [
        {
          id: 'pk-img-1',
          url: 'https://images.unsplash.com/photo-1577962917302-cd874c4e31d2?auto=format&fit=crop&w=900&q=80',
          caption: 'Padma Kanya Multiple Campus Bagbazar Main Courtyard',
        },
        {
          id: 'pk-img-2',
          url: 'https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=900&q=80',
          caption: 'Women Computing & Digital Resource Center',
        },
      ],
      address: 'Bagbazar, Kathmandu',
      cityName: 'Kathmandu',
      districtName: 'Kathmandu',
      provinceName: 'Bagmati Province',
      contactEmail: 'info@pkcampus.edu.np',
      contactPhone: '+977-014225209',
      website: 'https://pkcampus.edu.np',
      establishedYear: 1951,
      latitude: 27.7056,
      longitude: 85.3189,
      facilities: ['Women Computing Wing', 'On-Campus Girls Hostel', 'Central Library', 'Seminar Complex'],
      hostel: {
        isAvailable: true,
        boysAvailable: false,
        girlsAvailable: true,
        capacity: 200,
        monthlyFee: 5500,
        facilities: ['Exclusive Women On-Campus Hostel', '24/7 Female Warden & Security', 'Hygienic Mess', 'Study Room'],
      },
    },
    university: {
      id: '10000000-0000-4000-8000-000000000001',
      name: 'Tribhuvan University',
      slug: 'tribhuvan-university',
      logoUrl:
        'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=300&q=80',
      bannerUrl:
        'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=1400&q=80',
    },
    program: getProg('20000000-0000-4000-8000-000000000009'),
  },
  {
    id: '40000000-0000-4000-8000-000000000013',
    collegeId: '30000000-0000-4000-8000-000000000009',
    programId: '20000000-0000-4000-8000-000000000010',
    seats: 66,
    intakeMonths: ['August', 'September'],
    eligibility: 'Minimum C grade in all subjects of Grade 11 & 12 (1.8+ CGPA) in any stream + TU CMAT Entrance.',
    minGpa: 2.2,
    entranceExam: 'TU FoM CMAT Entrance',
    requiredDocuments: [
      'Citizenship / National ID',
      'SEE & +2 Transcripts',
      'TU CMAT Score Card',
      'Character Certificate & Photo',
    ],
    admissionRequirements: 'Pass TU FoM CMAT Entrance + Personal Interview at KIST College.',
    careerProspects: 'Business Analyst, ERP & FinTech Consultant, IT Project Manager, Software Developer, Bank IT Officer.',
    feeStructure: {
      admissionFee: 60000,
      tuitionPerTerm: 72000,
      totalEstimatedFee: 636000,
      otherFees: 10000,
      currency: 'NPR',
    },
    scholarships: [
      {
        id: 'sch-kist-bim',
        title: 'KIST CMAT Topper & Board Merit Scholarship',
        type: 'Merit',
        criteria: 'Top CMAT scorers and +2 GPA >= 3.6.',
        percentage: 100,
      },
    ],
    college: {
      id: '30000000-0000-4000-8000-000000000009',
      name: 'KIST College & SS, Kamalpokhari',
      slug: 'kist-college-kamalpokhari',
      logoUrl:
        'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=300&q=80',
      bannerUrl:
        'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=1400&q=80',
      galleryImages: [
        {
          id: 'kist-img-1',
          url: 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=900&q=80',
          caption: 'KIST College Kamalpokhari Academic Complex',
        },
        {
          id: 'kist-img-2',
          url: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=900&q=80',
          caption: 'BIM & BCA Software Innovation Laboratory',
        },
      ],
      address: 'Kamalpokhari, Kathmandu',
      cityName: 'Kathmandu',
      districtName: 'Kathmandu',
      provinceName: 'Bagmati Province',
      contactEmail: 'info@kist.edu.np',
      contactPhone: '+977-014534990',
      website: 'https://kist.edu.np',
      establishedYear: 1995,
      latitude: 27.7105,
      longitude: 85.3264,
      facilities: ['E-Library', 'BIM & BCA Innovation Lab', 'Auditorium', 'Managed Student Hostels'],
      hostel: {
        isAvailable: true,
        boysAvailable: true,
        girlsAvailable: true,
        capacity: 140,
        monthlyFee: 13000,
        facilities: ['Separate Boys & Girls Hostels', '24/7 Warden Supervision', 'Nutritious Meals', 'Power Backup'],
      },
    },
    university: {
      id: '10000000-0000-4000-8000-000000000001',
      name: 'Tribhuvan University',
      slug: 'tribhuvan-university',
      logoUrl:
        'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=300&q=80',
      bannerUrl:
        'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=1400&q=80',
    },
    program: getProg('20000000-0000-4000-8000-000000000010'),
  },
  {
    id: '40000000-0000-4000-8000-000000000014',
    collegeId: '30000000-0000-4000-8000-000000000006',
    programId: '20000000-0000-4000-8000-000000000011',
    seats: 192,
    intakeMonths: ['October', 'November'],
    eligibility: '+2 Science with Physics, Chemistry, and 200-marks Mathematics (minimum C grade in each) + top IOE Entrance Rank.',
    minGpa: 3.2,
    entranceExam: 'IOE Pulchowk CBT Entrance Exam',
    requiredDocuments: [
      'Citizenship / National ID',
      'SEE & +2 Science Transcripts',
      'IOE CBT Entrance Rank Card',
      'Character Certificate & Photo',
    ],
    admissionRequirements: 'Merit rank in IOE Pulchowk Computer-Based Entrance Examination.',
    careerProspects: 'Hydropower & Tunnel Engineer, Structural Engineer, Government Class-III Engineer (Lok Sewa), Infrastructure Consultant.',
    feeStructure: {
      admissionFee: 15000,
      tuitionPerTerm: 47000,
      totalEstimatedFee: 396000,
      otherFees: 5000,
      currency: 'NPR',
      notes: 'Regular merit seats (~NPR 55,000 total); Full-fee constituent seats (~NPR 3,96,000 total).',
    },
    scholarships: [
      {
        id: 'sch-pulchowk-civil',
        title: 'IOE Regular Merit Scholarship (108 Regular Seats)',
        type: 'Government Merit Scholarship',
        criteria: 'Top IOE entrance rank holders receive subsidized regular seats.',
        percentage: 100,
      },
    ],
    college: {
      id: '30000000-0000-4000-8000-000000000006',
      name: 'IOE Pulchowk Campus',
      slug: 'ioe-pulchowk-campus',
      logoUrl:
        'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=300&q=80',
      bannerUrl:
        'https://images.unsplash.com/photo-1581092335397-9583fe92d232?auto=format&fit=crop&w=1400&q=80',
      galleryImages: [
        {
          id: 'pul-img-1',
          url: 'https://images.unsplash.com/photo-1581092335397-9583fe92d232?auto=format&fit=crop&w=900&q=80',
          caption: 'IOE Pulchowk Historic Ananda Niketan & Civil Engineering Block',
        },
        {
          id: 'pul-img-2',
          url: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=900&q=80',
          caption: 'Center for Energy Studies & Hydraulics Testing Laboratory',
        },
      ],
      address: 'Pulchowk, Lalitpur',
      cityName: 'Lalitpur',
      districtName: 'Lalitpur',
      provinceName: 'Bagmati Province',
      contactEmail: 'dean@ioe.edu.np',
      contactPhone: '+977-015521260',
      website: 'https://pcampus.edu.np',
      establishedYear: 1972,
      latitude: 27.6815,
      longitude: 85.3186,
      facilities: ['Center for Energy Studies', 'Structural & Hydraulics Lab', 'LOCUS Robotics Hub', 'IOE Central Library', 'On-Campus Hostel'],
      hostel: {
        isAvailable: true,
        boysAvailable: true,
        girlsAvailable: true,
        capacity: 380,
        monthlyFee: 4500,
        facilities: ['Subsidized Government Hostel', 'High-Speed Campus Wi-Fi', 'Mess & Canteen', 'Basketball & Football Ground'],
      },
    },
    university: {
      id: '10000000-0000-4000-8000-000000000001',
      name: 'Tribhuvan University',
      slug: 'tribhuvan-university',
      logoUrl:
        'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=300&q=80',
      bannerUrl:
        'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=1400&q=80',
    },
    program: getProg('20000000-0000-4000-8000-000000000011'),
  },
  {
    id: '40000000-0000-4000-8000-000000000015',
    collegeId: '30000000-0000-4000-8000-000000000012',
    programId: '20000000-0000-4000-8000-000000000012',
    seats: 96,
    intakeMonths: ['September', 'October'],
    eligibility: '+2 Science with minimum C grade (45% aggregate) in Physics, Chemistry & Mathematics + PoU Entrance.',
    minGpa: 2.4,
    entranceExam: 'Pokhara University Engineering Entrance',
    requiredDocuments: [
      'Citizenship / National ID',
      'SEE & +2 Science Transcripts',
      'PoU Engineering Entrance Score Card',
      'Character Certificate & Photo',
    ],
    admissionRequirements: 'Pass Pokhara University Engineering Entrance + NCIT Counseling.',
    careerProspects: 'NEC Registered Computer Engineer, Software Architect, Network & Cybersecurity Engineer, Embedded Systems Developer.',
    feeStructure: {
      admissionFee: 85000,
      tuitionPerTerm: 98000,
      totalEstimatedFee: 869000,
      otherFees: 10000,
      currency: 'NPR',
    },
    scholarships: [
      {
        id: 'sch-ncit-be',
        title: 'Pokhara University 20% Quota & NCIT Merit Scholarship',
        type: 'Merit & PoU Quota',
        criteria: '20% full tuition scholarship seats allocated via Pokhara University central scholarship exam.',
        percentage: 100,
      },
    ],
    college: {
      id: '30000000-0000-4000-8000-000000000012',
      name: 'Nepal College of Information Technology (NCIT)',
      slug: 'nepal-college-of-information-technology-ncit',
      logoUrl:
        'https://images.unsplash.com/photo-1581092921461-eab62e97a780?auto=format&fit=crop&w=300&q=80',
      bannerUrl:
        'https://images.unsplash.com/photo-1581092921461-eab62e97a780?auto=format&fit=crop&w=1400&q=80',
      galleryImages: [
        {
          id: 'ncit-img-1',
          url: 'https://images.unsplash.com/photo-1581092921461-eab62e97a780?auto=format&fit=crop&w=900&q=80',
          caption: 'NCIT Balkumari Engineering & Computing Block',
        },
        {
          id: 'ncit-img-2',
          url: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=900&q=80',
          caption: 'Microprocessor, Robotics & IoT Systems Lab',
        },
      ],
      address: 'Balkumari, Lalitpur',
      cityName: 'Lalitpur',
      districtName: 'Lalitpur',
      provinceName: 'Bagmati Province',
      contactEmail: 'info@ncit.edu.np',
      contactPhone: '+977-015186354',
      website: 'https://ncit.edu.np',
      establishedYear: 2001,
      latitude: 27.6713,
      longitude: 85.3387,
      facilities: ['Microprocessor & IoT Lab', 'Software Incubation Center', 'Robotics Club', 'Central Engineering Library'],
      hostel: null,
    },
    university: {
      id: '10000000-0000-4000-8000-000000000003',
      name: 'Pokhara University',
      slug: 'pokhara-university',
      logoUrl:
        'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=300&q=80',
      bannerUrl:
        'https://images.unsplash.com/photo-1498243691581-b145c3f54a5a?auto=format&fit=crop&w=1400&q=80',
    },
    program: getProg('20000000-0000-4000-8000-000000000012'),
  },
  {
    id: '40000000-0000-4000-8000-000000000016',
    collegeId: '30000000-0000-4000-8000-000000000013',
    programId: '20000000-0000-4000-8000-000000000013',
    seats: 60,
    intakeMonths: ['February', 'August'],
    eligibility: 'Bachelor degree in any discipline with minimum 45% or 2.0 CGPA + PoU MBA Entrance, GD & Interview.',
    minGpa: 2.5,
    entranceExam: 'PoU Management Admission Test + GD & Interview',
    requiredDocuments: [
      'Citizenship / National ID',
      'Bachelor Degree Transcripts & Provisional Certificate',
      'Work Experience Certificate (for Executive Track)',
      'Passport Size Photograph',
    ],
    admissionRequirements: 'PoU Management Admission Test, Group Discussion & Personal Interview at Apex College.',
    careerProspects: 'Commercial Bank Manager, Corporate Finance Director, Brand Strategist, Management Consultant, Entrepreneur.',
    feeStructure: {
      admissionFee: 65000,
      tuitionPerTerm: 135000,
      totalEstimatedFee: 605000,
      otherFees: 10000,
      currency: 'NPR',
    },
    scholarships: [
      {
        id: 'sch-apex-mba',
        title: 'Apex Graduate Leadership Scholarship',
        type: 'Merit & Entrance Quota',
        criteria: 'Top PoU MBA entrance scorers and corporate fellows.',
        percentage: 100,
      },
    ],
    college: {
      id: '30000000-0000-4000-8000-000000000013',
      name: 'Apex College, Mid-Baneshwor',
      slug: 'apex-college-mid-baneshwor',
      logoUrl:
        'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=300&q=80',
      bannerUrl:
        'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=1400&q=80',
      galleryImages: [
        {
          id: 'apex-img-1',
          url: 'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=900&q=80',
          caption: 'Apex College Mid-Baneshwor Graduate Business Block',
        },
        {
          id: 'apex-img-2',
          url: 'https://images.unsplash.com/photo-1577962917302-cd874c4e31d2?auto=format&fit=crop&w=900&q=80',
          caption: 'MBA Case Method Amphitheatre & Executive Hall',
        },
      ],
      address: 'Devkota Sadak, Mid-Baneshwor, Kathmandu',
      cityName: 'Kathmandu',
      districtName: 'Kathmandu',
      provinceName: 'Bagmati Province',
      contactEmail: 'admissions@apexcollege.edu.np',
      contactPhone: '+977-014478841',
      website: 'https://apexcollege.edu.np',
      establishedYear: 2000,
      latitude: 27.6976,
      longitude: 85.3398,
      facilities: ['Case Method Amphitheatre', 'Business Research Center', 'Career Placement & Alumni Cell', 'Verified Partner Hostels'],
      hostel: {
        isAvailable: true,
        boysAvailable: true,
        girlsAvailable: true,
        capacity: 100,
        monthlyFee: 14000,
        facilities: ['Verified Baneshwor Partner Hostels', 'Fiber Internet', 'Study Desks', 'Hygienic Dining'],
      },
    },
    university: {
      id: '10000000-0000-4000-8000-000000000003',
      name: 'Pokhara University',
      slug: 'pokhara-university',
      logoUrl:
        'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=300&q=80',
      bannerUrl:
        'https://images.unsplash.com/photo-1498243691581-b145c3f54a5a?auto=format&fit=crop&w=1400&q=80',
    },
    program: getProg('20000000-0000-4000-8000-000000000013'),
  },
  {
    id: '40000000-0000-4000-8000-000000000017',
    collegeId: '30000000-0000-4000-8000-000000000014',
    programId: '20000000-0000-4000-8000-000000000014',
    seats: 165,
    intakeMonths: ['November', 'December'],
    eligibility: '+2 Science with Biology, Chemistry, Physics & English (minimum 50% aggregate or C+ grade) + AFU Entrance Merit.',
    minGpa: 2.8,
    entranceExam: 'AFU Rampur BSc Ag Entrance Exam',
    requiredDocuments: [
      'Citizenship / National ID',
      'SEE & +2 Science (Bio) Transcripts',
      'AFU Competitive Entrance Rank Card',
      'Character Certificate & Photo',
    ],
    admissionRequirements: 'Merit rank in AFU Rampur BSc Agriculture Competitive Entrance.',
    careerProspects: 'Agriculture Extension Officer (Lok Sewa), Agronomist, Plant Breeder, Agribusiness Manager, International Development Specialist.',
    feeStructure: {
      admissionFee: 18000,
      tuitionPerTerm: 22000,
      totalEstimatedFee: 194000,
      otherFees: 5000,
      currency: 'NPR',
      notes: 'Subsidized national agricultural university fee structure.',
    },
    scholarships: [
      {
        id: 'sch-afu-ag',
        title: 'AFU Provincial & Merit Full Scholarship',
        type: 'Government Merit & Provincial Quota',
        criteria: 'Merit seats and all 7 provincial quota scholarships.',
        percentage: 100,
      },
    ],
    college: {
      id: '30000000-0000-4000-8000-000000000014',
      name: 'AFU Central Faculty of Agriculture, Rampur',
      slug: 'afu-central-campus-rampur',
      logoUrl:
        'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=300&q=80',
      bannerUrl:
        'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=1400&q=80',
      galleryImages: [
        {
          id: 'afu-img-1',
          url: 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=900&q=80',
          caption: 'AFU Rampur Central Agronomy & Horticulture Research Farm',
        },
        {
          id: 'afu-img-2',
          url: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=900&q=80',
          caption: 'Plant Breeding, Soil Science & Biotechnology Laboratory',
        },
      ],
      address: 'Rampur, Bharatpur, Chitwan',
      cityName: 'Bharatpur',
      districtName: 'Chitwan',
      provinceName: 'Bagmati Province',
      contactEmail: 'foa@afu.edu.np',
      contactPhone: '+977-056591141',
      website: 'https://afu.edu.np',
      establishedYear: 1972,
      latitude: 27.6495,
      longitude: 84.3518,
      facilities: ['Agronomy Research Farm', 'Plant Breeding & Genetics Lab', 'Soil Testing Center', 'On-Campus Hostels'],
      hostel: {
        isAvailable: true,
        boysAvailable: true,
        girlsAvailable: true,
        capacity: 500,
        monthlyFee: 3500,
        facilities: ['On-Campus Rampur Dormitories', 'Research Farm Access', 'Sports Complex', 'Student Mess'],
      },
    },
    university: {
      id: '10000000-0000-4000-8000-000000000007',
      name: 'Agriculture and Forestry University',
      slug: 'agriculture-and-forestry-university',
      logoUrl:
        'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=300&q=80',
      bannerUrl:
        'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=1400&q=80',
    },
    program: getProg('20000000-0000-4000-8000-000000000014'),
  },
];

export const FALLBACK_UNIVERSITIES = [
  {
    id: '10000000-0000-4000-8000-000000000001',
    name: 'Tribhuvan University',
    slug: 'tribhuvan-university',
    logoUrl:
      'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=300&q=80',
    bannerUrl:
      'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=1400&q=80',
    galleryImages: [
      {
        id: 'tu-img-1',
        url: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=900&q=80',
        caption: 'Tribhuvan University Central Campus, Kirtipur',
      },
      {
        id: 'tu-img-2',
        url: 'https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=900&q=80',
        caption: 'Tribhuvan University Central Library (TUCL)',
      },
      {
        id: 'tu-img-3',
        url: 'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=900&q=80',
        caption: 'Institute of Science & Technology (IOST) Dean Complex',
      },
      {
        id: 'tu-img-4',
        url: 'https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=900&q=80',
        caption: 'Annual Convocation & Academic Senate Grounds',
      },
    ],
    establishedYear: 1959,
    address: 'Kirtipur, Kathmandu, Bagmati Province',
    website: 'https://tu.edu.np',
    contactEmail: 'registrar@tu.edu.np',
    contactPhone: '+977-014330433',
    description:
      'Tribhuvan University (TU), established in 1959 in Kirtipur, is the oldest and largest national university of Nepal. Through IOST, IOE, IOM, FoM, and FoHSS, TU governs 62 constituent campuses and over 1,080 affiliated colleges nationwide.',
    programCount: 7,
    collegeCount: 8,
  },
  {
    id: '10000000-0000-4000-8000-000000000002',
    name: 'Kathmandu University',
    slug: 'kathmandu-university',
    logoUrl:
      'https://images.unsplash.com/photo-1592280771190-3e2e4d571952?auto=format&fit=crop&w=300&q=80',
    bannerUrl:
      'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1400&q=80',
    galleryImages: [
      {
        id: 'ku-img-1',
        url: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=900&q=80',
        caption: 'Kathmandu University Central Administrative Block, Dhulikhel',
      },
      {
        id: 'ku-img-2',
        url: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=900&q=80',
        caption: 'School of Engineering & Technology Innovation Complex',
      },
      {
        id: 'ku-img-3',
        url: 'https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=900&q=80',
        caption: 'KU Central Academic Library & Digital Archives',
      },
      {
        id: 'ku-img-4',
        url: 'https://images.unsplash.com/photo-1592280771190-3e2e4d571952?auto=format&fit=crop&w=900&q=80',
        caption: 'Saraswati Temple & Outdoor Amphitheatre',
      },
    ],
    establishedYear: 1991,
    address: 'Dhulikhel, Kavrepalanchok, Bagmati Province',
    website: 'https://ku.edu.np',
    contactEmail: 'info@ku.edu.np',
    contactPhone: '+977-011415100',
    description:
      'Kathmandu University (KU), established in 1991 in Dhulikhel, is an autonomous, not-for-profit public institution known for academic excellence in Engineering, Science, Management, and Medical Sciences.',
    programCount: 1,
    collegeCount: 1,
  },
  {
    id: '10000000-0000-4000-8000-000000000003',
    name: 'Pokhara University',
    slug: 'pokhara-university',
    logoUrl:
      'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=300&q=80',
    bannerUrl:
      'https://images.unsplash.com/photo-1498243691581-b145c3f54a5a?auto=format&fit=crop&w=1400&q=80',
    galleryImages: [
      {
        id: 'pou-img-1',
        url: 'https://images.unsplash.com/photo-1498243691581-b145c3f54a5a?auto=format&fit=crop&w=900&q=80',
        caption: 'Pokhara University Central Complex, Lekhnath (Khudi)',
      },
      {
        id: 'pou-img-2',
        url: 'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=900&q=80',
        caption: 'Faculty of Management Studies Seminar Hall',
      },
      {
        id: 'pou-img-3',
        url: 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=900&q=80',
        caption: 'School of Engineering & Allied Sciences Research Wing',
      },
      {
        id: 'pou-img-4',
        url: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=900&q=80',
        caption: 'Annapurna Range View Campus Plaza',
      },
    ],
    establishedYear: 1997,
    address: 'Pokhara-30, Khudi, Dhungepatan, Kaski',
    website: 'https://pu.edu.np',
    contactEmail: 'info@pu.edu.np',
    contactPhone: '+977-061504046',
    description:
      'Pokhara University (PoU), established in 1997 in the scenic valley of Pokhara, is a premier university for Management (BBA/MBA), Engineering (BE Computer/Civil), and Health Sciences.',
    programCount: 3,
    collegeCount: 3,
  },
  {
    id: '10000000-0000-4000-8000-000000000004',
    name: 'Purbanchal University',
    slug: 'purbanchal-university',
    logoUrl:
      'https://images.unsplash.com/photo-1519452635265-7b1fbfd1e4e0?auto=format&fit=crop&w=300&q=80',
    bannerUrl:
      'https://images.unsplash.com/photo-1564981797816-1043664bf78d?auto=format&fit=crop&w=1400&q=80',
    galleryImages: [
      {
        id: 'pu-img-1',
        url: 'https://images.unsplash.com/photo-1564981797816-1043664bf78d?auto=format&fit=crop&w=900&q=80',
        caption: 'Purbanchal University Gothgaun & Biratnagar Campus',
      },
      {
        id: 'pu-img-2',
        url: 'https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=900&q=80',
        caption: 'Faculty of Science & Technology Computing Center',
      },
      {
        id: 'pu-img-3',
        url: 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?auto=format&fit=crop&w=900&q=80',
        caption: 'University Central Examination & Academic Library',
      },
      {
        id: 'pu-img-4',
        url: 'https://images.unsplash.com/photo-1519452635265-7b1fbfd1e4e0?auto=format&fit=crop&w=900&q=80',
        caption: 'Eastern Nepal Academic Innovation Hub',
      },
    ],
    establishedYear: 1993,
    address: 'Biratnagar, Morang, Koshi Province',
    website: 'https://purbuniv.edu.np',
    contactEmail: 'info@purbuniv.edu.np',
    contactPhone: '+977-021463700',
    description:
      'Purbanchal University (PU), headquartered in Biratnagar, Koshi Province, pioneers IT, Engineering, Management, and Applied Sciences programs across Nepal.',
    programCount: 2,
    collegeCount: 1,
  },
  {
    id: '10000000-0000-4000-8000-000000000005',
    name: 'Far-Western University',
    slug: 'far-western-university',
    logoUrl:
      'https://images.unsplash.com/photo-1541829070764-84a7d30dd3f3?auto=format&fit=crop&w=300&q=80',
    bannerUrl:
      'https://images.unsplash.com/photo-1541829070764-84a7d30dd3f3?auto=format&fit=crop&w=1400&q=80',
    galleryImages: [
      {
        id: 'fwu-img-1',
        url: 'https://images.unsplash.com/photo-1541829070764-84a7d30dd3f3?auto=format&fit=crop&w=900&q=80',
        caption: 'Far-Western University Central Campus, Mahendranagar',
      },
    ],
    establishedYear: 2010,
    address: 'Bhimdatta, Mahendranagar, Kanchanpur, Sudurpashchim Province',
    website: 'https://fwu.edu.np',
    contactEmail: 'info@fwu.edu.np',
    contactPhone: '+977-099520729',
    description:
      'Far-Western University (FWU), established in 2010 in Mahendranagar, Kanchanpur, serves Sudurpashchim Province with constituent campuses offering CSIT, BBA, Civil Engineering, and Agriculture degrees.',
    programCount: 1,
    collegeCount: 1,
  },
  {
    id: '10000000-0000-4000-8000-000000000006',
    name: 'Mid-West University',
    slug: 'mid-west-university',
    logoUrl:
      'https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=300&q=80',
    bannerUrl:
      'https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=1400&q=80',
    galleryImages: [
      {
        id: 'mwu-img-1',
        url: 'https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=900&q=80',
        caption: 'Mid-West University Central Campus, Birendranagar, Surkhet',
      },
    ],
    establishedYear: 2010,
    address: 'Birendranagar, Surkhet, Karnali Province',
    website: 'https://mwu.edu.np',
    contactEmail: 'info@mwu.edu.np',
    contactPhone: '+977-083524681',
    description:
      'Mid-West University (MWU), established in 2010 in Birendranagar, Surkhet, is an autonomous public university in Karnali Province offering Hydropower Engineering, Civil Engineering, BBA, MBA, and IT programs.',
    programCount: 1,
    collegeCount: 1,
  },
  {
    id: '10000000-0000-4000-8000-000000000007',
    name: 'Agriculture and Forestry University',
    slug: 'agriculture-and-forestry-university',
    logoUrl:
      'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=300&q=80',
    bannerUrl:
      'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=1400&q=80',
    galleryImages: [
      {
        id: 'afu-uni-img-1',
        url: 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=900&q=80',
        caption: 'AFU Central Campus & Experimental Research Farm, Rampur, Chitwan',
      },
    ],
    establishedYear: 2010,
    address: 'Rampur, Bharatpur, Chitwan, Bagmati Province',
    website: 'https://afu.edu.np',
    contactEmail: 'info@afu.edu.np',
    contactPhone: '+977-056591141',
    description:
      'Agriculture and Forestry University (AFU), founded in 2010 in Rampur, Chitwan, is Nepal’s premier technical university dedicated to Agricultural Sciences (BSc Ag), Veterinary Medicine (BVSc & AH), and Forestry.',
    programCount: 1,
    collegeCount: 1,
  },
  {
    id: '10000000-0000-4000-8000-000000000008',
    name: 'Lumbini Buddhist University',
    slug: 'lumbini-buddhist-university',
    logoUrl:
      'https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=300&q=80',
    bannerUrl:
      'https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1400&q=80',
    galleryImages: [
      {
        id: 'lbu-img-1',
        url: 'https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=900&q=80',
        caption: 'Lumbini Buddhist University Academic Complex, Rupandehi',
      },
    ],
    establishedYear: 2005,
    address: 'Lumbini Sanskritik / Tilottama, Rupandehi, Lumbini Province',
    website: 'https://lbu.edu.np',
    contactEmail: 'info@lbu.edu.np',
    contactPhone: '+977-071580152',
    description:
      'Lumbini Buddhist University (LBU), established in 2005 in Lumbini, Rupandehi, offers specialized Bachelor, Master, and PhD programs in Buddhist Studies, Sustainable Tourism, Hospitality, Heritage, and Development Law.',
    programCount: 1,
    collegeCount: 1,
  },
];

export function formatNpr(amount?: number | null): string {
  if (amount === undefined || amount === null) return 'Contact College';
  return `NPR ${Number(amount).toLocaleString('en-IN')}`;
}

export interface UniversityItem {
  id: string;
  name: string;
  slug: string;
  logoUrl: string;
  bannerUrl: string;
  galleryImages: { id: string; url: string; caption: string }[];
  establishedYear: number;
  address: string;
  website: string;
  contactEmail: string;
  contactPhone: string;
  description: string;
  programCount: number;
  collegeCount: number;
}

const DEFAULT_UNI_LOGO =
  'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=300&q=80';
const DEFAULT_UNI_BANNER =
  'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=1400&q=80';

export function normalizeUniversity(raw: any): UniversityItem {
  return {...raw, galleryImages: raw.galleryImages || [], programCount:raw.programCount ?? raw.programs?.length ?? 0,
    collegeCount:raw.collegeCount ?? raw.affiliatedColleges?.length ?? 0};
}

export async function fetchRealtimeUniversities(): Promise<UniversityItem[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/universities?limit=50`, {
      cache: 'no-store',
    });
    if (!res.ok) throw new Error('Failed to fetch universities');
    const json = await res.json();
    if (Array.isArray(json.data)) {
      return json.data.map(normalizeUniversity);
    }
  } catch {
    // Fallback when API server is unreachable
  }
  return [];
}

export async function fetchRealtimeUniversityDetail(slugOrId: string): Promise<{
  university: UniversityItem;
  programs: ProgramItem[];
  affiliatedColleges: {
    id: string;
    name: string;
    slug: string;
    logoUrl: string;
    bannerUrl: string;
    address: string;
    establishedYear: number;
    offeringCount: number;
  }[];
}> {
  const res = await fetch(API_BASE_URL+'/universities/'+encodeURIComponent(slugOrId),{ cache:'no-store' });
  if (res.status === 404) { const {notFound} = await import('next/navigation'); notFound(); }
  if (!res.ok) throw new Error('University directory unavailable');
  const data = await res.json();
  return {university:normalizeUniversity(data), programs:data.programs || [], affiliatedColleges:data.affiliatedColleges || []};
}

export async function fetchRealtimeColleges() {
  try {
    const res = await fetch(`${API_BASE_URL}/colleges?limit=50`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json.data)) {
        return json.data.map((c: any) => ({
          id: c.id,
          name: c.name,
          slug: c.slug,
          logoUrl: c.logoUrl || DEFAULT_UNI_LOGO,
          bannerUrl: c.bannerUrl || DEFAULT_UNI_BANNER,
          galleryImages:
            Array.isArray(c.galleryImages) && c.galleryImages.length > 0
              ? c.galleryImages
              : Array.isArray(c.images) && c.images.length > 0
                ? c.images
                : [
                    {
                      id: `${c.id}-img-1`,
                      url: c.bannerUrl || DEFAULT_UNI_BANNER,
                      caption: `${c.name} Campus`,
                    },
                  ],
          address: c.address || 'Kathmandu',
          cityName: c.cityName || 'Kathmandu',
          districtName: c.districtName || 'Kathmandu',
          provinceName: c.provinceName || 'Bagmati Province',
          contactEmail: c.contactEmail || 'info@college.edu.np',
          contactPhone: c.contactPhone || '+977-014000000',
          website: c.website || 'https://collegenepal.edu.np',
          establishedYear: c.establishedYear || 1995,
          latitude: c.latitude ?? null,
          longitude: c.longitude ?? null,
          facilities: c.facilities || [],
          accreditations: Array.isArray(c.accreditations) ? c.accreditations : ['UGC Nepal'],
          reviewSummary: c.reviewSummary || { count: 0, averageOverall: 0 },
          hostel: c.hostel || null,
          university: {
            id: c.universityId,
            name: c.universityName || 'Affiliated University',
            slug: c.universitySlug || 'tribhuvan-university',
          },
          offeringsCount: typeof c.offeringCount === 'number' ? c.offeringCount : (c.offerings?.length ?? 0),
        }));
      }
    }
  } catch {
    // Fallback below
  }

  return Array.from(
    new Map(
      FALLBACK_OFFERINGS.map((o) => [
        o.college.id,
        {
          ...o.college,
          university: o.university,
          offeringsCount: FALLBACK_OFFERINGS.filter((x) => x.college.id === o.college.id).length,
        },
      ]),
    ).values(),
  );
}

export function normalizeOffering(raw: any): OfferingItem {
  const col = raw?.college || {};
  const uni = raw?.university || {};
  const prog = raw?.program || {};
  return {
    id: raw.id,
    collegeId: raw.collegeId || col.id,
    programId: raw.programId || prog.id,
    seats: raw.seats ?? 0,
    intakeMonths: Array.isArray(raw.intakeMonths) ? raw.intakeMonths : [],
    eligibility: raw.eligibility || prog.baseEligibility || '',
    minGpa: raw.minGpa ?? 0,
    entranceExam: raw.entranceExam || '',
    requiredDocuments:
      Array.isArray(raw.requiredDocuments) && raw.requiredDocuments.length > 0
        ? raw.requiredDocuments
        : [],
    admissionRequirements:
      raw.admissionRequirements || '',
    careerProspects:
      raw.careerProspects || prog.careerProspects || '',
    feeStructure: {
      admissionFee: raw.feeStructure?.admissionFee ?? 0,
      tuitionPerTerm: raw.feeStructure?.tuitionPerTerm ?? 0,
      totalEstimatedFee: raw.feeStructure?.totalEstimatedFee ?? 0,
      otherFees: raw.feeStructure?.otherFees ?? 0,
      currency: raw.feeStructure?.currency || 'NPR',
      notes: raw.feeStructure?.notes || undefined,
    },
    scholarships: Array.isArray(raw.scholarships)
      ? raw.scholarships
      : [],
    college: {
      id: col.id,
      name: col.name || 'Affiliated College',
      slug: col.slug || col.id,
      logoUrl: col.logoUrl || DEFAULT_UNI_LOGO,
      bannerUrl: col.bannerUrl || DEFAULT_UNI_BANNER,
      galleryImages:
        Array.isArray(col.galleryImages) && col.galleryImages.length > 0
          ? col.galleryImages
          : Array.isArray(col.images) && col.images.length > 0
            ? col.images
            : [],
      address: col.address || '',
      cityName: col.cityName || '',
      districtName: col.districtName || '',
      provinceName: col.provinceName || '',
      contactEmail: col.contactEmail || '',
      contactPhone: col.contactPhone || '',
      website: col.website || '',
      establishedYear: col.establishedYear || 0,
      latitude: col.latitude ?? undefined,
      longitude: col.longitude ?? undefined,
      facilities: Array.isArray(col.facilities) ? col.facilities : [],
      accreditations: Array.isArray(col.accreditations)
        ? col.accreditations
        : [],
      reviewSummary: col.reviewSummary || { count: 0, averageOverall: 0 },
      hostel: col.hostel ?? null,
    },
    university: {
      id: uni.id || prog.universityId,
      name: uni.name || prog.universityName || '',
      slug: uni.slug || prog.universitySlug || '',
      logoUrl: uni.logoUrl || DEFAULT_UNI_LOGO,
      bannerUrl: uni.bannerUrl || DEFAULT_UNI_BANNER,
    },
    program: {
      id: prog.id,
      universityId: prog.universityId || uni.id,
      universityName: prog.universityName || uni.name || '',
      universitySlug: prog.universitySlug || uni.slug || '',
      name: prog.name,
      code: prog.code,
      slug: prog.slug,
      levelName: prog.levelName || 'Bachelor',
      structureType: prog.structureType || 'SEMESTER',
      durationUnits: prog.durationUnits ?? 0,
      durationYears: prog.durationYears ?? 0,
      totalCreditHours: prog.totalCreditHours ?? 0,
      description: prog.description || '',
      careerProspects: prog.careerProspects || '',
      baseEligibility: prog.baseEligibility || '',
      accreditationBody: prog.accreditationBody ?? null,
      eligibleStreams: Array.isArray(prog.eligibleStreams)
        ? prog.eligibleStreams
        : ['Science', 'Management', 'Humanities'],
      syllabus:
        Array.isArray(prog.syllabus) && prog.syllabus.length > 0
          ? prog.syllabus
          : [],
    },
  };
}


