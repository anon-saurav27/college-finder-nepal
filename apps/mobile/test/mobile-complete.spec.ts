import { getDistrictsForProvince } from '@collegenepal/shared';
import { MobileApiClient, validateDeepLink } from '../src/services/mobile-client';
import {
  formatApplicationSubmitError,
  formatAuthOrProfileError,
  validateApplicationForm,
  validateChangePasswordForm,
  validateStudentProfileForm,
} from '../src/utils/application-validation';

describe('Mobile App Complete Feature Parity (Map, Estimator, Role Portals, Exports & Cascading Districts)', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('validates extended deep links for map, scholarships, exams, and compare', () => {
    expect(validateDeepLink('collegenepal://map')).toEqual({ valid: true, screen: 'Map' });
    expect(validateDeepLink('collegenepal://scholarships')).toEqual({
      valid: true,
      screen: 'Scholarships',
    });
    expect(validateDeepLink('collegenepal://exams')).toEqual({ valid: true, screen: 'Exams' });
    expect(validateDeepLink('collegenepal://compare')).toEqual({
      valid: true,
      screen: 'Compare',
    });
    expect(validateDeepLink('collegenepal://compare/colleges')).toEqual({
      valid: true,
      screen: 'CompareColleges',
    });
  });

  it('filters Nepal districts strictly by selected province or lists all 77 when province is unset', () => {
    const allDistricts = getDistrictsForProvince();
    expect(allDistricts).toHaveLength(77);
    expect(allDistricts.some((d) => d.district === 'Jhapa')).toBe(true);
    expect(allDistricts.some((d) => d.district === 'Kathmandu')).toBe(true);

    const koshiDistricts = getDistrictsForProvince('Koshi');
    expect(koshiDistricts.length).toBe(14);
    expect(koshiDistricts.some((d) => d.district === 'Jhapa')).toBe(true);
    expect(koshiDistricts.some((d) => d.district === 'Kathmandu')).toBe(false);
  });

  it('queries map pins and live scholarship/net-fee estimates with exact parameters', async () => {
    const urls: string[] = [];
    global.fetch = (async (url: string) => {
      urls.push(String(url));
      return {
        ok: true,
        status: 200,
        json: async () =>
          String(url).includes('/estimate')
            ? { appliedPct: 50, allInTotal: 420000 }
            : { data: [{ id: 'hw-1', name: 'Himalayan WhiteHouse International College' }], total: 1 },
      } as any;
    }) as any;

    const client = new MobileApiClient('http://localhost:4000/api/v1');
    const mapRes = await client.getMapColleges({
      q: 'WhiteHouse',
      province: 'Bagmati Province',
      hostelAvailable: true,
    });
    expect(mapRes.data[0].name).toContain('WhiteHouse');

    const estRes = await client.estimateOfferingFees('off-1', {
      gpa: 3.8,
      entranceTier: 'top10',
      needQuota: false,
      includeHostel: true,
    });
    expect(estRes.appliedPct).toBe(50);

    expect(urls[0]).toBe(
      'http://localhost:4000/api/v1/colleges/map?q=WhiteHouse&province=Bagmati+Province&hostelAvailable=true',
    );
    expect(urls[1]).toBe(
      'http://localhost:4000/api/v1/colleges/offerings/off-1/estimate?gpa=3.8&entranceTier=top10&needQuota=false&includeHostel=true',
    );
  });

  it('calls University, College, Admin portal endpoints and signed CSV/XLSX/PDF export links', async () => {
    const client = new MobileApiClient('http://localhost:4000/api/v1');
    await client.saveTokens('jwt-portal', 'ref-portal');

    const calls: { url: string; method: string; body: any }[] = [];
    global.fetch = (async (url: string, init?: RequestInit) => {
      calls.push({
        url: String(url),
        method: init?.method || 'GET',
        body: init?.body ? JSON.parse(String(init.body)) : null,
      });
      if (String(url).endsWith('/exports/link')) {
        return {
          ok: true,
          status: 201,
          json: async () => ({
            token: 'tok-123',
            downloadPath: '/exports/download/tok-123',
            filename: 'collegenepal-admin-courses.xlsx',
            expiresInSeconds: 120,
          }),
        } as any;
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ ok: true, id: 'res-1' }),
      } as any;
    }) as any;

    await client.requestUniversityRestore('Restore university access please');
    await client.requestCollegeRestore('Restore college access please');
    await client.updateApplicationStatus('app-1', {
      status: 'REJECTED',
      rejectionRemarks: 'Incomplete marksheet scan',
    });
    await client.answerCollegeQuestion('q-1', 'Morning classes start at 6:30 AM.');
    await client.restoreUniversity('u-1');
    await client.restoreCollege('c-1');
    const link = await client.createExportDownloadLink('courses', 'xlsx', true);

    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      'POST http://localhost:4000/api/v1/universities/me/restore-request',
      'POST http://localhost:4000/api/v1/colleges/me/restore-request',
      'PATCH http://localhost:4000/api/v1/applications/app-1/status',
      'PATCH http://localhost:4000/api/v1/community/questions/q-1/answer',
      'POST http://localhost:4000/api/v1/admin/universities/u-1/restore',
      'POST http://localhost:4000/api/v1/admin/colleges/c-1/restore',
      'POST http://localhost:4000/api/v1/exports/link',
    ]);
    expect(link.url).toBe('http://localhost:4000/api/v1/exports/download/tok-123');
    expect(link.filename).toBe('collegenepal-admin-courses.xlsx');
  });

  it('produces simple English validation messages and never exposes internal schema details', () => {
    const missing = validateApplicationForm({
      fullName: 'Aarav Shrestha',
      email: 'aarav@example.com',
      phone: '',
      gpa: '',
      prevSchool: 'Xavier Academy',
      passingYear: '',
      intake: 'September 2026',
      birthDate: '2005-05-12',
      address: 'Kathmandu',
      consent: true,
    });

    expect(missing.isValid).toBe(false);
    expect(missing.fieldErrors).toEqual({
      phone: 'Please add your phone number.',
      gpa: 'Please enter your GPA or percentage.',
      passingYear: 'Please add your passing year.',
    });
    expect(missing.summaryMessage).toBe(
      'Please fill in or check: Phone number, GPA, Passing year.',
    );

    const rawZodMessage = JSON.stringify([
      { code: 'invalid_string', path: ['collegeProgramId'], message: 'Invalid uuid' },
      { code: 'invalid_string', path: ['phone'], message: 'Invalid' },
      { code: 'too_small', path: ['passingYear'], message: 'Number must be >= 1980' },
    ]);
    const friendlyZod = formatApplicationSubmitError(new Error(rawZodMessage));
    expect(friendlyZod).toBe('Please fill in or check: Phone number, Passing year.');
    expect(friendlyZod).not.toContain('collegeProgramId');
    expect(friendlyZod).not.toContain('invalid_string');

    const safeServerErr = formatApplicationSubmitError(
      new Error('Request failed (500): PrismaClientKnownRequestError on column xyz'),
    );
    expect(safeServerErr).toBe(
      'Could not submit your application. Please check your details and try again.',
    );
  });

  it('builds PDF URLs, creates signed application receipt links, calls changePassword, and validates profile/password forms', async () => {
    const client = new MobileApiClient('http://localhost:4000/api/v1');
    await client.saveTokens('jwt-stu', 'ref-stu');

    expect(client.getOfferingBrochureUrl('off-1')).toBe(
      'http://localhost:4000/api/v1/hub/pdf/offering/off-1',
    );
    expect(client.getCollegePdfUrl('xavier-college')).toBe(
      'http://localhost:4000/api/v1/hub/pdf/college/xavier-college',
    );

    const calls: { url: string; method: string; body: any }[] = [];
    global.fetch = (async (url: string, init?: RequestInit) => {
      calls.push({
        url: String(url),
        method: init?.method || 'GET',
        body: init?.body ? JSON.parse(String(init.body)) : null,
      });
      if (String(url).endsWith('/link')) {
        return {
          ok: true,
          status: 201,
          json: async () => ({
            token: 'rcpt-abc',
            downloadPath: '/hub/pdf/application/download/rcpt-abc',
            filename: 'collegenepal-receipt-app-1.pdf',
            expiresInSeconds: 120,
          }),
        } as any;
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ message: 'Password updated' }),
      } as any;
    }) as any;

    const receipt = await client.createApplicationReceiptLink('app-1');
    expect(receipt.url).toBe('http://localhost:4000/api/v1/hub/pdf/application/download/rcpt-abc');

    await client.changePassword('OldPass@123', 'NewStrongPass@123');
    expect(calls[1]).toEqual({
      url: 'http://localhost:4000/api/v1/auth/change-password',
      method: 'POST',
      body: { currentPassword: 'OldPass@123', newPassword: 'NewStrongPass@123' },
    });

    expect(
      validateStudentProfileForm({
        phone: 'invalid-phone',
        dateOfBirth: '2005-05-12',
        gpa: '3.6',
        passingYear: '2024',
      }),
    ).toBe('Please enter a valid Nepal phone number (e.g., 9841234567).');

    expect(
      validateChangePasswordForm({
        currentPassword: 'OldPass@123',
        newPassword: 'weak',
        confirmPassword: 'weak',
      }),
    ).toBe('New password must be at least 10 characters long.');

    expect(
      formatAuthOrProfileError(
        new Error('Request failed (401): Invalid credentials'),
        'Sign in failed.',
      ),
    ).toBe('Incorrect email or password.');
  });

  it('sends PATCH updateCollegeOffering with eligibility, fees, and scholarships', async () => {
    const client = new MobileApiClient('http://localhost:4000/api/v1');
    await client.saveTokens('jwt-college', 'ref-college');

    let captured: { url: string; method: string; body: any } | null = null;
    global.fetch = (async (url: string, init?: RequestInit) => {
      captured = {
        url: String(url),
        method: init?.method || 'GET',
        body: init?.body ? JSON.parse(String(init.body)) : null,
      };
      return { ok: true, status: 200, json: async () => ({ id: 'off-1' }) } as any;
    }) as any;

    await client.updateCollegeOffering('col-1', 'off-1', {
      seats: 60,
      minGpa: 2.8,
      eligibility: '+2 Science with minimum 2.8 GPA',
      entranceExam: 'IOE Entrance',
      feeStructure: {
        admissionFee: 45000,
        tuitionPerTerm: 80000,
        otherFees: 5000,
        totalEstimatedFee: 690000,
        currency: 'NPR',
      },
      scholarships: [
        {
          title: 'Board Topper Merit',
          type: 'MERIT',
          criteria: '+2 GPA >= 3.8',
          percentage: 75,
          seatsCount: 4,
          minGpa: 3.8,
          meritTier: 'top10',
        },
      ],
    });

    expect(captured).toEqual({
      url: 'http://localhost:4000/api/v1/colleges/col-1/programs/off-1',
      method: 'PATCH',
      body: expect.objectContaining({
        seats: 60,
        minGpa: 2.8,
        eligibility: '+2 Science with minimum 2.8 GPA',
        entranceExam: 'IOE Entrance',
      }),
    });
  });
});
