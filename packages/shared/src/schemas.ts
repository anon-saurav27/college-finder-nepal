import { z } from 'zod';
import { admissionAwardInputSchema } from './admission-award';
import {
  AffiliationStatus,
  AnalyticsEventType,
  ApplicationStatus,
  ApprovalStatus,
  CollegeProgramStatus,
  DocumentType,
  ProgramLevelName,
  StructureType,
  TermType,
  UserRole,
  VisitStatus,
  VisitType,
} from './enums';
import { COMMON_BREACHED_PASSWORDS, MAX_PAGINATION_LIMIT } from './constants';

// --- Password & Phone Helpers ---
export const strongPasswordSchema = z
  .string()
  .min(10, 'Password must be at least 10 characters long')
  .max(128, 'Password must not exceed 128 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one digit')
  .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character')
  .refine((val) => !COMMON_BREACHED_PASSWORDS.has(val.toLowerCase()), {
    message: 'This password appears in known breach lists. Please choose a stronger password.',
  });

export const nepalPhoneSchema = z
  .string()
  .trim()
  .regex(
    /^(\+977[-\s]?)?(98|97|01)[0-9]{7,8}$/,
    'Must be a valid Nepal phone number (e.g. +977-9841234567 or 9841234567)',
  );

// --- Auth Schemas ---
export const registerUserSchema = z.object({
  email: z.string().trim().email('Invalid email address').toLowerCase(),
  password: strongPasswordSchema,
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  phone: nepalPhoneSchema.optional(),
  role: z.enum([UserRole.USER, UserRole.COLLEGE, UserRole.UNIVERSITY]).default(UserRole.USER),
  // Required when registering as UNIVERSITY
  universityName: z.string().trim().min(3).max(200).optional(),
  // Required when registering as COLLEGE
  collegeName: z.string().trim().min(3).max(200).optional(),
  affiliatedUniversityId: z.string().uuid('Valid affiliated university ID is required for colleges').optional(),
}).superRefine((data, ctx) => {
  if (data.role === UserRole.UNIVERSITY && !data.universityName) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['universityName'],
      message: 'University name is required when registering as a University',
    });
  }
  if (data.role === UserRole.COLLEGE) {
    if (!data.collegeName) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['collegeName'],
        message: 'College name is required when registering as a College',
      });
    }
    if (!data.affiliatedUniversityId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['affiliatedUniversityId'],
        message: 'Affiliated university is required when registering as a College',
      });
    }
  }
});

export const loginSchema = z.object({
  email: z.string().trim().email('Invalid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
  expectedRole: z.nativeEnum(UserRole).optional(),
});

export const adminResetPasswordSchema = z.object({
  newPassword: strongPasswordSchema,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: strongPasswordSchema,
});

// --- Pagination & Search Schemas ---
export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(MAX_PAGINATION_LIMIT).default(12),
  q: z.string().trim().max(200).optional(),
  sortBy: z.string().trim().max(50).optional(),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
});

export const SCHOLARSHIP_MERIT_TIERS = ['any', 'pass', 'top25', 'top10'] as const;
export type ScholarshipMeritTier = (typeof SCHOLARSHIP_MERIT_TIERS)[number];

export const scholarshipEstimateSchema = z.object({
  gpa: z.coerce.number().min(2).max(4),
  entranceTier: z.enum(['top10', 'top25', 'pass']),
  needQuota: z.enum(['true', 'false']).transform(value => value === 'true'),
  includeHostel: z.enum(['true', 'false']).transform(value => value === 'true'),
});
export type ScholarshipEstimateInput = z.infer<typeof scholarshipEstimateSchema>;

export interface EvaluatedScholarshipTier {
  id: string;
  title: string;
  type: string;
  criteria: string;
  percentage: number;
  seatsCount: number | null;
  minGpa: number | null;
  meritTier: ScholarshipMeritTier | null;
  eligible: boolean;
  reason: string;
}

export interface ScholarshipEstimate {
  maxOfferedPct: number;
  appliedPct: number;
  estimatedSavings: number;
  netTuitionPerTerm: number;
  hostelTotal: number;
  allInTotal: number;
  annualAverage: number;
  mode: 'college_rules' | 'standard_estimate';
  totalScholarshipSeats: number;
  matchedScholarship: EvaluatedScholarshipTier | null;
  evaluatedTiers: EvaluatedScholarshipTier[];
}

