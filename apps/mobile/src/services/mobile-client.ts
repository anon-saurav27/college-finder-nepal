import {
  CollegeListQuery, collegeListQuerySchema,
  CreateApplicationInput,
  createApplicationSchema,
  CreateInquiryMessageInput,
  createInquiryMessageSchema,
  CreateQuestionInput,
  createQuestionSchema,
  CreateReviewInput,
  createReviewSchema,
  MatcherQueryInput,
  matcherQuerySchema,
  RegisterUserInput,
  SearchFilterQuery,
  searchFilterQuerySchema,
  UpsertStudentProfileInput,
  upsertStudentProfileSchema,
} from '@collegenepal/shared';

export interface CollegeActivity {
  collegeId: string; slug: string; name: string; saved: boolean; interested: boolean; lastViewedAt: string | null;
}
export interface ComparedCollege {
  id: string; name: string; slug: string; location?: string; university?: string; institutionType?: string;
  facilities: string[]; offerings: { name: string; duration: number; admission?: string; fee: number | null; source: string | null; scholarships: string[] }[];
}
export interface Scholarship {
  id: string; title: string; criteria: string; benefit: number; college: string; program: string; offeringId: string; deadline: string | null;
}

export interface SecureStorageAdapter {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
}

/**
 * Default Expo SecureStore-compatible adapter (uses hardware keychain on iOS/Android
 * via expo-secure-store, with an isolated memory store fallback for Jest/Node environments).
 */
export class ExpoSecureTokenStore implements SecureStorageAdapter {
  private readonly store = new Map<string, string>();

  private getNativeSecureStore(): SecureStorageAdapter | null {
    if (
      typeof process !== 'undefined' &&
      process.env &&
      process.env.JEST_WORKER_ID
    ) {
      return null;
    }
    try {
      return require('expo-secure-store') as SecureStorageAdapter;
    } catch {
      return null;
    }
  }

  async getItemAsync(key: string): Promise<string | null> {
    const native = this.getNativeSecureStore();
    if (native) {
      try {
        return await native.getItemAsync(key);
      } catch {
        // Fall back to memory store
      }
    }
    return this.store.get(key) ?? null;
  }

  async setItemAsync(key: string, value: string): Promise<void> {
    this.store.set(key, value);
    const native = this.getNativeSecureStore();
    if (native) {
      try {
        await native.setItemAsync(key, value);
      } catch {
        // Already cached in memory store
      }
    }
  }

  async deleteItemAsync(key: string): Promise<void> {
    this.store.delete(key);
    const native = this.getNativeSecureStore();
    if (native) {
      try {
        await native.deleteItemAsync(key);
      } catch {
        // Already deleted from memory store
      }
    }
  }
}

/**
 * Offline cache manager for viewed colleges, universities, and programs.
 */
export class OfflineViewCache {
  private readonly cache = new Map<string, { timestamp: number; data: any }>();
  private readonly maxItems = 50;

  saveViewedItem(type: 'college' | 'university' | 'offering', id: string, data: any): void {
    const key = `${type}:${id}`;
    if (this.cache.size >= this.maxItems && !this.cache.has(key)) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey) this.cache.delete(oldestKey);
    }
    this.cache.set(key, { timestamp: Date.now(), data });
  }

  getViewedItem(type: 'college' | 'university' | 'offering', id: string): any | null {
    return this.cache.get(`${type}:${id}`)?.data ?? null;
  }

  clear() { this.cache.clear(); }

  listAllViewed(): any[] {
    return Array.from(this.cache.values())
      .sort((a, b) => b.timestamp - a.timestamp)
      .map((v) => v.data);
  }
}

/**
 * Validates incoming mobile deep links (`collegenepal://...`) to prevent open redirect / injection attacks.
 */
export function validateDeepLink(url: string): {
  valid: boolean;
  screen?: 'OfferingDetail' | 'CollegeDetail' | 'UniversityDetail' | 'Search';
  paramId?: string;
} {
  if (!url || typeof url !== 'string') return { valid: false };
  const match = /^collegenepal:\/\/(offerings|colleges|universities|search)(?:\/([a-zA-Z0-9-]+))?$/.exec(
    url.trim(),
  );
  if (!match) return { valid: false };

  const [, route, paramId] = match;
  if (route === 'offerings' && paramId) {
    return { valid: true, screen: 'OfferingDetail', paramId };
  }
  if (route === 'colleges' && paramId) {
    return { valid: true, screen: 'CollegeDetail', paramId };
  }
  if (route === 'universities' && paramId) {
    return { valid: true, screen: 'UniversityDetail', paramId };
  }
  if (route === 'search') {
    return { valid: true, screen: 'Search' };
  }
  return { valid: false };
}

