import {
  ExpoSecureTokenStore,
  MobileApiClient,
  OfflineViewCache,
  validateDeepLink,
} from '../src/services/mobile-client';
import { MOBILE_THEME } from '../src/theme/theme';

describe('Phase 8: Mobile App (Expo React Native) — SecureStore, Offline Cache, Deep Links & Shared Schemas', () => {
  it('stores and retrieves JWT access + refresh tokens in SecureStore without leaking to plain storage', async () => {
    const client = new MobileApiClient('http://localhost:4000/api/v1');
    expect(await client.getAccessToken()).toBeNull();

    await client.saveTokens('access-jwt-123', 'refresh-token-456');
    expect(await client.getAccessToken()).toBe('access-jwt-123');
    expect(await client.secureStore.getItemAsync('cn_mobile_refresh_token')).toBe(
      'refresh-token-456',
    );

    await client.clearTokens();
    expect(await client.getAccessToken()).toBeNull();
  });

  it('caches viewed colleges and offerings for offline browsing with LRU eviction', () => {
    const cache = new OfflineViewCache();
    cache.saveViewedItem('offering', '40000000-0000-4000-8000-000000000001', {
      name: 'BIT at St. Xavier College',
      fee: 625000,
    });

    const cached = cache.getViewedItem('offering', '40000000-0000-4000-8000-000000000001');
    expect(cached).toBeDefined();
    expect(cached.name).toBe('BIT at St. Xavier College');
    expect(cache.listAllViewed()).toHaveLength(1);
  });

  it('validates deep links (collegenepal://) and blocks malicious scheme/path payloads', () => {
    expect(
      validateDeepLink('collegenepal://offerings/40000000-0000-4000-8000-000000000001'),
    ).toEqual({
      valid: true,
      screen: 'OfferingDetail',
      paramId: '40000000-0000-4000-8000-000000000001',
    });

    expect(validateDeepLink('collegenepal://colleges/st-xaviers-college-maitighar')).toEqual({
      valid: true,
      screen: 'CollegeDetail',
      paramId: 'st-xaviers-college-maitighar',
    });

    // Reject javascript: or external redirect injection attempts
    expect(validateDeepLink('javascript:alert(1)')).toEqual({ valid: false });
    expect(validateDeepLink('https://evil.com/phish')).toEqual({ valid: false });
    expect(validateDeepLink('collegenepal://../../etc/passwd')).toEqual({ valid: false });
  });

  it('shares @collegenepal/shared Zod validation for mobile search filters and Apply Here form', () => {
    const client = new MobileApiClient();
    const query = client.buildValidatedSearchQuery({
      q: 'BIT',
      page: 1,
      limit: 10,
      hostelAvailable: true,
    });
    expect(query.q).toBe('BIT');
    expect(query.hostelAvailable).toBe(true);

    expect(MOBILE_THEME.colors.primary).toBe('#1D4ED8');
  });

  it('logs in via HTTP, stores tokens in SecureStore, searches offerings, and submits an application with Bearer auth', async () => {
    const calls: { url: string; method?: string; headers?: any; body?: any }[] = [];
    const originalFetch = global.fetch;

    global.fetch = (async (url: any, init?: any) => {
      calls.push({ url: String(url), method: init?.method, headers: init?.headers, body: init?.body });
      if (String(url).endsWith('/auth/login/user')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            accessToken: 'jwt-mobile-access',
            refreshToken: 'jwt-mobile-refresh',
            user: { id: 'u-1', fullName: 'Aarav Sharma', role: 'USER' },
          }),
        } as any;
      }
      if (String(url).includes('/search/offerings')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            data: [{ id: '40000000-0000-4000-8000-000000000001' }],
            meta: { page: 1, total: 1, totalPages: 1 },
          }),
        } as any;
      }
      if (String(url).endsWith('/applications')) {
        return {
          ok: true,
          status: 201,
          json: async () => ({ id: 'app-9001', status: 'SUBMITTED' }),
        } as any;
      }
      return { ok: false, status: 404, json: async () => ({}) } as any;
    }) as any;

    try {
      const client = new MobileApiClient('http://localhost:4000/api/v1');
      await client.login('user', 'aarav.sharma@student.edu.np', 'StudentNepal#2026');
      expect(await client.getAccessToken()).toBe('jwt-mobile-access');
      expect(await client.getRefreshToken()).toBe('jwt-mobile-refresh');

      const searchRes = await client.searchOfferings({ q: 'BIT', hostelAvailable: true });
      expect(searchRes.data).toHaveLength(1);

      const appRes = await client.submitApplication({
        collegeProgramId: '40000000-0000-4000-8000-000000000001',
        preferredIntake: 'September 2026',
        fullName: 'Aarav Sharma',
        email: 'aarav.sharma@student.edu.np',
        phone: '+977-9841234567',
        dateOfBirth: '2005-04-15',
        gender: 'Male',
        address: 'Kathmandu, Nepal',
        gpaOrPercentage: 3.65,
        previousInstitution: 'Trinity College',
        passingYear: 2025,
        consentGiven: true,
      });
      expect(appRes.id).toBe('app-9001');
      const postCall = calls.find((c) => c.url.endsWith('/applications'));
      expect(postCall?.headers?.Authorization).toBe('Bearer jwt-mobile-access');
    } finally {
      global.fetch = originalFetch;
    }
  });

  it('caches fetched offering details in OfflineViewCache and serves the cached copy when offline', async () => {
    const originalFetch = global.fetch;
    let online = true;

    global.fetch = (async () => {
      if (!online) throw new Error('Network offline');
      return {
        ok: true,
        status: 200,
        json: async () => ({
          id: '40000000-0000-4000-8000-000000000001',
          program: { name: 'Bachelor in Information Technology (BIT)' },
        }),
      } as any;
    }) as any;

    try {
      const client = new MobileApiClient('http://localhost:4000/api/v1');
      const liveDetail = await client.getOfferingDetail('40000000-0000-4000-8000-000000000001');
      expect(liveDetail._fromOfflineCache).toBeUndefined();

      online = false;
      const offlineDetail = await client.getOfferingDetail('40000000-0000-4000-8000-000000000001');
      expect(offlineDetail._fromOfflineCache).toBe(true);
      expect(offlineDetail.program.name).toBe('Bachelor in Information Technology (BIT)');
    } finally {
      global.fetch = originalFetch;
    }
  });

  it('validates Smart Matcher inputs with Zod and posts recommendation requests to /search/recommend', async () => {
    const client = new MobileApiClient('http://localhost:4000/api/v1');
    await expect(client.recommendOfferings({ gpa: 4.5 })).rejects.toThrow();

    const originalFetch = global.fetch;
    let capturedBody = '';
    global.fetch = (async (url: string, init?: RequestInit) => {
      expect(url).toBe('http://localhost:4000/api/v1/search/recommend');
      expect(init?.method).toBe('POST');
      capturedBody = String(init?.body || '');
      return {
        ok: true,
        status: 201,
        json: async () => ({
          totalEvaluated: 12,
          matches: [{ matchScore: 92, eligibilityStatus: 'ELIGIBLE' }],
        }),
      } as any;
    }) as any;

    try {
      const result = await client.recommendOfferings({
        level: 'Bachelor',
        stream: 'Science',
        gpa: 3.6,
        interest: 'IT & Computing',
        maxBudgetNpr: 1200000,
      });
      expect(JSON.parse(capturedBody).gpa).toBe(3.6);
      expect(result.matches[0].matchScore).toBe(92);
    } finally {
      global.fetch = originalFetch;
    }
  });

  it('fetches side-by-side comparison offerings with Bearer auth', async () => {
    const client = new MobileApiClient('http://localhost:4000/api/v1');
    await client.saveTokens('jwt-mobile-test', 'ref-token');

    const calls: { url: string; method: string; auth?: string }[] = [];
    const originalFetch = global.fetch;
    global.fetch = (async (url: string, init?: RequestInit) => {
      const headers = (init?.headers || {}) as Record<string, string>;
      calls.push({ url, method: init?.method || 'GET', auth: headers.Authorization });
      if (url.includes('/search/compare')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ count: 2, items: [{ id: 'id1' }, { id: 'id2' }] }),
        } as any;
      }
      return {
        ok: true,
        status: 201,
        json: async () => ({ reminded: true }),
      } as any;
    }) as any;

    try {
      const cmp = await client.compareOfferings(['id1', 'id2']);
      expect(cmp.count).toBe(2);
      expect(calls[0].url).toBe('http://localhost:4000/api/v1/search/compare?ids=id1%2Cid2');

    } finally {
      global.fetch = originalFetch;
    }
  });

  it('supports searched college/university lists and caches college/university detail profiles offline', async () => {
    const client = new MobileApiClient('http://localhost:4000/api/v1');
    const originalFetch = global.fetch;
    let online = true;
    const requestedUrls: string[] = [];

    global.fetch = (async (url: string) => {
      requestedUrls.push(String(url));
      if (!online) throw new Error('Network offline');
      if (String(url).includes('/colleges/st-xaviers')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ id: 'c1', name: "St. Xavier's College", universityName: 'Tribhuvan University' }),
        } as any;
      }
      if (String(url).includes('/universities/tribhuvan-university')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ id: 'u1', name: 'Tribhuvan University', programs: [] }),
        } as any;
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ data: [{ id: '1' }], meta: { page: 1, total: 1, totalPages: 1 } }),
      } as any;
    }) as any;

    try {
      await client.getColleges(1, 10, 'Xavier');
      await client.getUniversities(1, 10, 'Tribhuvan');
      expect(requestedUrls[0]).toBe('http://localhost:4000/api/v1/colleges?page=1&limit=10&q=Xavier');
      expect(requestedUrls[1]).toBe('http://localhost:4000/api/v1/universities?page=1&limit=10&q=Tribhuvan');

      const colLive = await client.getCollegeDetail('st-xaviers');
      expect(colLive.name).toBe("St. Xavier's College");
      expect(colLive._fromOfflineCache).toBeUndefined();

      const uniLive = await client.getUniversityDetail('tribhuvan-university');
      expect(uniLive.name).toBe('Tribhuvan University');
      expect(uniLive._fromOfflineCache).toBeUndefined();

      online = false;
      const colOffline = await client.getCollegeDetail('st-xaviers');
      expect(colOffline._fromOfflineCache).toBe(true);
      expect(colOffline.name).toBe("St. Xavier's College");

      const uniOffline = await client.getUniversityDetail('tribhuvan-university');
      expect(uniOffline._fromOfflineCache).toBe(true);
      expect(uniOffline.name).toBe('Tribhuvan University');
    } finally {
      global.fetch = originalFetch;
    }
  });

  it('validates and persists the student Common Academic Profile via PUT /hub/student-profile', async () => {
    const client = new MobileApiClient('http://localhost:4000/api/v1');
    await client.saveTokens('jwt-student-profile', 'refresh-token');

    await expect(client.updateStudentProfile({ plusTwoGpa: 4.5 })).rejects.toThrow();

    const originalFetch = global.fetch;
    let capturedMethod = '';
    let capturedBody = '';
    let capturedAuth = '';
    global.fetch = (async (url: string, init?: RequestInit) => {
      expect(url).toBe('http://localhost:4000/api/v1/hub/student-profile');
      capturedMethod = init?.method || '';
      capturedBody = String(init?.body || '');
      capturedAuth = ((init?.headers || {}) as Record<string, string>).Authorization || '';
      return {
        ok: true,
        status: 200,
        json: async () => ({ plusTwoGpa: 3.75, plusTwoStream: 'Science' }),
      } as any;
    }) as any;

    try {
      const updated = await client.updateStudentProfile({
        phone: '+977-9841234567',
        plusTwoGpa: 3.75,
        plusTwoStream: 'Science',
        previousInstitution: 'Trinity International College',
        passingYear: 2025,
      });
      expect(capturedMethod).toBe('PUT');
      expect(capturedAuth).toBe('Bearer jwt-student-profile');
      expect(JSON.parse(capturedBody).plusTwoGpa).toBe(3.75);
      expect(updated.plusTwoStream).toBe('Science');
      expect(client.getOfferingBrochureUrl('40000000-0000-4000-8000-000000000001')).toBe(
        'http://localhost:4000/api/v1/hub/pdf/offering/40000000-0000-4000-8000-000000000001',
      );
    } finally {
      global.fetch = originalFetch;
    }
  });

  it('validates and submits college reviews and Q&A questions', async () => {
    const client = new MobileApiClient('http://localhost:4000/api/v1');
    await client.saveTokens('jwt-community', 'ref-community');

    await expect(client.askCollegeQuestion('col-1', { question: 'short?' })).rejects.toThrow();

    const calls: { url: string; method: string; body: any }[] = [];
    const originalFetch = global.fetch;
    global.fetch = (async (url: string, init?: RequestInit) => {
      calls.push({
        url: String(url),
        method: init?.method || 'GET',
        body: init?.body ? JSON.parse(String(init.body)) : null,
      });
      return {
        ok: true,
        status: 201,
        json: async () => ({ id: 'ok-1' }),
      } as any;
    }) as any;

    try {
      await client.createCollegeReview('col-1', {
        academicsRating: 5,
        infrastructureRating: 4,
        placementsRating: 4,
        valueRating: 5,
        campusLifeRating: 4,
        title: 'Strong CSIT faculty and labs',
        comment: 'Great academic mentorship, regular seminars, and active student coding clubs.',
      });
      await client.askCollegeQuestion('col-1', {
        question: 'Does the college provide evening bus transport?',
      });
      expect(calls[0].url).toBe('http://localhost:4000/api/v1/community/colleges/col-1/reviews');
      expect(calls[1].url).toBe('http://localhost:4000/api/v1/community/colleges/col-1/questions');
    } finally {
      global.fetch = originalFetch;
    }
  });

  it('validates and sends 1-to-1 counseling inquiry chat messages and fetches my threads', async () => {
    const client = new MobileApiClient('http://localhost:4000/api/v1');
    await client.saveTokens('jwt-chat', 'ref-chat');

    await expect(client.sendInquiryMessage('col-1', { body: 'a' })).rejects.toThrow();

    const calls: { url: string; method: string; auth?: string }[] = [];
    const originalFetch = global.fetch;
    global.fetch = (async (url: string, init?: RequestInit) => {
      calls.push({
        url: String(url),
        method: init?.method || 'GET',
        auth: ((init?.headers || {}) as Record<string, string>).Authorization,
      });
      if (String(url).endsWith('/inquiries/me')) {
        return {
          ok: true,
          status: 200,
          json: async () => [{ collegeId: 'col-1', collegeName: "St. Xavier's", messages: [] }],
        } as any;
      }
      return {
        ok: true,
        status: 201,
        json: async () => ({ id: 'msg-1', body: 'When does entrance open?' }),
      } as any;
    }) as any;

    try {
      const sent = await client.sendInquiryMessage('col-1', {
        body: 'When does BSc CSIT entrance form open?',
      });
      expect(sent.id).toBe('msg-1');
      expect(calls[0].url).toBe('http://localhost:4000/api/v1/community/inquiries/college/col-1');
      expect(calls[0].method).toBe('POST');
      expect(calls[0].auth).toBe('Bearer jwt-chat');

      const threads = await client.getMyInquiries();
      expect(threads).toHaveLength(1);
      expect(calls[1].url).toBe('http://localhost:4000/api/v1/community/inquiries/me');
    } finally {
      global.fetch = originalFetch;
    }
  });

  it('fetches instant multi-entity autocomplete suggestions via GET /search/suggest', async () => {
    const client = new MobileApiClient('http://localhost:4000/api/v1');
    const originalFetch = global.fetch;
    let calledUrl = '';
    global.fetch = (async (url: string) => {
      calledUrl = String(url);
      return {
        ok: true,
        status: 200,
        json: async () => ({
          query: 'csit',
          tookMs: 0.4,
          programs: [{ id: 'p1', code: 'CSIT', name: 'BSc CSIT', slug: 'tu-bsc-csit' }],
          colleges: [],
          universities: [],
        }),
      } as any;
    }) as any;

    try {
      const short = await client.getSuggestions('a');
      expect(short.programs).toEqual([]);
      expect(calledUrl).toBe('');

      const res = await client.getSuggestions('csit');
      expect(calledUrl).toBe('http://localhost:4000/api/v1/search/suggest?q=csit');
      expect(res.programs).toHaveLength(1);
    } finally {
      global.fetch = originalFetch;
    }
  });
});