export const searchFilterQuerySchema = paginationQuerySchema.extend({
  level: z.string().trim().optional(),
  universityId: z.string().uuid().optional(),
  provinceId: z.string().uuid().optional(),
  districtId: z.string().uuid().optional(),
  cityId: z.string().uuid().optional(),
  minFee: z.coerce.number().min(0).optional(),
  maxFee: z.coerce.number().min(0).optional(),
  scholarshipAvailable: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .transform((v) => (typeof v === 'boolean' ? v : v === 'true'))
    .optional(),
  hostelAvailable: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .transform((v) => (typeof v === 'boolean' ? v : v === 'true'))
    .optional(),
  structureType: z.nativeEnum(StructureType).optional(),
  durationYears: z.coerce.number().min(0.5).max(10).optional(),
  accreditation: z.string().trim().max(80).optional(),
  province: z.string().trim().max(80).optional(),
  district: z.string().trim().max(80).optional(),
  city: z.string().trim().max(80).optional(),
});

export const universityListQuerySchema = paginationQuerySchema.extend({
  cityId: z.string().uuid().optional(),
  city: z.string().trim().max(80).optional(),
  province: z.string().trim().max(80).optional(),
});

export const collegeListQuerySchema = paginationQuerySchema.extend({
  course: z.string().trim().max(120).optional(),
  level: z.string().trim().max(60).optional(),
  institutionType: z.enum(['Public', 'Private', 'Community']).optional(),
  minFee: z.coerce.number().finite().nonnegative().optional(),
  maxFee: z.coerce.number().finite().nonnegative().optional(),
  maxBudget: z.coerce.number().finite().nonnegative().optional(),
  universityId: z.string().uuid().optional(),
  provinceId: z.string().uuid().optional(),
  districtId: z.string().uuid().optional(),
  cityId: z.string().uuid().optional(),
  province: z.string().trim().max(80).optional(),
  district: z.string().trim().max(80).optional(),
  city: z.string().trim().max(80).optional(),
  accreditation: z.string().trim().max(80).optional(),
  scholarshipAvailable: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .transform((v) => (typeof v === 'boolean' ? v : v === 'true'))
    .optional(),
  hostelAvailable: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .transform((v) => (typeof v === 'boolean' ? v : v === 'true'))
    .optional(),
});

export const programListQuerySchema = paginationQuerySchema.extend({
  universityId: z.string().uuid().optional(),
  level: z.string().trim().max(60).optional(),
  structureType: z.nativeEnum(StructureType).optional(),
  durationYears: z.coerce.number().min(0.5).max(10).optional(),
  accreditation: z.string().trim().max(80).optional(),
  stream: z.string().trim().max(60).optional(),
});

// --- University & Program & Syllabus Schemas ---
export const updateUniversityProfileSchema = z.object({
  name: z.string().trim().min(3).max(200).optional(),
  description: z.string().trim().max(10000).optional(),
  logoUrl: z.string().url().optional().or(z.literal('')),
  bannerUrl: z.string().url().optional().or(z.literal('')),
  website: z.string().url().optional().or(z.literal('')),
  contactEmail: z.string().email().optional(),
  contactPhone: z.string().trim().max(30).optional(),
  address: z.string().trim().max(300).optional(),
  cityId: z.string().uuid().optional().nullable(),
  establishedYear: z.coerce.number().int().min(1800).max(2100).optional(),
});

export const createProgramSchema = z.object({
  universityId: z.string().uuid().optional(), // Admin can pass; University role uses own
  levelId: z.string().uuid().optional(),
  levelName: z.nativeEnum(ProgramLevelName).optional(),
  name: z.string().trim().min(2).max(200),
  code: z.string().trim().min(1).max(40),
  description: z.string().trim().max(10000).optional(),
  structureType: z.nativeEnum(StructureType),
  durationUnits: z.coerce.number().int().min(1).max(20),
  careerProspects: z.string().trim().max(5000).optional(),
  baseEligibility: z.string().trim().max(5000).optional(),
});

export const createTermSchema = z.object({
  type: z.nativeEnum(TermType),
  termNumber: z.coerce.number().int().min(1).max(20),
  title: z.string().trim().min(2).max(100).optional(),
});

