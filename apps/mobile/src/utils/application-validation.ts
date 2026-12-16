export interface ApplicationFormFields {
  fullName: string;
  email: string;
  phone: string;
  gpa: string;
  prevSchool: string;
  passingYear: string;
  intake: string;
  birthDate: string;
  address: string;
  consent: boolean;
}

export type ApplicationFieldKey = keyof ApplicationFormFields;

export interface ApplicationValidationResult {
  isValid: boolean;
  fieldErrors: Partial<Record<ApplicationFieldKey, string>>;
  summaryMessage: string | null;
}

const NEPAL_PHONE_REGEX = /^(?:\+977[-\s]?)?(?:98|97|01)[0-9]{7,8}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DOB_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const FIELD_LABELS: Record<ApplicationFieldKey, string> = {
  fullName: 'Full name',
  email: 'Email address',
  phone: 'Phone number',
  gpa: 'GPA',
  prevSchool: 'Previous school',
  passingYear: 'Passing year',
  intake: 'Preferred intake',
  birthDate: 'Date of birth',
  address: 'Address',
  consent: 'Agree to continue',
};

const SCHEMA_PATH_TO_MESSAGE: Record<string, string> = {
  fullName: 'Please enter your full name.',
  email: 'Please enter a valid email address.',
  phone: 'Please enter a valid Nepal phone number (e.g., 9841234567).',
  gpaOrPercentage: 'Please enter a valid GPA or percentage (0.1 to 100).',
  previousInstitution: 'Please enter your previous school or college.',
  passingYear: 'Please enter a valid passing year (e.g., 2024).',
  preferredIntake: 'Please enter your preferred intake (e.g., September 2026).',
  dateOfBirth: 'Please enter your date of birth as YYYY-MM-DD.',
  address: 'Please enter your address.',
  gender: 'Please select your gender.',
  consentGiven: 'Please tick "Agree to continue" before submitting.',
};

const SCHEMA_PATH_TO_LABEL: Record<string, string> = {
  fullName: 'Full name',
  email: 'Email address',
  phone: 'Phone number',
  gpaOrPercentage: 'GPA',
  previousInstitution: 'Previous school',
  passingYear: 'Passing year',
  preferredIntake: 'Preferred intake',
  dateOfBirth: 'Date of birth',
  address: 'Address',
  gender: 'Gender',
  consentGiven: 'Agree to continue',
};

export function validateApplicationForm(
  fields: ApplicationFormFields,
): ApplicationValidationResult {
  const fieldErrors: Partial<Record<ApplicationFieldKey, string>> = {};

  if (fields.fullName.trim().length < 2) {
    fieldErrors.fullName = 'Please enter your full name.';
  }

  const email = fields.email.trim();
  if (!email || !EMAIL_REGEX.test(email)) {
    fieldErrors.email = 'Please enter a valid email address.';
  }

  const phone = fields.phone.trim();
  if (!phone) {
    fieldErrors.phone = 'Please add your phone number.';
  } else if (!NEPAL_PHONE_REGEX.test(phone)) {
    fieldErrors.phone = 'Please enter a valid phone number (e.g., 9841234567).';
  }

  const gpa = fields.gpa.trim();
  const gpaNum = Number(gpa);
  if (!gpa) {
    fieldErrors.gpa = 'Please enter your GPA or percentage.';
  } else if (!Number.isFinite(gpaNum) || gpaNum < 0.1 || gpaNum > 100) {
    fieldErrors.gpa = 'Please enter a valid GPA or percentage (0.1 to 100).';
  }

  if (fields.prevSchool.trim().length < 2) {
    fieldErrors.prevSchool = 'Please enter your previous school or college.';
  }

  const yearRaw = fields.passingYear.trim();
  const yearNum = Number(yearRaw);
  const maxYear = new Date().getFullYear() + 1;
  if (!yearRaw) {
    fieldErrors.passingYear = 'Please add your passing year.';
  } else if (!Number.isInteger(yearNum) || yearNum < 1980 || yearNum > maxYear) {
    fieldErrors.passingYear = 'Please enter a valid passing year (e.g., 2024).';
  }

  if (fields.intake.trim().length < 2) {
    fieldErrors.intake = 'Please enter your preferred intake (e.g., September 2026).';
  }

  const dob = fields.birthDate.trim();
  if (!dob) {
    fieldErrors.birthDate = 'Please enter your date of birth.';
  } else if (!DOB_REGEX.test(dob)) {
    fieldErrors.birthDate = 'Please enter your date of birth as YYYY-MM-DD (e.g., 2005-04-15).';
  }

  if (fields.address.trim().length < 3) {
    fieldErrors.address = 'Please enter your address.';
  }

  if (!fields.consent) {
    fieldErrors.consent = 'Please tick "Agree to continue" before submitting.';
  }

  const failedKeys = Object.keys(fieldErrors) as ApplicationFieldKey[];
  if (failedKeys.length === 0) {
    return { isValid: true, fieldErrors: {}, summaryMessage: null };
  }

  const summaryMessage =
    failedKeys.length === 1
      ? fieldErrors[failedKeys[0]] || 'Please check the highlighted field.'
      : `Please fill in or check: ${failedKeys.map((k) => FIELD_LABELS[k]).join(', ')}.`;

  return {
    isValid: false,
    fieldErrors,
    summaryMessage,
  };
}

