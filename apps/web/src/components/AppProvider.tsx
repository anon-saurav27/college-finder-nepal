'use client';

import { readPagedRows } from '@/lib/api-data';
import type { AdmissionAward } from '@collegenepal/shared';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { DICTIONARY, Locale } from '@/i18n/dictionary';
import {
  API_BASE_URL,
  FALLBACK_OFFERINGS,
  OfferingItem,
  normalizeOffering,
} from '@/lib/api-data';

export interface AuthSession {
  user: {
    id: string;
    email: string;
    fullName: string;
    role: 'ADMIN' | 'UNIVERSITY' | 'COLLEGE' | 'USER';
    status: string;
    universityId?: string | null;
    collegeId?: string | null;
    institutionDeleted?: boolean;
    deletedInstitutionType?: 'UNIVERSITY' | 'COLLEGE' | null;
    deletedInstitutionId?: string | null;
    deletedInstitutionName?: string | null;
    deletedAt?: string | null;
    restoreRequested?: boolean;
    restoreRequestedAt?: string | null;
  };
  accessToken: string;
}

export interface ApplicationDocLink {
  id: string;
  docType: string;
  originalName: string;
  signedDownloadUrl: string;
}

export interface SubmittedApplicationItem {
  award?: AdmissionAward | null;
  id: string;
  collegeProgramId: string;
  offering: OfferingItem;
  preferredIntake: string;
  fullName: string;
  email: string;
  phone: string;
  gpaOrPercentage: number;
  previousInstitution: string;
  passingYear: number;
  status: 'SUBMITTED' | 'UNDER_REVIEW' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN';
  documentNames: string[];
  documents?: ApplicationDocLink[];
  collegeInternalNotes?: string | null;
  rejectionRemarks?: string | null;
  createdAt: string;
}

interface ActionResult {
  ok: boolean;
  error?: string;
}

interface AppContextValue {
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: (key: string) => string;
  apiOnline: boolean;
  darkMode: boolean;
  toggleDarkMode: () => void;
  session: AuthSession | null;
  setSession: (s: AuthSession | null) => void;
  logout: () => Promise<void>;
  favorites: string[];
  favoritesVersion: number;
  refreshFavorites: () => Promise<void>;
  toggleFavorite: (collegeProgramId: string) => Promise<void>;
  compareIds: string[];
  toggleCompare: (collegeProgramId: string) => { ok: boolean; reason?: string };
  clearCompare: () => void;
  applications: SubmittedApplicationItem[];
  refreshApplications: () => Promise<void>;
  addApplication: (app: SubmittedApplicationItem) => void;
  updateApplicationStatusLocal: (
    id: string,
    status: SubmittedApplicationItem['status'],
    notes?: string,
    award?: AdmissionAward,
    rejectionRemarks?: string,
  ) => Promise<ActionResult>;
  deleteApplicationLocal: (id: string) => Promise<ActionResult>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function mapApiApplication(a: any): SubmittedApplicationItem {
  const offering = a?.offering
    ? normalizeOffering(a.offering)
    : FALLBACK_OFFERINGS.find((o) => o.id === a?.collegeProgramId) || FALLBACK_OFFERINGS[0];
  const docs: ApplicationDocLink[] = Array.isArray(a?.documents)
    ? a.documents.map((d: any) => ({
        id: d.id,
        docType: d.docType || 'OTHER',
        originalName: d.originalName,
        signedDownloadUrl: d.signedDownloadUrl || '',
      }))
    : [];

  return {
    id: a.id,
    collegeProgramId: a.collegeProgramId,
    offering,
    preferredIntake: a.preferredIntake,
    fullName: a.fullName,
    email: a.email,
    phone: a.phone,
    gpaOrPercentage: Number(a.gpaOrPercentage),
    previousInstitution: a.previousInstitution,
    passingYear: Number(a.passingYear),
    status: a.status,
    documentNames: docs.map((d) => d.originalName),
    documents: docs,
    collegeInternalNotes: a.collegeInternalNotes ?? null,
    rejectionRemarks: a.rejectionRemarks ?? null,
    award: a.award ?? null,
    createdAt: a.createdAt || new Date().toISOString(),
  };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocale] = useState<Locale>('en');
  const [apiOnline, setApiOnline] = useState<boolean>(false);
  const [darkMode, setDarkMode] = useState(false);
  const [session, setSessionState] = useState<AuthSession | null>(null);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [favoritesVersion, setFavoritesVersion] = useState(0);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [applications, setApplications] = useState<SubmittedApplicationItem[]>([]);