export const createSubjectSchema = z.object({
  code: z.string().trim().min(1).max(40),
  name: z.string().trim().min(2).max(200),
  creditHours: z.coerce.number().min(0.5).max(30),
  isElective: z.boolean().default(false),
  electiveGroup: z.string().trim().max(120).optional().nullable(),
  description: z.string().trim().max(2000).optional().nullable(),
  theoryMarks: z.coerce.number().int().min(0).max(500).optional().nullable(),
  practicalMarks: z.coerce.number().int().min(0).max(500).optional().nullable(),
  orderIndex: z.coerce.number().int().min(0).default(0),
});

export const bulkSyllabusRowSchema = z.object({
  termNumber: z.coerce.number().int().min(1).max(20),
  termTitle: z.string().trim().optional(),
  code: z.string().trim().min(1).max(40),
  name: z.string().trim().min(2).max(200),
  creditHours: z.coerce.number().min(0.5).max(30),
  isElective: z
    .union([z.boolean(), z.string()])
    .transform((v) => {
      if (typeof v === 'boolean') return v;
      return ['true', '1', 'yes', 'y'].includes(v.trim().toLowerCase());
    })
    .default(false),
  electiveGroup: z.string().trim().optional().nullable(),
  description: z.string().trim().optional().nullable(),
  theoryMarks: z.coerce.number().int().min(0).max(500).optional().nullable(),
  practicalMarks: z.coerce.number().int().min(0).max(500).optional().nullable(),
  orderIndex: z.coerce.number().int().min(0).default(0),
});

// --- College & Offerings Schemas ---
export const hostelSchema = z.object({
  isAvailable: z.boolean(),
  boysAvailable: z.boolean().default(false),
  girlsAvailable: z.boolean().default(false),
  capacity: z.coerce.number().int().min(0).optional().nullable(),
  monthlyFee: z.coerce.number().min(0).optional().nullable(),
  facilities: z.array(z.string().trim()).default([]),
  description: z.string().trim().max(2000).optional().nullable(),
});

export const updateCollegeProfileSchema = z.object({
  institutionType: z.enum(['Public', 'Private', 'Community']).nullable().optional(),
  name: z.string().trim().min(3).max(200).optional(),
  description: z.string().trim().max(10000).optional(),
  logoUrl: z.string().url().optional().or(z.literal('')),
  bannerUrl: z.string().url().optional().or(z.literal('')),
  address: z.string().trim().max(300).optional(),
  provinceId: z.string().uuid().optional().nullable(),
  districtId: z.string().uuid().optional().nullable(),
  cityId: z.string().uuid().optional().nullable(),
  latitude: z.coerce.number().min(-90).max(90).optional().nullable(),
  longitude: z.coerce.number().min(-180).max(180).optional().nullable(),
  contactEmail: z.string().email().optional(),
  contactPhone: z.string().trim().max(30).optional(),
  website: z.string().url().optional().or(z.literal('')),
  establishedYear: z.coerce.number().int().min(1800).max(2100).optional(),
  facilities: z.array(z.string().trim()).optional(),
  accreditations: z.array(z.string().trim()).optional(),
  hostel: hostelSchema.optional(),
  faqs: z
    .array(
      z.object({
        question: z.string().trim().min(5).max(300),
        answer: z.string().trim().min(2).max(2000),
      }),
    )
    .optional(),
  // NOTE: universityId is intentionally excluded from College self-update schema
  // Only Admin can reassign universityId via admin endpoint
});