export class MobileApiClient {
  private readonly apiUrl: string;
  public readonly secureStore: SecureStorageAdapter;
  public readonly offlineCache: OfflineViewCache;
  public onSessionCleared?: () => void;
  public currentUser: any | null = null;

  constructor(
    apiUrl = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000/api/v1',
    secureStore: SecureStorageAdapter = new ExpoSecureTokenStore(),
    offlineCache: OfflineViewCache = new OfflineViewCache(),
  ) {
    this.apiUrl = apiUrl.replace(/\/+$/, '');
    this.secureStore = secureStore;
    this.offlineCache = offlineCache;
  }

  async saveTokens(accessToken: string, refreshToken: string): Promise<void> {
    await this.secureStore.setItemAsync('cn_mobile_access_token', accessToken);
    await this.secureStore.setItemAsync('cn_mobile_refresh_token', refreshToken);
  }

  async clearTokens(): Promise<void> {
    this.currentUser = null;
    this.offlineCache.clear();
    await this.secureStore.deleteItemAsync('cn_mobile_access_token');
    await this.secureStore.deleteItemAsync('cn_mobile_refresh_token');
    this.onSessionCleared?.();
  }

  async getAccessToken(): Promise<string | null> {
    return this.secureStore.getItemAsync('cn_mobile_access_token');
  }

  async getRefreshToken(): Promise<string | null> {
    return this.secureStore.getItemAsync('cn_mobile_refresh_token');
  }

  buildValidatedSearchQuery(rawQuery: Partial<SearchFilterQuery>): SearchFilterQuery {
    return searchFilterQuerySchema.parse(rawQuery);
  }

  validateApplicationBeforeSubmit(input: CreateApplicationInput): CreateApplicationInput {
    return createApplicationSchema.parse(input);
  }

  private async requestJson<T = any>(
    path: string,
    init: RequestInit = {},
    allowRefresh = true,
  ): Promise<T> {
    const token = await this.getAccessToken();
    const headers: Record<string, string> = {
      ...(init.headers as Record<string, string> | undefined),
    };
    if (token && !headers.Authorization) {
      headers.Authorization = `Bearer ${token}`;
    }
    if (typeof init.body === 'string' && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    const res = await fetch(`${this.apiUrl}${path}`, {
      ...init,
      credentials: 'omit',
      headers,
    });

    if (res.status === 401 && allowRefresh) {
      const refreshed = await this.refreshAccessToken();
      if (refreshed) {
        return this.requestJson<T>(path, init, false);
      }
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.message || `Request failed (${res.status})`);
    }
    return data as T;
  }

  private refreshing: Promise<boolean> | null = null;

  refreshAccessToken(): Promise<boolean> {
    if (!this.refreshing) this.refreshing = this.rotateTokens().finally(() => { this.refreshing = null; });
    return this.refreshing;
  }

  private async rotateTokens(): Promise<boolean> {
    const refreshToken = await this.getRefreshToken();
    if (!refreshToken) return false;
    try {
      const res = await fetch(`${this.apiUrl}/auth/refresh`, {
      credentials: 'omit',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) await this.clearTokens();
        return false;
      }
      const data = await res.json();
      if (data?.accessToken && data?.refreshToken) {
        await this.saveTokens(data.accessToken, data.refreshToken);
        if (data.user) this.currentUser = data.user;
        return true;
      }
    } catch {
      // Network offline
    }
    return false;
  }

  async login(
    role: 'user' | 'college' | 'university' | 'admin',
    email: string,
    password: string,
  ) {
    const res = await fetch(`${this.apiUrl}/auth/login/${role}`, {
      credentials: 'omit',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        password,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.message || `Login failed (${res.status})`);
    }
    if (data?.accessToken && data?.refreshToken) {
      await this.saveTokens(data.accessToken, data.refreshToken);
    }
    this.currentUser = data.user ?? null;
    return data;
  }