  const authVersion = useRef(0);
  const activeToken = useRef(session?.accessToken);
  activeToken.current = session?.accessToken;
  useEffect(() => {
    let active = true;
    const renew = async () => {
      const version = authVersion.current;
      const work = async () => {
        const csrf = document.cookie.split('; ').find(c => c.startsWith('cn_csrf_token='))?.split('=')[1];
        if (!csrf || !active || version !== authVersion.current) return;
        const res = await fetch(API_BASE_URL + '/auth/refresh',{method:'POST',credentials:'include',cache:'no-store',headers:{'X-CSRF-Token':csrf}});
        if (!active || version !== authVersion.current) return;
        if (res.status === 401) { setSessionState(null); setApplications([]); setFavorites([]); }
        if (res.ok) { const data = await res.json(); if (active && version === authVersion.current) setSessionState({user:data.user,accessToken:data.accessToken}); }
      };
      try {
        if (navigator.locks) await navigator.locks.request('edupool-refresh',work); else await work();
      } catch {}
    };
    void renew();
    const timer = window.setInterval(renew, 12 * 60 * 1000);
    try {
      localStorage.removeItem('cn_session');
      const savedFavs = localStorage.getItem('cn_favorites');
      if (savedFavs) setFavorites(JSON.parse(savedFavs));
      localStorage.removeItem('cn_applications');
    } catch {
      // Ignore storage errors
    }

    fetch(`${API_BASE_URL}/health`, { cache: 'no-store' })
      .then((res) => {
        if (res.ok) setApiOnline(true);
      })
      .catch(() => setApiOnline(false));
    return () => { active=false; window.clearInterval(timer); };
  }, []);

  const refreshApplications = useCallback(async () => {
    if (!session?.accessToken || session.accessToken === 'demo-jwt-token') return;

    const appsEndpoint =
      session.user.role === 'COLLEGE' && session.user.collegeId
        ? `${API_BASE_URL}/applications/college/${session.user.collegeId}?limit=50`
        : session.user.role === 'USER' || session.user.role === 'ADMIN'
          ? `${API_BASE_URL}/applications/my?limit=50`
          : null;

    if (!appsEndpoint) return;

    try {
      const rows = await readPagedRows(appsEndpoint, {
        headers: { Authorization: `Bearer ${session.accessToken}` },
        cache: 'no-store',
      });
      const mapped = rows.map(mapApiApplication);
      if (session.accessToken === activeToken.current) setApplications(mapped);
    } catch {
      // Ignore transient network errors
    }
  }, [session]);

  const refreshFavorites = useCallback(async () => {
    if (!session?.accessToken || session.accessToken === 'demo-jwt-token') return;
    const tokenSnapshot = session.accessToken;
    try {
      const rows = await readPagedRows(`${API_BASE_URL}/favorites?limit=50`, {
        headers: { Authorization: `Bearer ${tokenSnapshot}` },
        cache: 'no-store',
      });
      if (tokenSnapshot !== activeToken.current) return;
      const ids = rows.map((f: any) => f.collegeProgramId).filter(Boolean);
      setFavorites(ids);
      try {
        localStorage.setItem('cn_favorites', JSON.stringify(ids));
      } catch {}
      setFavoritesVersion((v) => v + 1);
    } catch {
      // Ignore transient network errors
    }
  }, [session?.accessToken]);