export const feeStructureSchema = z.object({
  verifiedSourceUrl: z.string().url().regex(/^https:\/\//).max(2048).nullable().optional(),
  admissionFee: z.coerce.number().min(0),
  tuitionPerTerm: z.coerce.number().min(0),
  totalEstimatedFee: z.coerce.number().min(0),
  otherFees: z.coerce.number().min(0).default(0),
  currency: z.string().trim().default('NPR'),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const scholarshipSchema = z.object({
  title: z.string().trim().min(2).max(200),
  type: z.string().trim().min(2).max(100),
  criteria: z.string().trim().min(2).max(2000),
  percentage: z.coerce.number().min(0).max(100),
  seatsCount: z.coerce.number().int().min(1).max(2000).optional().nullable(),
  minGpa: z.coerce.number().min(0).max(4.0).optional().nullable(),
  meritTier: z.enum(SCHOLARSHIP_MERIT_TIERS).optional().nullable(),
  deadline: z.string().datetime().optional().nullable(),
});

export const createCollegeProgramSchema = z.object({
  programId: z.string().uuid('Valid university programId is required'),
  seats: z.coerce.number().int().min(1).max(2000).default(48),
  intakeMonths: z.array(z.string().trim()).default(['September']),
  eligibility: z.string().trim().max(5000).optional(),
  minGpa: z.coerce.number().min(0).max(4.0).optional().nullable(),
  entranceExam: z.string().trim().max(200).optional().nullable(),
  requiredDocuments: z.array(z.string().trim()).default([
    'Citizenship / National ID',
    'Academic Transcripts & Marksheets',
    'Character Certificate',
    'Passport Size Photograph',
  ]),
  admissionRequirements: z.string().trim().max(5000).optional(),
  careerProspects: z.string().trim().max(5000).optional(),
  durationNotes: z.string().trim().max(500).optional(),
  applicationDeadline: z.string().datetime().optional().nullable(),
  status: z.nativeEnum(CollegeProgramStatus).default(CollegeProgramStatus.ACTIVE),
  feeStructure: feeStructureSchema.optional(),
  scholarships: z.array(scholarshipSchema).optional(),
});

export const updateCollegeProgramSchema = createCollegeProgramSchema.partial().omit({
  programId: true,
});

// --- Application ("Apply Here") Schemas ---
export const createApplicationSchema = z.object({
  collegeProgramId: z.string().uuid('Valid college program ID is required'),
  preferredIntake: z.string().trim().min(2).max(60),
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  phone: nepalPhoneSchema,
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date of birth must be YYYY-MM-DD'),
  gender: z.enum(['Male', 'Female', 'Other', 'Prefer not to say']),
  address: z.string().trim().min(3, 'Address is required').max(300),
  gpaOrPercentage: z.coerce
    .number()
    .min(0.1, 'GPA or percentage must be greater than 0')
    .max(100, 'GPA or percentage cannot exceed 100'),
  previousInstitution: z.string().trim().min(2, 'Previous school/college is required').max(200),
  passingYear: z.coerce.number().int().min(1980).max(new Date().getFullYear() + 1),
  entranceScore: z.string().trim().max(50).optional().nullable(),
  statementOfPurpose: z.string().trim().max(5000).optional().nullable(),
  consentGiven: z.literal(true, {
    errorMap: () => ({ message: 'You must agree to the privacy notice and data processing consent' }),
  }),
});

export const updateApplicationStatusSchema = z.object({
  status: z.enum([
    ApplicationStatus.SUBMITTED,
    ApplicationStatus.UNDER_REVIEW,
    ApplicationStatus.ACCEPTED,
    ApplicationStatus.REJECTED,
  ]),
  collegeInternalNotes: z.string().trim().max(3000).optional(),
  rejectionRemarks: z.string().trim().max(1500).optional().nullable(),
  award: admissionAwardInputSchema.optional(),
  expectedPayable: z.number().finite().nonnegative().optional(),
});

export type RegisterUserInput = z.infer<typeof registerUserSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type SearchFilterQuery = z.infer<typeof searchFilterQuerySchema>;
export type CreateProgramInput = z.infer<typeof createProgramSchema>;
export type CreateTermInput = z.infer<typeof createTermSchema>;
export type CreateSubjectInput = z.infer<typeof createSubjectSchema>;
export type BulkSyllabusRowInput = z.infer<typeof bulkSyllabusRowSchema>;
export type UpdateCollegeProfileInput = z.infer<typeof updateCollegeProfileSchema>;
export type CreateCollegeProgramInput = z.infer<typeof createCollegeProgramSchema>;
export type CreateApplicationInput = z.infer<typeof createApplicationSchema>;
export type UpdateApplicationStatusInput = z.infer<typeof updateApplicationStatusSchema>;

// --- Tier 1 & Engagement Schemas ---
export const upsertStudentProfileSchema = z.object({
  phone: nepalPhoneSchema.optional().or(z.literal('')).nullable(),
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date of birth must be YYYY-MM-DD')
    .optional()
    .or(z.literal(''))
    .nullable(),
  gender: z
    .enum(['Male', 'Female', 'Other', 'Prefer not to say'])
    .optional()
    .nullable(),
  address: z.string().trim().max(300).optional().nullable(),
  seeGpa: z.coerce.number().min(0).max(4).optional().nullable(),
  plusTwoGpa: z.coerce.number().min(0).max(4).optional().nullable(),
  plusTwoStream: z
    .enum(['Science', 'Management', 'Humanities', 'Education', 'Diploma'])
    .optional()
    .nullable(),
  plusTwoBoard: z.string().trim().max(80).optional().nullable(),
  previousInstitution: z.string().trim().max(200).optional().nullable(),
  passingYear: z.coerce
    .number()
    .int()
    .min(1980)
    .max(new Date().getFullYear() + 2)
    .optional()
    .nullable(),
  entranceExamName: z.string().trim().max(120).optional().nullable(),
  entranceScore: z.string().trim().max(50).optional().nullable(),
  citizenshipNo: z.string().trim().max(60).optional().nullable(),
});


export const createReviewSchema = z.object({
  allowFeature: z.boolean().optional(),
  academicsRating: z.coerce.number().int().min(1).max(5),
  infrastructureRating: z.coerce.number().int().min(1).max(5),
  placementsRating: z.coerce.number().int().min(1).max(5),
  valueRating: z.coerce.number().int().min(1).max(5),
  campusLifeRating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().min(3).max(120),
  comment: z.string().trim().min(10).max(1200),
  programAttended: z.string().trim().max(120).optional().nullable(),
  graduationYear: z.coerce.number().int().min(1990).max(2035).optional().nullable(),
});

export const createQuestionSchema = z.object({
  question: z.string().trim().min(8).max(600),
});

export const answerQuestionSchema = z.object({
  answer: z.string().trim().min(5).max(1500),
});

export const createCampusVisitSchema = z.object({
  visitorName: z.string().trim().min(2).max(120),
  visitorEmail: z.string().trim().email().toLowerCase(),
  visitorPhone: nepalPhoneSchema,
  visitType: z.nativeEnum(VisitType),
  preferredDate: z.string().trim().min(4).max(30),
  preferredSlot: z.string().trim().min(2).max(60),
  programInterest: z.string().trim().max(160).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const updateVisitStatusSchema = z.object({
  status: z.nativeEnum(VisitStatus),
});

export const createInquiryMessageSchema = z.object({
  body: z.string().trim().min(2).max(1500),
  studentUserId: z.string().uuid().optional(),
});

export type UpsertStudentProfileInput = z.infer<typeof upsertStudentProfileSchema>;
export type CreateReviewInput = z.infer<typeof createReviewSchema>;
export type CreateQuestionInput = z.infer<typeof createQuestionSchema>;
export type AnswerQuestionInput = z.infer<typeof answerQuestionSchema>;
export type CreateCampusVisitInput = z.infer<typeof createCampusVisitSchema>;
export type UpdateVisitStatusInput = z.infer<typeof updateVisitStatusSchema>;
export type CreateInquiryMessageInput = z.infer<typeof createInquiryMessageSchema>;
export type UniversityListQuery = z.infer<typeof universityListQuerySchema>;
export type CollegeListQuery = z.infer<typeof collegeListQuerySchema>;
export type ProgramListQuery = z.infer<typeof programListQuerySchema>;

// --- College Analytics Schemas ---
export const trackAnalyticsSchema = z.object({
  collegeId: z.string().uuid(),
  eventType: z.nativeEnum(AnalyticsEventType),
  offeringId: z.string().uuid().optional().nullable(),
});

export type TrackAnalyticsInput = z.infer<typeof trackAnalyticsSchema>;

// --- Smart Course & College Matcher Schemas ---
export const matcherQuerySchema = z.object({
  level: z.string().trim().max(40).optional(),
  stream: z.string().trim().max(40).optional(),
  gpa: z.coerce.number().min(0).max(4).default(3.0),
  maxBudgetNpr: z.coerce.number().int().min(0).max(50_000_000).optional(),
  province: z.string().trim().max(80).optional(),
  city: z.string().trim().max(80).optional(),
  interest: z.string().trim().max(80).optional(),
  needsHostel: z.coerce.boolean().optional(),
  needsScholarship: z.coerce.boolean().optional(),
  accreditation: z.string().trim().max(80).optional(),
  limit: z.coerce.number().int().min(1).max(24).default(12),
});

export type MatcherQueryInput = z.infer<typeof matcherQuerySchema>;