function extractIssues(err: any): { path?: unknown[] }[] | null {
  if (Array.isArray(err?.issues)) {
    return err.issues;
  }
  const msg = typeof err?.message === 'string' ? err.message.trim() : '';
  if (msg.startsWith('[') && msg.endsWith(']')) {
    try {
      const parsed = JSON.parse(msg);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      return null;
    }
  }
  return null;
}

export function formatApplicationSubmitError(err: any): string {
  const issues = extractIssues(err);
  if (issues && issues.length > 0) {
    const visibleKeys: string[] = [];
    for (const issue of issues) {
      const key = Array.isArray(issue?.path) ? String(issue.path[0] ?? '') : '';
      if (key && SCHEMA_PATH_TO_LABEL[key] && !visibleKeys.includes(key)) {
        visibleKeys.push(key);
      }
    }
    if (visibleKeys.length === 1) {
      return SCHEMA_PATH_TO_MESSAGE[visibleKeys[0]];
    }
    if (visibleKeys.length > 1) {
      return `Please fill in or check: ${visibleKeys.map((k) => SCHEMA_PATH_TO_LABEL[k]).join(', ')}.`;
    }
    return 'Please check your application details and try again.';
  }

  const raw = typeof err?.message === 'string' ? err.message.toLowerCase() : '';
  if (raw.includes('already applied') || raw.includes('already submitted') || raw.includes('409')) {
    return 'You have already applied for this course.';
  }
  if (
    raw.includes('401') ||
    raw.includes('403') ||
    raw.includes('unauthorized') ||
    raw.includes('forbidden') ||
    raw.includes('student')
  ) {
    return 'Please sign in with a Student account on the Profile tab to apply.';
  }
  if (raw.includes('network') || raw.includes('failed to fetch') || raw.includes('timeout')) {
    return 'Unable to connect right now. Please check your internet and try again.';
  }

  return 'Could not submit your application. Please check your details and try again.';
}

export function validateStrongPassword(password: string): string | null {
  if (!password) return 'Please enter a password.';
  if (password.length < 10) return 'Password must be at least 10 characters long.';
  if (password.length > 128) return 'Password must not exceed 128 characters.';
  if (!/[A-Z]/.test(password)) return 'Password must include at least one uppercase letter.';
  if (!/[a-z]/.test(password)) return 'Password must include at least one lowercase letter.';
  if (!/[0-9]/.test(password)) return 'Password must include at least one number.';
  if (!/[^A-Za-z0-9]/.test(password)) return 'Password must include at least one symbol (e.g., ! @ # $).';
  return null;
}

export function validateLoginForm(email: string, password: string): string | null {
  const trimmedEmail = email.trim();
  if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
    return 'Please enter a valid email address.';
  }
  if (!password) {
    return 'Please enter your password.';
  }
  return null;
}