  useEffect(() => {
    if (!session?.accessToken || session.accessToken === 'demo-jwt-token') return;
    const tokenSnapshot = session.accessToken;
    let cancelled = false;

    const syncFavoritesOnLogin = async () => {
      let localIds: string[] = [];
      try {
        const raw = localStorage.getItem('cn_favorites');
        const parsed = raw ? JSON.parse(raw) : [];
        if (Array.isArray(parsed)) {
          localIds = parsed.filter(
            (id): id is string =>
              typeof id === 'string' &&
              /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id),
          );
        }
      } catch {}

      try {
        const rows = await readPagedRows(`${API_BASE_URL}/favorites?limit=50`, {
          headers: { Authorization: `Bearer ${tokenSnapshot}` },
          cache: 'no-store',
        });
        if (cancelled || tokenSnapshot !== activeToken.current) return;

        const serverIds = new Set<string>(
          rows.map((f: any) => f.collegeProgramId).filter(Boolean),
        );
        const missingLocal = localIds.filter((id) => !serverIds.has(id));

        if (missingLocal.length > 0) {
          await Promise.all(
            missingLocal.map((id) =>
              fetch(`${API_BASE_URL}/favorites/${id}`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${tokenSnapshot}` },
              }).catch(() => undefined),
            ),
          );
          if (cancelled || tokenSnapshot !== activeToken.current) return;
          const syncedRows = await readPagedRows(`${API_BASE_URL}/favorites?limit=50`, {
            headers: { Authorization: `Bearer ${tokenSnapshot}` },
            cache: 'no-store',
          });
          if (cancelled || tokenSnapshot !== activeToken.current) return;
          const finalIds = syncedRows.map((f: any) => f.collegeProgramId).filter(Boolean);
          setFavorites(finalIds);
          try {
            localStorage.setItem('cn_favorites', JSON.stringify(finalIds));
          } catch {}
        } else {
          const finalIds = Array.from(serverIds);
          setFavorites(finalIds);
          try {
            localStorage.setItem('cn_favorites', JSON.stringify(finalIds));
          } catch {}
        }
        setFavoritesVersion((v) => v + 1);
      } catch {
        // Ignore transient network errors
      }
    };

    void syncFavoritesOnLogin();
    void refreshApplications();
    return () => {
      cancelled = true;
    };
  }, [session, refreshApplications]);

  const setSession = useCallback((s: AuthSession | null) => {
    authVersion.current++;
    activeToken.current = s?.accessToken;
    setApplications([]);
    setFavorites([]);
    setSessionState(s);
  }, []);

  const logout = useCallback(async () => {
    authVersion.current++;
    activeToken.current = undefined;
    try {
      await fetch(`${API_BASE_URL}/auth/logout`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          ...(session?.accessToken ? { Authorization: `Bearer ${session.accessToken}` } : {}),
          'X-CSRF-Token': document.cookie.split('; ').find(c => c.startsWith('cn_csrf_token='))?.split('=')[1] || '',
        },
      }).catch(() => {});
    } finally {
      setSessionState(null);
      setApplications([]);
      setFavorites([]);
      try {
        localStorage.removeItem('cn_session');
        localStorage.removeItem('cn_applications');
        localStorage.removeItem('cn_favorites');
      } catch {}
    }
  }, [session?.accessToken]);

  const toggleDarkMode = useCallback(() => {
    setDarkMode((prev) => {
      const next = !prev;
      if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle('dark', next);
      }
      return next;
    });
  }, []);

  const toggleFavorite = useCallback(
    async (collegeProgramId: string) => {
      const isRemoving = favorites.includes(collegeProgramId);
      setFavorites((prev) => {
        const next = isRemoving
          ? prev.filter((id) => id !== collegeProgramId)
          : prev.includes(collegeProgramId)
            ? prev
            : [...prev, collegeProgramId];
        try {
          localStorage.setItem('cn_favorites', JSON.stringify(next));
        } catch {}
        return next;
      });

      if (session?.accessToken && session.accessToken !== 'demo-jwt-token') {
        try {
          const res = await fetch(`${API_BASE_URL}/favorites/${collegeProgramId}`, {
            method: isRemoving ? 'DELETE' : 'POST',
            headers: { Authorization: `Bearer ${session.accessToken}` },
          });
          const acceptable = res.ok || (isRemoving ? res.status === 404 : res.status === 409);
          if (!acceptable) {
            setFavorites((prev) => {
              const reverted = isRemoving
                ? prev.includes(collegeProgramId)
                  ? prev
                  : [...prev, collegeProgramId]
                : prev.filter((id) => id !== collegeProgramId);
              try {
                localStorage.setItem('cn_favorites', JSON.stringify(reverted));
              } catch {}
              return reverted;
            });
            return;
          }
          setFavoritesVersion((v) => v + 1);
        } catch {
          setFavorites((prev) => {
            const reverted = isRemoving
              ? prev.includes(collegeProgramId)
                ? prev
                : [...prev, collegeProgramId]
              : prev.filter((id) => id !== collegeProgramId);
            try {
              localStorage.setItem('cn_favorites', JSON.stringify(reverted));
            } catch {}
            return reverted;
          });
        }
      }
    },
    [favorites, session?.accessToken],
  );

  const toggleCompare = useCallback(
    (collegeProgramId: string) => {
      if (compareIds.includes(collegeProgramId)) {
        setCompareIds(compareIds.filter((id) => id !== collegeProgramId));
        return { ok: true };
      }
      if (compareIds.length >= 3) {
        return { ok: false, reason: 'You can compare up to 3 college programs at a time.' };
      }
      setCompareIds([...compareIds, collegeProgramId]);
      return { ok: true };
    },
    [compareIds],
  );

  const clearCompare = useCallback(() => setCompareIds([]), []);

  const addApplication = useCallback((app: SubmittedApplicationItem) => {
    setApplications((prev) => {
      const next = [app, ...prev.filter((a) => a.id !== app.id)];
      return next;
    });
  }, []);

  const updateApplicationStatusLocal = useCallback(
    async (
      id: string,
      status: SubmittedApplicationItem['status'],
      notes?: string,
      award?: AdmissionAward,
      rejectionRemarks?: string,
    ): Promise<ActionResult> => {
      if (session?.accessToken && session.accessToken !== 'demo-jwt-token') {
        try {
          const res =
            status === 'WITHDRAWN'
              ? await fetch(`${API_BASE_URL}/applications/${id}/withdraw`, {
                  method: 'POST',
                  headers: { Authorization: `Bearer ${session.accessToken}` },
                })
              : await fetch(`${API_BASE_URL}/applications/${id}/status`, {
                  method: 'PATCH',
                  headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${session.accessToken}`,
                  },
                  body: JSON.stringify({
                    status,
                    ...(award ? { award: { scholarshipPct: award.scholarshipPct, feeWaiver: award.feeWaiver }, expectedPayable: award.payable } : {}),
                    ...(notes !== undefined ? { collegeInternalNotes: notes } : {}),
                    ...(rejectionRemarks?.trim() ? { rejectionRemarks: rejectionRemarks.trim() } : {}),
                  }),
                });

          if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            return { ok: false, error: err?.message || `Failed to update status (${res.status})` };
          }
        } catch (e: any) {
          return { ok: false, error: e?.message || 'Network error while updating application' };
        }
      } else if (status === 'ACCEPTED' || status === 'REJECTED') {
        return { ok: false, error: 'Sign in with your college account to update application decisions.' };
      }

      setApplications((prev) => {
        const next = prev.map((a) =>
          a.id === id
            ? {
                ...a,
                status,
                ...(notes !== undefined ? { collegeInternalNotes: notes } : {}),
                ...(status === 'REJECTED'
                  ? { rejectionRemarks: rejectionRemarks?.trim() || null }
                  : {}),
              }
            : a,
        );
        return next;
      });
      return { ok: true };
    },
    [session?.accessToken],
  );

  const deleteApplicationLocal = useCallback(
    async (id: string): Promise<ActionResult> => {
      if (session?.accessToken && session.accessToken !== 'demo-jwt-token') {
        try {
          const res = await fetch(`${API_BASE_URL}/applications/${id}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${session.accessToken}` },
          });
          if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            return { ok: false, error: err?.message || `Failed to delete application (${res.status})` };
          }
        } catch (e: any) {
          return { ok: false, error: e?.message || 'Network error while deleting application' };
        }
      }

      setApplications((prev) => {
        const next = prev.filter((a) => a.id !== id);
        return next;
      });
      return { ok: true };
    },
    [session?.accessToken],
  );

  const t = useCallback(
    (key: string) => DICTIONARY[locale]?.[key] || DICTIONARY.en[key] || key,
    [locale],
  );

  const contextValue = useMemo(
    () => ({
      locale,
      setLocale,
      t,
      apiOnline,
      darkMode,
      toggleDarkMode,
      session,
      setSession,
      logout,
      favorites,
      favoritesVersion,
      refreshFavorites,
      toggleFavorite,
      compareIds,
      toggleCompare,
      clearCompare,
      applications,
      refreshApplications,
      addApplication,
      updateApplicationStatusLocal,
      deleteApplicationLocal,
    }),
    [
      locale,
      t,
      apiOnline,
      darkMode,
      toggleDarkMode,
      session,
      setSession,
      logout,
      favorites,
      favoritesVersion,
      refreshFavorites,
      toggleFavorite,
      compareIds,
      toggleCompare,
      clearCompare,
      applications,
      refreshApplications,
      addApplication,
      updateApplicationStatusLocal,
      deleteApplicationLocal,
    ],
  );

  return <AppContext.Provider value={contextValue}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