  async register(payload: RegisterUserInput) {
    return this.requestJson('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }, false);
  }

  async logout(): Promise<void> {
    if (this.refreshing) await this.refreshing;
    const refreshToken = await this.getRefreshToken();
    try {
      await fetch(`${this.apiUrl}/auth/logout`, {
      credentials: 'omit',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
    } catch {
      // Clear local secure store even if offline
    }
    await this.clearTokens();
  }

  async getHome() {
    return this.requestJson('/search/home');
  }

  async getSuggestions(q: string) {
    const trimmed = q.trim();
    if (trimmed.length < 2) {
      return { query: '', tookMs: 0, programs: [], colleges: [], universities: [] };
    }
    return this.requestJson(`/search/suggest?q=${encodeURIComponent(trimmed)}`);
  }

  async getUniversities(page = 1, limit = 20, q?: string) {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
    });
    if (q && q.trim()) params.set('q', q.trim());
    return this.requestJson(`/universities?${params.toString()}`);
  }

  async getColleges(page = 1, limit = 20, q?: string, filters: Partial<CollegeListQuery> = {}) {
    const query = collegeListQuerySchema.parse({ ...filters, page, limit, q });
    const params = new URLSearchParams();
    for (const [key,value] of Object.entries(query)) {
      if (value !== undefined && (key !== 'sortOrder' || filters.sortOrder)) params.set(key,String(value));
    }
    return this.requestJson(`/colleges?${params.toString()}`);
  }

  async getCollegeDetail(idOrSlug: string) {
    try {
      const detail = await this.requestJson(`/colleges/${encodeURIComponent(idOrSlug)}`);
      this.offlineCache.saveViewedItem('college', idOrSlug, detail);
      return detail;
    } catch (err) {
      const cached = this.offlineCache.getViewedItem('college', idOrSlug);
      if (cached) return { ...cached, _fromOfflineCache: true };
      throw err;
    }
  }

  async getUniversityDetail(idOrSlug: string) {
    try {
      const detail = await this.requestJson(`/universities/${encodeURIComponent(idOrSlug)}`);
      this.offlineCache.saveViewedItem('university', idOrSlug, detail);
      return detail;
    } catch (err) {
      const cached = this.offlineCache.getViewedItem('university', idOrSlug);
      if (cached) return { ...cached, _fromOfflineCache: true };
      throw err;
    }
  }

  async searchOfferings(rawQuery: Partial<SearchFilterQuery> = {}) {
    const validated = this.buildValidatedSearchQuery(rawQuery);
    const params = new URLSearchParams();
    Object.entries(validated).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        params.set(k, String(v));
      }
    });
    return this.requestJson(`/search/offerings?${params.toString()}`);
  }

  async getOfferingDetail(id: string) {
    try {
      const detail = await this.requestJson(`/colleges/offerings/${encodeURIComponent(id)}`);
      this.offlineCache.saveViewedItem('offering', id, detail);
      return detail;
    } catch (err) {
      const cached = this.offlineCache.getViewedItem('offering', id);
      if (cached) return { ...cached, _fromOfflineCache: true };
      throw err;
    }
  }

  async getCollegeLocations() {
    return this.requestJson<{id:string;name:string;districts:{id:string;name:string;cities:{id:string;name:string}[]}[]}[]>('/colleges/locations');
  }

  async getCollegeActivity() {
    return this.requestJson<CollegeActivity[]>('/student/colleges');
  }

  async updateCollegeActivity(id: string, update: { saved?: boolean; interested?: boolean; viewed?: true }) {
    return this.requestJson<Omit<CollegeActivity, 'slug' | 'name'>>('/student/colleges/' + encodeURIComponent(id), {
      method: 'PUT', body: JSON.stringify(update),
    });
  }

  async compareColleges(slugs: string[]) {
    const unique = [...new Set(slugs)];
    if (unique.length < 2 || unique.length > 4) throw new Error('Choose two to four colleges.');
    return this.requestJson<ComparedCollege[]>('/colleges/compare?slugs=' + encodeURIComponent(unique.join(',')));
  }

  async getScholarships(page: number, q: string) {
    return this.requestJson<{data: Scholarship[]; totalPages: number}>(`/hub/scholarships?page=${page}&q=${encodeURIComponent(q.trim())}`);
  }

  async restoreSession() {
    if (!await this.getAccessToken()) return;
    this.currentUser = await this.requestJson('/auth/me');
  }

  async getFavorites() {
    const first = await this.requestJson('/favorites?limit=50');
    if (!Array.isArray(first.data) || !first.meta || first.meta.totalPages <= 1) return first;
    const data = [...first.data];
    for (let page = 2; page <= first.meta.totalPages; page++) {
      const next = await this.requestJson(`/favorites?page=${page}&limit=50`);
      data.push(...next.data);
    }
    return {...first,data};
  }

  async toggleFavorite(collegeProgramId: string, isCurrentlySaved: boolean) {
    return this.requestJson(`/favorites/${encodeURIComponent(collegeProgramId)}`, {
      method: isCurrentlySaved ? 'DELETE' : 'POST',
    });
  }

  async getMyApplications(page = 1, limit = 20) {
    return this.requestJson(`/applications/my?page=${page}&limit=${limit}`);
  }

  async submitApplication(input: CreateApplicationInput, documents: {uri:string;name:string;type:string}[] = []) {
    const validated = this.validateApplicationBeforeSubmit(input);
    if (!documents.length) return this.requestJson('/applications', {
      method: 'POST', body: JSON.stringify(validated),
    });
    const form = new FormData();
    for (const [key,value] of Object.entries(validated)) {
      if (value != null) form.append(key, String(value));
    }
    // React Native resolves file URIs when it serializes multipart requests.
    for (const doc of documents) form.append('documents', doc as unknown as Blob);
    return this.requestJson('/applications', { method: 'POST', body: form });
  }

  async withdrawApplication(applicationId: string) {
    return this.requestJson(`/applications/${encodeURIComponent(applicationId)}/withdraw`, {
      method: 'POST',
    });
  }

  async getExams() {
    return this.requestJson('/hub/exams');
  }

  async getStudentProfile() {
    return this.requestJson('/hub/student-profile');
  }

  async updateStudentProfile(rawInput: UpsertStudentProfileInput) {
    const validated = upsertStudentProfileSchema.parse(rawInput);
    return this.requestJson('/hub/student-profile', {
      method: 'PUT',
      body: JSON.stringify(validated),
    });
  }

  async recommendOfferings(rawInput: Partial<MatcherQueryInput>) {
    const validated = matcherQuerySchema.parse(rawInput);
    return this.requestJson('/search/recommend', {
      method: 'POST',
      body: JSON.stringify(validated),
    });
  }

  async compareOfferings(ids: string[]) {
    const clean = ids.slice(0, 3).filter(Boolean);
    return this.requestJson(`/search/compare?ids=${encodeURIComponent(clean.join(','))}`);
  }

  getOfferingBrochureUrl(offeringId: string): string {
    return `${this.apiUrl}/hub/pdf/offering/${encodeURIComponent(offeringId)}`;
  }

  async getCollegeReviews(collegeId: string) {
    return this.requestJson(`/community/colleges/${encodeURIComponent(collegeId)}/reviews`);
  }

  async createCollegeReview(collegeId: string, rawInput: CreateReviewInput) {
    const validated = createReviewSchema.parse(rawInput);
    return this.requestJson(`/community/colleges/${encodeURIComponent(collegeId)}/reviews`, {
      method: 'POST',
      body: JSON.stringify(validated),
    });
  }

  async getCollegeQuestions(collegeId: string) {
    return this.requestJson(`/community/colleges/${encodeURIComponent(collegeId)}/questions`);
  }

  async askCollegeQuestion(collegeId: string, rawInput: CreateQuestionInput) {
    const validated = createQuestionSchema.parse(rawInput);
    return this.requestJson(`/community/colleges/${encodeURIComponent(collegeId)}/questions`, {
      method: 'POST',
      body: JSON.stringify(validated),
    });
  }

  async getCollegeInquiryThreads(collegeId: string) {
    return this.requestJson(`/community/inquiries/college/${encodeURIComponent(collegeId)}`);
  }

  async sendInquiryMessage(collegeId: string, rawInput: CreateInquiryMessageInput) {
    const validated = createInquiryMessageSchema.parse(rawInput);
    return this.requestJson(`/community/inquiries/college/${encodeURIComponent(collegeId)}`, {
      method: 'POST',
      body: JSON.stringify(validated),
    });
  }

  async getMyInquiries() {
    return this.requestJson('/community/inquiries/me');
  }
}
