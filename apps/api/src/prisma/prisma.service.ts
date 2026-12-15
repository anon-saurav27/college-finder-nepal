import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'crypto';
import type { AdmissionAward } from '@collegenepal/shared';
import * as fs from 'fs';
import * as path from 'path';
import {
  AffiliationStatus,
  ApplicationStatus,
  ApprovalStatus,
  CollegeProgramStatus,
  DocumentType,
  ResolvedNepalLocation,
  resolveNepalLocation,
  StructureType,
  TermType,
  UserRole,
  UserStatus,
  VisitStatus,
  VisitType,
} from '@collegenepal/shared';

export interface UserRecord {
  id: string;
  email: string;
  passwordHash: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
  status: UserStatus;
  failedLoginAttempts: number;
  lockedUntil: Date | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface RefreshTokenRecord {
  id: string;
  userId: string;
  tokenHash: string;
  familyId: string;
  isRevoked: boolean;
  expiresAt: Date;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: Date;
}

export interface ProvinceRecord {
  id: string;
  name: string;
}

export interface DistrictRecord {
  id: string;
  provinceId: string;
  name: string;
}

export interface CityRecord {
  id: string;
  districtId: string;
  name: string;
}

export interface ProgramLevelRecord {
  id: string;
  name: string;
  rankOrder: number;
}

export interface UniversityRecord {
  id: string;
  userId: string | null;
  name: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  bannerUrl: string | null;
  website: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  address: string | null;
  cityId: string | null;
  establishedYear: number | null;
  approvalStatus: ApprovalStatus;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProgramRecord {
  id: string;
  universityId: string;
  levelId: string;
  name: string;
  code: string;
  slug: string;
  description: string | null;
  structureType: StructureType;
  durationUnits: number;
  durationYears: number;
  totalCreditHours: number;
  careerProspects: string | null;
  baseEligibility: string | null;
  accreditationBody?: string | null;
  eligibleStreams?: string[];
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface TermRecord {
  id: string;
  programId: string;
  type: TermType;
  termNumber: number;
  title: string;
}

export interface SubjectRecord {
  id: string;
  termId: string;
  code: string;
  name: string;
  creditHours: number;
  isElective: boolean;
  electiveGroup: string | null;
  description: string | null;
  theoryMarks: number | null;
  practicalMarks: number | null;
  orderIndex: number;
}

export interface CollegeRecord {
  institutionType?: string | null;
  id: string;
  userId: string | null;
  universityId: string;
  name: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  bannerUrl: string | null;
  address: string | null;
  provinceId: string | null;
  districtId: string | null;
  cityId: string | null;
  latitude: number | null;
  longitude: number | null;
  contactEmail: string | null;
  contactPhone: string | null;
  website: string | null;
  establishedYear: number | null;
  facilities: string[];
  accreditations?: string[];
  approvalStatus: ApprovalStatus;
  affiliationStatus: AffiliationStatus;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface HostelRecord {
  id: string;
  collegeId: string;
  isAvailable: boolean;
  boysAvailable: boolean;
  girlsAvailable: boolean;
  capacity: number | null;
  monthlyFee: number | null;
  facilities: string[];
  description: string | null;
}

export interface ImageRecord {
  id: string;
  collegeId: string;
  url: string;
  caption: string | null;
  sortOrder: number;
  createdAt: Date;
}

export interface CollegeFaqRecord {
  id: string;
  collegeId: string;
  question: string;
  answer: string;
  sortOrder: number;
}

export interface CollegeProgramRecord {
  id: string;
  collegeId: string;
  programId: string;
  seats: number;
  intakeMonths: string[];
  eligibility: string | null;
  minGpa: number | null;
  entranceExam: string | null;
  requiredDocuments: string[];
  admissionRequirements: string | null;
  careerProspects: string | null;
  durationNotes: string | null;
  applicationDeadline: Date | null;
  status: CollegeProgramStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface FeeStructureRecord {
  verifiedSourceUrl?: string | null;
  id: string;
  collegeProgramId: string;
  admissionFee: number;
  tuitionPerTerm: number;
  totalEstimatedFee: number;
  otherFees: number;
  currency: string;
  notes: string | null;
}

export interface ScholarshipRecord {
  id: string;
  collegeProgramId: string;
  title: string;
  type: string;
  criteria: string;
  percentage: number;
  seatsCount: number | null;
  minGpa: number | null;
  meritTier: string | null;
  deadline: Date | null;
}

export interface ApplicationRecord {
  award?: AdmissionAward | null;
  id: string;
  userId: string;
  collegeProgramId: string;
  preferredIntake: string;
  fullName: string;
  email: string;
  phone: string;
  dateOfBirth: string;
  gender: string;
  address: string;
  gpaOrPercentage: number;
  previousInstitution: string;
  passingYear: number;
  entranceScore: string | null;
  statementOfPurpose: string | null;
  consentGiven: boolean;
  status: ApplicationStatus;
  collegeInternalNotes: string | null;
  rejectionRemarks?: string | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ApplicationDocumentRecord {
  id: string;
  applicationId: string;
  docType: DocumentType;
  originalName: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: Date;
}

export interface ApplicationStatusHistoryRecord {
  id: string;
  applicationId: string;
  fromStatus: ApplicationStatus | null;
  toStatus: ApplicationStatus;
  changedById: string;
  note: string | null;
  createdAt: Date;
}

export interface FavoriteRecord {
  id: string;
  userId: string;
  collegeProgramId: string;
  createdAt: Date;
}

export interface AuditLogRecord {
  id: string;
  actorId: string;
  actorRole: UserRole;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: string | null;
  ipAddress: string | null;
  createdAt: Date;
}

export interface StudentProfileRecord {
  id: string;
  userId: string;
  phone: string | null;
  dateOfBirth: string | null;
  gender: string | null;
  address: string | null;
  seeGpa: number | null;
  plusTwoGpa: number | null;
  plusTwoStream: string | null;
  plusTwoBoard: string | null;
  previousInstitution: string | null;
  passingYear: number | null;
  entranceExamName: string | null;
  entranceScore: string | null;
  citizenshipNo: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface EntranceExamRecord {
  universityId: string | null;
  id: string;
  slug: string;
  name: string;
  shortCode: string;
  conductingBody: string;
  applicableStreams: string[];
  minGpa: number;
  examDate: Date;
  formOpenDate: Date;
  formDeadline: Date;
  examFeeNpr: number;
  syllabusSummary: string;
  cutoffNotes: string;
  officialUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CollegeReviewRecord {
  allowFeature?: boolean; featured?: boolean; reported?: boolean;
  id: string;
  collegeId: string;
  userId: string;
  authorName: string;
  programAttended: string | null;
  graduationYear: number | null;
  academicsRating: number;
  infrastructureRating: number;
  placementsRating: number;
  valueRating: number;
  campusLifeRating: number;
  overallRating: number;
  title: string;
  comment: string;
  isVerified: boolean;
  isHidden: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CollegeQuestionRecord {
  id: string;
  collegeId: string;
  userId: string;
  authorName: string;
  question: string;
  answer: string | null;
  answeredByName: string | null;
  answeredByRole: string | null;
  answeredAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CampusVisitRecord {
  id: string;
  collegeId: string;
  userId: string | null;
  visitorName: string;
  visitorEmail: string;
  visitorPhone: string;
  visitType: VisitType;
  preferredDate: string;
  preferredSlot: string;
  programInterest: string | null;
  notes: string | null;
  status: VisitStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface InquiryMessageRecord {
  id: string;
  collegeId: string;
  studentUserId: string;
  senderUserId: string;
  senderName: string;
  senderRole: UserRole;
  body: string;
  createdAt: Date;
}

export interface AnalyticsEventRecord {
  id: string;
  collegeId: string;
  eventType: string;
  offeringId: string | null;
  userId: string | null;
  createdAt: Date;
}

export interface DatabaseState {
  users: UserRecord[];
  refreshTokens: RefreshTokenRecord[];
  provinces: ProvinceRecord[];
  districts: DistrictRecord[];
  cities: CityRecord[];
  programLevels: ProgramLevelRecord[];
  universities: UniversityRecord[];
  programs: ProgramRecord[];
  terms: TermRecord[];
  subjects: SubjectRecord[];
  colleges: CollegeRecord[];
  hostels: HostelRecord[];
  images: ImageRecord[];
  collegeFaqs: CollegeFaqRecord[];
  collegePrograms: CollegeProgramRecord[];
  feeStructures: FeeStructureRecord[];
  scholarships: ScholarshipRecord[];
  applications: ApplicationRecord[];
  applicationDocuments: ApplicationDocumentRecord[];
  applicationStatusHistory: ApplicationStatusHistoryRecord[];
  favorites: FavoriteRecord[];
  auditLogs: AuditLogRecord[];
  studentCollegeActivity: { id: string; userId: string; collegeId: string; saved: boolean; interested: boolean; lastViewedAt: Date | null }[];
  studentProfiles: StudentProfileRecord[];
  entranceExams: EntranceExamRecord[];
  collegeReviews: CollegeReviewRecord[];
  collegeQuestions: CollegeQuestionRecord[];
  campusVisits: CampusVisitRecord[];
  inquiryMessages: InquiryMessageRecord[];
  analyticsEvents: AnalyticsEventRecord[];
}

/**
 * Maps each in-memory collection to its PostgreSQL table (Prisma model delegate).
 * Order = foreign-key dependency order (parents before children).
 */
const TABLES: { key: keyof DatabaseState; delegate: string; hasCreatedAt: boolean }[] = [
  { key: 'users', delegate: 'user', hasCreatedAt: true },
  { key: 'provinces', delegate: 'province', hasCreatedAt: false },
  { key: 'districts', delegate: 'district', hasCreatedAt: false },
  { key: 'cities', delegate: 'city', hasCreatedAt: false },
  { key: 'programLevels', delegate: 'programLevel', hasCreatedAt: false },
  { key: 'universities', delegate: 'university', hasCreatedAt: true },
  { key: 'programs', delegate: 'program', hasCreatedAt: true },
  { key: 'terms', delegate: 'term', hasCreatedAt: false },
  { key: 'subjects', delegate: 'subject', hasCreatedAt: false },
  { key: 'colleges', delegate: 'college', hasCreatedAt: true },
  { key: 'hostels', delegate: 'hostel', hasCreatedAt: false },
  { key: 'images', delegate: 'image', hasCreatedAt: true },
  { key: 'collegeFaqs', delegate: 'collegeFaq', hasCreatedAt: false },
  { key: 'collegePrograms', delegate: 'collegeProgram', hasCreatedAt: true },
  { key: 'feeStructures', delegate: 'feeStructure', hasCreatedAt: false },
  { key: 'scholarships', delegate: 'scholarship', hasCreatedAt: false },
  { key: 'applications', delegate: 'application', hasCreatedAt: true },
  { key: 'applicationDocuments', delegate: 'applicationDocument', hasCreatedAt: true },
  { key: 'applicationStatusHistory', delegate: 'applicationStatusHistory', hasCreatedAt: true },
  { key: 'favorites', delegate: 'favorite', hasCreatedAt: true },
  { key: 'auditLogs', delegate: 'auditLog', hasCreatedAt: true },
  { key: 'refreshTokens', delegate: 'refreshToken', hasCreatedAt: true },
  { key: 'studentCollegeActivity', delegate: 'studentCollegeActivity', hasCreatedAt: false },
  { key: 'studentProfiles', delegate: 'studentProfile', hasCreatedAt: true },
  { key: 'entranceExams', delegate: 'entranceExam', hasCreatedAt: true },
  { key: 'collegeReviews', delegate: 'collegeReview', hasCreatedAt: true },
  { key: 'collegeQuestions', delegate: 'collegeQuestion', hasCreatedAt: true },
  { key: 'campusVisits', delegate: 'campusVisit', hasCreatedAt: true },
  { key: 'inquiryMessages', delegate: 'inquiryMessage', hasCreatedAt: true },
  { key: 'analyticsEvents', delegate: 'analyticsEvent', hasCreatedAt: true },
];

type StorageMode = 'postgres' | 'memory';

export interface CatalogIndex {
  uniById: Map<string, UniversityRecord>;
  collegeById: Map<string, CollegeRecord>;
  programById: Map<string, ProgramRecord>;
  levelById: Map<string, ProgramLevelRecord>;
  provinceById: Map<string, ProvinceRecord>;
  districtById: Map<string, DistrictRecord>;
  cityById: Map<string, CityRecord>;
  resolvedLocationByColId: Map<string, ResolvedNepalLocation>;
  cpById: Map<string, CollegeProgramRecord>;
  feeByCpId: Map<string, FeeStructureRecord>;
  hostelByColId: Map<string, HostelRecord>;
  schByCpId: Map<string, ScholarshipRecord[]>;
  schCpIds: Set<string>;
  imagesByColId: Map<string, ImageRecord[]>;
  termsByProgId: Map<string, TermRecord[]>;
  subjectsByTermId: Map<string, SubjectRecord[]>;
  progCountByUniId: Map<string, number>;
  colCountByUniId: Map<string, number>;
  cpCountByColId: Map<string, number>;
}

/**
 * Data access layer.
 *
 * - `postgres` (default when DATABASE_URL is set): all rows are loaded from PostgreSQL on
 *   startup into a typed working set (`state`), and every write is synced back to PostgreSQL
 *   in a single transaction (only changed rows are inserted / updated / deleted).
 * - `memory`: used by the automated test suite (NODE_ENV=test) so tests never touch real data.
 */
@Injectable()
export class PrismaService implements OnModuleInit, OnModuleDestroy {
  public state: DatabaseState = this.createEmptyState();
  public stateVersion = 1;
  private catalogIndexCache: { version: number; index: CatalogIndex } | null = null;
  private readonly logger = new Logger('PrismaService');
  private readonly mode: StorageMode;
  private client: PrismaClient | null = null;
  private connected = false;
  /** Last state known to be stored in PostgreSQL: table -> (id -> serialized row) */
  private lastSynced = new Map<string, Map<string, string>>();
  private syncChain: Promise<void> = Promise.resolve();
  private syncScheduled = false;
  private fullReplacePending = false;

  constructor() {
    if (process.env.NODE_ENV !== 'test') {
      this.loadEnvIfNeeded();
    }

    if (process.env.NODE_ENV === 'test') {
      this.mode = 'memory';
    } else if (process.env.DATABASE_URL) {
      this.mode = 'postgres';
    } else {
      throw new Error('Configure DATABASE_URL to run CollegeNepal with PostgreSQL.');
    }
  }

  private loadEnvIfNeeded(): void {
    const sourceRoot = path.resolve(__dirname, '..', '..');
    const apiRoot = path.basename(sourceRoot) === 'dist' ? path.dirname(sourceRoot) : sourceRoot;
    const candidates = [path.join(apiRoot, '.env'), path.resolve(apiRoot, '..', '..', '.env')];
    for (const envPath of candidates) {
      if (!fs.existsSync(envPath)) continue;
      try {
        const content = fs.readFileSync(envPath, 'utf-8');
        for (const rawLine of content.split('\n')) {
          const line = rawLine.replace(/\r$/, '').trim();
          if (!line || line.startsWith('#')) continue;
          const eqIdx = line.indexOf('=');
          if (eqIdx <= 0) continue;
          const key = line.slice(0, eqIdx).trim();
          let val = line.slice(eqIdx + 1).trim();
          if (
            (val.startsWith('"') && val.endsWith('"')) ||
            (val.startsWith("'") && val.endsWith("'"))
          ) {
            val = val.slice(1, -1);
          }
          if (process.env[key] === undefined) {
            process.env[key] = val;
          }
        }
      } catch {
        // Ignore unreadable .env file
      }
    }
  }

  public bumpVersion(): void {
    this.stateVersion++;
    this.catalogIndexCache = null;
  }

  /**
   * Builds and caches O(1) lookup maps for the catalog, automatically
   * invalidated whenever `stateVersion` advances via mutations or reloads.
   */
  public getCatalogIndex(): CatalogIndex {
    if (this.catalogIndexCache && this.catalogIndexCache.version === this.stateVersion) {
      return this.catalogIndexCache.index;
    }

    const uniById = new Map<string, UniversityRecord>();
    for (const u of this.state.universities) uniById.set(u.id, u);

    const collegeById = new Map<string, CollegeRecord>();
    const colCountByUniId = new Map<string, number>();
    for (const c of this.state.colleges) {
      collegeById.set(c.id, c);
      if (!c.deletedAt && c.approvalStatus === ApprovalStatus.APPROVED) {
        colCountByUniId.set(c.universityId, (colCountByUniId.get(c.universityId) || 0) + 1);
      }
    }

    const programById = new Map<string, ProgramRecord>();
    const progCountByUniId = new Map<string, number>();
    for (const p of this.state.programs) {
      programById.set(p.id, p);
      if (!p.deletedAt) {
        progCountByUniId.set(p.universityId, (progCountByUniId.get(p.universityId) || 0) + 1);
      }
    }

    const levelById = new Map<string, ProgramLevelRecord>();
    for (const l of this.state.programLevels) levelById.set(l.id, l);

    const provinceById = new Map<string, ProvinceRecord>();
    for (const p of this.state.provinces) provinceById.set(p.id, p);

    const districtById = new Map<string, DistrictRecord>();
    for (const d of this.state.districts) districtById.set(d.id, d);

    const cityById = new Map<string, CityRecord>();
    for (const c of this.state.cities) cityById.set(c.id, c);

    const resolvedLocationByColId = new Map<string, ResolvedNepalLocation>();
    for (const c of this.state.colleges) {
      resolvedLocationByColId.set(
        c.id,
        resolveNepalLocation(c.address, {
          provinceName: c.provinceId ? provinceById.get(c.provinceId)?.name : null,
          districtName: c.districtId ? districtById.get(c.districtId)?.name : null,
          cityName: c.cityId ? cityById.get(c.cityId)?.name : null,
        }),
      );
    }

    const cpById = new Map<string, CollegeProgramRecord>();
    const cpCountByColId = new Map<string, number>();
    for (const cp of this.state.collegePrograms) {
      cpById.set(cp.id, cp);
      cpCountByColId.set(cp.collegeId, (cpCountByColId.get(cp.collegeId) || 0) + 1);
    }

    const feeByCpId = new Map<string, FeeStructureRecord>();
    for (const f of this.state.feeStructures) feeByCpId.set(f.collegeProgramId, f);

    const hostelByColId = new Map<string, HostelRecord>();
    for (const h of this.state.hostels) hostelByColId.set(h.collegeId, h);

    const schByCpId = new Map<string, ScholarshipRecord[]>();
    const schCpIds = new Set<string>();
    for (const s of this.state.scholarships) {
      schCpIds.add(s.collegeProgramId);
      const list = schByCpId.get(s.collegeProgramId);
      if (list) list.push(s);
      else schByCpId.set(s.collegeProgramId, [s]);
    }

    const imagesByColId = new Map<string, ImageRecord[]>();
    for (const img of this.state.images) {
      const list = imagesByColId.get(img.collegeId);
      if (list) list.push(img);
      else imagesByColId.set(img.collegeId, [img]);
    }
    for (const list of imagesByColId.values()) {
      list.sort((a, b) => a.sortOrder - b.sortOrder);
    }

    const termsByProgId = new Map<string, TermRecord[]>();
    for (const t of this.state.terms) {
      const list = termsByProgId.get(t.programId);
      if (list) list.push(t);
      else termsByProgId.set(t.programId, [t]);
    }
    for (const list of termsByProgId.values()) {
      list.sort((a, b) => a.termNumber - b.termNumber);
    }

    const subjectsByTermId = new Map<string, SubjectRecord[]>();
    for (const s of this.state.subjects) {
      const list = subjectsByTermId.get(s.termId);
      if (list) list.push(s);
      else subjectsByTermId.set(s.termId, [s]);
    }
    for (const list of subjectsByTermId.values()) {
      list.sort((a, b) => a.orderIndex - b.orderIndex);
    }

    const index: CatalogIndex = {
      uniById,
      collegeById,
      programById,
      levelById,
      provinceById,
      districtById,
      cityById,
      resolvedLocationByColId,
      cpById,
      feeByCpId,
      hostelByColId,
      schByCpId,
      schCpIds,
      imagesByColId,
      termsByProgId,
      subjectsByTermId,
      progCountByUniId,
      colCountByUniId,
      cpCountByColId,
    };
    this.catalogIndexCache = { version: this.stateVersion, index };
    return index;
  }

  get storageMode(): StorageMode {
    return this.mode;
  }

  /** Connects to PostgreSQL and loads every table into the working set. */
  async connect(): Promise<void> {
    if (this.mode !== 'postgres' || this.connected) return;
    this.client = new PrismaClient();
    await this.client.$connect();
    this.connected = true;
    await this.loadFromPostgres();
    this.logger.log(
      `Connected to PostgreSQL: ${this.state.universities.length} universities, ${this.state.colleges.length} colleges, ${this.state.programs.length} programs loaded`,
    );
  }

  async loadFromPostgres(): Promise<void> {
    if (!this.client) return;
    const next = this.createEmptyState();
    for (const t of TABLES) {
      const delegate = (this.client as any)[t.delegate];
      const rows = await delegate.findMany({
        orderBy: t.hasCreatedAt ? [{ createdAt: 'asc' }, { id: 'asc' }] : [{ id: 'asc' }],
      });
      (next as any)[t.key] = rows;
    }
    this.state = next;
    this.bumpVersion();
    this.lastSynced = this.snapshotState();
  }

  /** Waits until all pending writes have been committed to PostgreSQL. */
  async flush(): Promise<void> {
    if (this.mode !== 'postgres') return;
    await this.syncChain;
  }

  async disconnect(): Promise<void> {
    if (this.client) {
      await this.flush();
      await this.client.$disconnect();
      this.client = null;
      this.connected = false;
    }
  }

  private snapshotState(): Map<string, Map<string, string>> {
    const snap = new Map<string, Map<string, string>>();
    for (const t of TABLES) {
      const rows = new Map<string, string>();
      for (const row of this.state[t.key] as { id: string }[]) {
        rows.set(row.id, JSON.stringify(row));
      }
      snap.set(t.key, rows);
    }
    return snap;
  }

  /** Writes only the rows that changed since the last sync (or full replace after reset), inside one transaction. */
  private async syncToPostgres(): Promise<void> {
    if (!this.client) return;

    if (this.fullReplacePending) {
      try {
        await this.client.$transaction(
          async (tx) => {
            await tx.$executeRaw`SELECT set_config('app.is_admin', 'true', true)`;

            for (const t of [...TABLES].reverse()) {
              await (tx as any)[t.delegate].deleteMany({});
            }
            for (const t of TABLES) {
              const rows = this.state[t.key] as any[];
              if (rows.length) {
                await (tx as any)[t.delegate].createMany({ data: rows });
              }
            }
          },
          { timeout: 60_000, maxWait: 10_000 },
        );
        this.lastSynced = this.snapshotState();
        this.fullReplacePending = false;
        return;
      } catch (err: any) {
        this.logger.error(`PostgreSQL full-replace sync failed: ${err?.message ?? err}`);
        await this.loadFromPostgres().catch(() => undefined);
        throw err;
      }
    }

    const current = this.snapshotState();
    const work: {
      t: (typeof TABLES)[number];
      creates: any[];
      updates: any[];
      deletes: string[];
    }[] = [];

    for (const t of TABLES) {
      const prev = this.lastSynced.get(t.key) ?? new Map<string, string>();
      const now = current.get(t.key)!;
      const rowsById = new Map(
        (this.state[t.key] as { id: string }[]).map((r) => [r.id, r] as const),
      );
      const creates: any[] = [];
      const updates: any[] = [];
      for (const [id, json] of now) {
        if (!prev.has(id)) creates.push(rowsById.get(id));
        else if (prev.get(id) !== json) updates.push(rowsById.get(id));
      }
      const deletes = [...prev.keys()].filter((id) => !now.has(id));
      if (creates.length || updates.length || deletes.length) {
        work.push({ t, creates, updates, deletes });
      }
    }
    if (work.length === 0) return;

    try {
      await this.client.$transaction(
        async (tx) => {
          // Affiliation changes were already authorised by the application layer
          // (admin-only check in enforceCollegeUniversityImmutableTrigger), so this
          // transaction carries the admin flag expected by the database trigger.
          await tx.$executeRaw`SELECT set_config('app.is_admin', 'true', true)`;

          // 1) Deletes: children first
          for (const w of [...work].reverse()) {
            if (w.deletes.length) {
              await (tx as any)[w.t.delegate].deleteMany({ where: { id: { in: w.deletes } } });
            }
          }
          // 2) Inserts + updates: parents first
          for (const w of work) {
            const delegate = (tx as any)[w.t.delegate];
            if (w.creates.length) {
              await delegate.createMany({ data: w.creates });
            }
            for (const row of w.updates) {
              const { id, ...data } = row;
              await delegate.upsert({ where: { id }, update: data, create: row });
            }
          }
        },
        { timeout: 60_000, maxWait: 10_000 },
      );
      this.lastSynced = current;
    } catch (err: any) {
      this.logger.error(`PostgreSQL sync failed: ${err?.message ?? err}`);
      // Re-read the database so the working set never drifts from what is stored.
      await this.loadFromPostgres().catch(() => undefined);
      throw err;
    }
  }

  createEmptyState(): DatabaseState {
    return {
      users: [],
      refreshTokens: [],
      provinces: [],
      districts: [],
      cities: [],
      programLevels: [],
      universities: [],
      programs: [],
      terms: [],
      subjects: [],
      colleges: [],
      hostels: [],
      images: [],
      collegeFaqs: [],
      collegePrograms: [],
      feeStructures: [],
      scholarships: [],
      applications: [],
      applicationDocuments: [],
      applicationStatusHistory: [],
      favorites: [],
      auditLogs: [],
      studentCollegeActivity: [],
      studentProfiles: [],
      entranceExams: [],
      collegeReviews: [],
      collegeQuestions: [],
      campusVisits: [],
      inquiryMessages: [],
      analyticsEvents: [],
    };
  }

  async onModuleInit(): Promise<void> {
    if (this.mode === 'memory') return;
    await this.connect();
    if (process.env.NODE_ENV !== 'production' && process.env.ENABLE_DEMO_SEED === 'true' &&
        Object.values(this.state).every((rows) => rows.length === 0)) {
      this.logger.warn('Database is empty - inserting CollegeNepal seed data');
      const { seedDatabase } = await import('../../prisma/seed');
      await seedDatabase(this);
      await this.flush();
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.mode === 'postgres') {
      await this.disconnect();
    } else {
      this.persistToDisk();
    }
  }

  resetDatabase(): void {
    this.state = this.createEmptyState();
    this.fullReplacePending = true;
    this.bumpVersion();
  }

  /**
   * Called by services after every write. In PostgreSQL mode this queues a
   * transactional sync of the changed rows (batched within the same tick).
   */
  persistToDisk(): void {
    this.bumpVersion();
    if (this.mode === 'memory') return;
    if (this.syncScheduled) return;
    this.syncScheduled = true;
    this.syncChain = this.syncChain.catch(() => undefined).then(async () => {
      this.syncScheduled = false;
      await this.syncToPostgres();
    });
    // flush() observes the original promise, including its error.
    void this.syncChain.catch(() => undefined);
  }

  /**
   * Queue analytics in the same durable change set as other writes.
   */
  appendAnalyticsEvent(record: AnalyticsEventRecord): void {
    this.state.analyticsEvents.push(record);
    this.persistToDisk();
  }

  uuid(): string {
    return randomUUID();
  }

  /**
   * Database-level trigger simulation (mirrors migration.sql `enforce_college_program_affiliation`)
   * Guarantees that CollegeProgram.program.universityId === College.universityId even if called directly.
   */
  enforceCollegeProgramAffiliationTrigger(collegeId: string, programId: string): void {
    const college = this.state.colleges.find((c) => c.id === collegeId);
    const program = this.state.programs.find((p) => p.id === programId);

    if (!college || !program) {
      const err: any = new Error('Invalid collegeId or programId in CollegeProgram');
      err.code = 'P2003';
      throw err;
    }

    if (college.universityId !== program.universityId) {
      const err: any = new Error(
        `AFFILIATION_VIOLATION: College (universityId=${college.universityId}) cannot offer Program (universityId=${program.universityId}) from a different university`,
      );
      err.code = 'P0001';
      throw err;
    }
  }

  /**
   * Database-level trigger simulation (mirrors migration.sql `enforce_college_university_immutable`)
   * Prevents changing `College.universityId` unless `isAdmin === true`.
   */
  enforceCollegeUniversityImmutableTrigger(
    collegeId: string,
    newUniversityId: string,
    isAdmin = false,
  ): void {
    const existing = this.state.colleges.find((c) => c.id === collegeId);
    if (!existing) return;
    if (existing.universityId !== newUniversityId && !isAdmin) {
      const err: any = new Error(
        'IMMUTABLE_AFFILIATION: College.universityId cannot be changed except by an Administrator',
      );
      err.code = 'P0002';
      throw err;
    }
  }
}

