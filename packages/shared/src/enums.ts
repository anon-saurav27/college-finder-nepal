export enum UserRole {
  ADMIN = 'ADMIN',
  UNIVERSITY = 'UNIVERSITY',
  COLLEGE = 'COLLEGE',
  USER = 'USER',
}

export enum UserStatus {
  PENDING = 'PENDING',
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
}

export enum ApprovalStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  SUSPENDED = 'SUSPENDED',
}

export enum AffiliationStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export enum StructureType {
  YEARLY = 'YEARLY',
  SEMESTER = 'SEMESTER',
}

export enum TermType {
  YEAR = 'YEAR',
  SEMESTER = 'SEMESTER',
}

export enum ProgramLevelName {
  DIPLOMA = 'Diploma',
  BACHELOR = 'Bachelor',
  MASTER = 'Master',
  MPHIL = 'MPhil',
  PHD = 'PhD',
  CERTIFICATE = 'Certificate',
  OTHER = 'Other',
}

export enum CollegeProgramStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
}

export enum ApplicationStatus {
  SUBMITTED = 'SUBMITTED',
  UNDER_REVIEW = 'UNDER_REVIEW',
  ACCEPTED = 'ACCEPTED',
  REJECTED = 'REJECTED',
  WITHDRAWN = 'WITHDRAWN',
}

export enum DocumentType {
  CITIZENSHIP_ID = 'CITIZENSHIP_ID',
  TRANSCRIPT = 'TRANSCRIPT',
  CHARACTER_CERT = 'CHARACTER_CERT',
  PASSPORT_PHOTO = 'PASSPORT_PHOTO',
  OTHER = 'OTHER',
}


export enum VisitType {
  CAMPUS_TOUR = 'CAMPUS_TOUR',
  COUNSELING_CALLBACK = 'COUNSELING_CALLBACK',
}

export enum VisitStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

export enum AnalyticsEventType {
  PAGE_VIEW = 'PAGE_VIEW',
  BROCHURE_DOWNLOAD = 'BROCHURE_DOWNLOAD',
  OFFERING_VIEW = 'OFFERING_VIEW',
  SHORTLIST = 'SHORTLIST',
}