export function validateRegisterForm(input: {
  fullName: string;
  email: string;
  password: string;
  role: string;
  universityName?: string;
  collegeName?: string;
  affiliatedUniversityId?: string;
}): string | null {
  if (input.fullName.trim().length < 2) {
    return 'Please enter your full name (at least 2 characters).';
  }
  const trimmedEmail = input.email.trim();
  if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
    return 'Please enter a valid email address.';
  }
  const pwErr = validateStrongPassword(input.password);
  if (pwErr) return pwErr;

  if (input.role === 'UNIVERSITY' && (input.universityName?.trim().length ?? 0) < 2) {
    return 'Please enter your university name.';
  }
  if (input.role === 'COLLEGE') {
    if ((input.collegeName?.trim().length ?? 0) < 2) {
      return 'Please enter your college name.';
    }
    if (!input.affiliatedUniversityId) {
      return 'Please select an affiliated university.';
    }
  }
  return null;
}

export function validateStudentProfileForm(input: {
  phone: string;
  dateOfBirth: string;
  gpa: string;
  passingYear: string;
}): string | null {
  const phone = input.phone.trim();
  if (phone && !NEPAL_PHONE_REGEX.test(phone)) {
    return 'Please enter a valid Nepal phone number (e.g., 9841234567).';
  }
  const dob = input.dateOfBirth.trim();
  if (dob && !DOB_REGEX.test(dob)) {
    return 'Please enter your date of birth as YYYY-MM-DD (e.g., 2005-04-15).';
  }
  const gpaRaw = input.gpa.trim();
  if (gpaRaw) {
    const gpaNum = Number(gpaRaw);
    if (!Number.isFinite(gpaNum) || gpaNum < 0 || gpaNum > 4) {
      return 'Please enter a valid +2 GPA between 0 and 4.0.';
    }
  }
  const yearRaw = input.passingYear.trim();
  if (yearRaw) {
    const yr = Number(yearRaw);
    const maxYear = new Date().getFullYear() + 2;
    if (!Number.isInteger(yr) || yr < 1980 || yr > maxYear) {
      return 'Please enter a valid passing year (e.g., 2024).';
    }
  }
  return null;
}

export function validateChangePasswordForm(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): string | null {
  if (!input.currentPassword) {
    return 'Please enter your current password.';
  }
  const strongErr = validateStrongPassword(input.newPassword);
  if (strongErr) return strongErr.replace(/^Password /, 'New password ');
  if (input.newPassword === input.currentPassword) {
    return 'New password must be different from your current password.';
  }
  if (input.newPassword !== input.confirmPassword) {
    return 'New password and confirmation do not match.';
  }
  return null;
}

export function formatAuthOrProfileError(err: any, fallback: string): string {
  const issues = extractIssues(err);
  if (issues && issues.length > 0) {
    const key = Array.isArray(issues[0]?.path) ? String(issues[0].path[0] ?? '') : '';
    if (key && SCHEMA_PATH_TO_MESSAGE[key]) {
      return SCHEMA_PATH_TO_MESSAGE[key];
    }
    return fallback;
  }

  const raw = typeof err?.message === 'string' ? err.message.trim() : '';
  const lower = raw.toLowerCase();
  if (!raw || raw.startsWith('[') || raw.startsWith('{') || lower.includes('prisma')) {
    return fallback;
  }
  if (lower.includes('invalid credential') || lower.includes('401') || lower.includes('incorrect')) {
    return lower.includes('current') ? 'Your current password is incorrect.' : 'Incorrect email or password.';
  }
  if (lower.includes('already exists') || lower.includes('already registered') || lower.includes('409')) {
    return 'An account with this email already exists.';
  }
  if (lower.includes('network') || lower.includes('failed to fetch') || lower.includes('timeout')) {
    return 'Unable to connect right now. Please check your internet and try again.';
  }
  if (lower.includes('breach')) {
    return 'This password is too common. Please choose a stronger password.';
  }
  if (lower.startsWith('request failed') || lower.startsWith('login failed')) {
    return fallback;
  }
  return raw.length <= 140 ? raw : fallback;
}
