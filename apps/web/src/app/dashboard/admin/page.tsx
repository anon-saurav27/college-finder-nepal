'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  Download,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Lock,
  Database,
  Search,
} from 'lucide-react';
import { API_BASE_URL } from '@/lib/api-data';
import { useApp } from '@/components/AppProvider';
import { DataExportPanel, ExportDatasetOption } from '@/components/DataExportPanel';
import { ChangePasswordCard } from '@/components/ChangePasswordCard';
import { PaginationBar } from '@/components/PaginationBar';
import { useDebouncedValue } from '@/lib/useDebouncedValue';

type AdminTab = 'reviews' | 'approvals' | 'universities' | 'colleges' | 'users' | 'audit';

interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

const DEFAULT_META: PaginationMeta = { page: 1, limit: 12, total: 0, totalPages: 1 };

const ADMIN_EXPORT_DATASETS: ExportDatasetOption[] = [
  {
    id: 'universities',
    label: 'Universities Data',
    description: 'All universities with status, contact info, program counts, and college counts.',
  },
  {
    id: 'colleges',
    label: 'Colleges Data',
    description: 'Colleges with affiliated university, exact province/district, approval & hostel info.',
  },
  {
    id: 'courses',
    label: 'Courses / Programs Data',
    description: 'University degree catalog with codes, levels, duration, credits, and eligibility.',
  },
  {
    id: 'offerings',
    label: 'College Course Offerings',
    description: 'College-specific seats, fees (NPR), scholarships, GPA cutoffs, and intakes.',
  },
  {
    id: 'applications',
    label: 'Student Applications',
    description: 'Submitted applications, academic scores, review statuses, scholarships, and remarks.',
  },
  {
    id: 'users',
    label: 'Platform Accounts / Users',
    description: 'User directory across Admin, University, College, and Student accounts.',
  },
  {
    id: 'all',
    label: 'All Platform Data Bundle',
    description: 'Complete export package with all universities, colleges, courses, offerings, applications & users.',
  },
];

export default function AdminDashboardPage() {
  const { session } = useApp();
  const [tab, setTab] = useState<AdminTab>('users');
  const [showExportPanel, setShowExportPanel] = useState(false);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [stats, setStats] = useState<any>(null);
  const [pendingUnis, setPendingUnis] = useState<any[]>([]);
  const [pendingCols, setPendingCols] = useState<any[]>([]);
  const [restoreRequests, setRestoreRequests] = useState<any[]>([]);
  const [allUniOptions, setAllUniOptions] = useState<any[]>([]);
  const [reloadTick, setReloadTick] = useState(0);

  // Per-tab paginated data + filters
  const [universities, setUniversities] = useState<any[]>([]);
  const [uniQ, setUniQ] = useState('');
  const debouncedUniQ = useDebouncedValue(uniQ, 200);
  const [uniStatus, setUniStatus] = useState('ALL');
  const [uniIncludeDeleted, setUniIncludeDeleted] = useState(true);
  const [uniPage, setUniPage] = useState(1);
  const [uniLimit, setUniLimit] = useState(12);
  const [uniMeta, setUniMeta] = useState<PaginationMeta>(DEFAULT_META);

  const [reviewQueue, setReviewQueue] = useState<any[]>([]);
  const [colleges, setColleges] = useState<any[]>([]);
  const [colQ, setColQ] = useState('');
  const debouncedColQ = useDebouncedValue(colQ, 200);
  const [colStatus, setColStatus] = useState('ALL');
  const [colIncludeDeleted, setColIncludeDeleted] = useState(true);
  const [colPage, setColPage] = useState(1);
  const [colLimit, setColLimit] = useState(12);
  const [colMeta, setColMeta] = useState<PaginationMeta>(DEFAULT_META);

  const [users, setUsers] = useState<any[]>([]);
  const [userQ, setUserQ] = useState('');
  const debouncedUserQ = useDebouncedValue(userQ, 200);
  const [userRole, setUserRole] = useState('ALL');
  const [userStatus, setUserStatus] = useState('ALL');
  const [includeRemoved, setIncludeRemoved] = useState(false);
  const [resetId, setResetId] = useState<string | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);
  const [userPage, setUserPage] = useState(1);
  const [userLimit, setUserLimit] = useState(12);
  const [userMeta, setUserMeta] = useState<PaginationMeta>(DEFAULT_META);

  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [auditQ, setAuditQ] = useState('');
  const debouncedAuditQ = useDebouncedValue(auditQ, 200);
  const [auditPage, setAuditPage] = useState(1);
  const [auditLimit, setAuditLimit] = useState(12);
  const [auditMeta, setAuditMeta] = useState<PaginationMeta>(DEFAULT_META);

  const token = session?.accessToken;
  const isAdmin = Boolean(
    token && token !== 'demo-jwt-token' && session?.user.role === 'ADMIN',
  );

  const loadOverview = useCallback(async () => {
    if (!isAdmin || !token) return;
    setLoading(true);
    const headers = { Authorization: `Bearer ${token}` };
    try {
      const [sRes, puRes, pcRes, rrRes, uniOptsRes] = await Promise.all([
        fetch(`${API_BASE_URL}/admin/stats`, { headers, cache: 'no-store' }),
        fetch(`${API_BASE_URL}/admin/universities?approvalStatus=PENDING&limit=50`, {
          headers,
          cache: 'no-store',
        }),
        fetch(`${API_BASE_URL}/admin/colleges?approvalStatus=PENDING&limit=50`, {
          headers,
          cache: 'no-store',
        }),
        fetch(`${API_BASE_URL}/admin/restore-requests`, { headers, cache: 'no-store' }),
        fetch(`${API_BASE_URL}/universities?limit=100`, { cache: 'no-store' }),
      ]);

      if (sRes.ok) setStats(await sRes.json());
      if (puRes.ok) {
        const puJson = await puRes.json();
        setPendingUnis(Array.isArray(puJson?.data) ? puJson.data : []);
      }
      if (pcRes.ok) {
        const pcJson = await pcRes.json();
        setPendingCols(Array.isArray(pcJson?.data) ? pcJson.data : []);
      }
      if (rrRes.ok) {
        const rrJson = await rrRes.json();
        setRestoreRequests(Array.isArray(rrJson?.data) ? rrJson.data : []);
      }
      if (uniOptsRes.ok) {
        const optJson = await uniOptsRes.json();
        const optList = Array.isArray(optJson?.data) ? optJson.data : [];
        setAllUniOptions(optList);
      }
    } catch {
      // Keep current view
    } finally {
      setLoading(false);
    }
  }, [isAdmin, token]);

  useEffect(() => {
    if (tab !== 'reviews' || !token) return;
    fetch(API_BASE_URL+'/community/reviews/moderation',{headers:{Authorization:'Bearer '+token},cache:'no-store'}).then(r => r.ok ? r.json() : Promise.reject())
      .then(setReviewQueue).catch(() => setFeedback({type:'err',text:'Review queue unavailable.'}));
  },[tab,token,reloadTick]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    setUniPage(1);
  }, [debouncedUniQ, uniStatus, uniIncludeDeleted, uniLimit]);

  useEffect(() => {
    setColPage(1);
  }, [debouncedColQ, colStatus, colIncludeDeleted, colLimit]);

  useEffect(() => {
    setUserPage(1);
    setResetId(null);
  }, [debouncedUserQ, userRole, userStatus, userLimit, includeRemoved, tab]);

  useEffect(() => {
    setAuditPage(1);
  }, [debouncedAuditQ, auditLimit]);

  // Universities tab fetch
  useEffect(() => {
    if (!isAdmin || !token || tab !== 'universities') return;
    const ctrl = new AbortController();
    const params = new URLSearchParams({
      page: String(uniPage),
      limit: String(uniLimit),
      includeDeleted: String(uniIncludeDeleted),
    });
    if (debouncedUniQ.trim()) params.set('q', debouncedUniQ.trim());
    if (uniStatus !== 'ALL') params.set('approvalStatus', uniStatus);

    setLoading(true);
    fetch(`${API_BASE_URL}/admin/universities?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
      signal: ctrl.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!json) return;
        setUniversities(Array.isArray(json.data) ? json.data : []);
        if (json.meta) setUniMeta(json.meta);
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));

    return () => ctrl.abort();
  }, [isAdmin, token, tab, uniPage, uniLimit, uniIncludeDeleted, debouncedUniQ, uniStatus, reloadTick]);

  // Colleges tab fetch
  useEffect(() => {
    if (!isAdmin || !token || tab !== 'colleges') return;
    const ctrl = new AbortController();
    const params = new URLSearchParams({
      page: String(colPage),
      limit: String(colLimit),
      includeDeleted: String(colIncludeDeleted),
    });
    if (debouncedColQ.trim()) params.set('q', debouncedColQ.trim());
    if (colStatus !== 'ALL') params.set('approvalStatus', colStatus);

    setLoading(true);
    fetch(`${API_BASE_URL}/admin/colleges?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
      signal: ctrl.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!json) return;
        setColleges(Array.isArray(json.data) ? json.data : []);
        if (json.meta) setColMeta(json.meta);
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));

    return () => ctrl.abort();
  }, [isAdmin, token, tab, colPage, colLimit, colIncludeDeleted, debouncedColQ, colStatus, reloadTick]);

  // Users tab fetch
  useEffect(() => {
    if (!isAdmin || !token || tab !== 'users') return;
    const ctrl = new AbortController();
    const params = new URLSearchParams({
      page: String(userPage),
      limit: String(userLimit),
      includeDeleted: String(includeRemoved),
    });
    if (debouncedUserQ.trim()) params.set('q', debouncedUserQ.trim());
    if (userRole !== 'ALL') params.set('role', userRole);
    if (userStatus !== 'ALL') params.set('status', userStatus);

    setLoading(true);
    fetch(`${API_BASE_URL}/admin/users?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
      signal: ctrl.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (ctrl.signal.aborted) return;
        if (!json) throw new Error();
        setUsers(Array.isArray(json.data) ? json.data : []);
        if (json.meta) setUserMeta(json.meta);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) {
          setUsers([]);
          setFeedback({ type: 'err', text: 'Could not load accounts. Try again.' });
        }
      })
      .finally(() => { if (!ctrl.signal.aborted) setLoading(false); });

    return () => ctrl.abort();
  }, [isAdmin, token, tab, userPage, userLimit, debouncedUserQ, userRole, userStatus, includeRemoved, reloadTick]);

  // Audit Logs tab fetch
  useEffect(() => {
    if (!isAdmin || !token || tab !== 'audit') return;
    const ctrl = new AbortController();
    const params = new URLSearchParams({
      page: String(auditPage),
      limit: String(auditLimit),
    });
    if (debouncedAuditQ.trim()) params.set('q', debouncedAuditQ.trim());

    setLoading(true);
    fetch(`${API_BASE_URL}/admin/audit-logs?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
      signal: ctrl.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!json) return;
        setAuditLogs(Array.isArray(json.data) ? json.data : []);
        if (json.meta) setAuditMeta(json.meta);
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));

    return () => ctrl.abort();
  }, [isAdmin, token, tab, auditPage, auditLimit, debouncedAuditQ, reloadTick]);

  const uniNameById = useMemo(
    () => new Map([...allUniOptions, ...universities].map((u) => [u.id, u.name])),
    [allUniOptions, universities],
  );

  if (!session || session.user.role !== 'ADMIN') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <div className="rounded-2xl border border-blue-100 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <Lock className="mx-auto h-10 w-10 text-blue-600" />
          <h1 className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">
            Administrator Sign-In Required
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Sign in at the Admin portal to manage users, universities, colleges, and PostgreSQL synchronization.
          </p>
          <Link
            href="/login/admin"
            className="mt-6 inline-block rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
          >
            Go to Admin Login
          </Link>
        </div>
      </div>
    );
  }

  const runAction = async (
    url: string,
    method: 'POST' | 'PATCH' | 'DELETE',
    body?: any,
    successText?: string,
  ) => {
    if (!token) return;
    if (method === 'DELETE' && !window.confirm('Remove this record from the platform?')) return;
    setFeedback(null);
    try {
      const res = await fetch(`${API_BASE_URL}${url}`, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: 'err', text: data?.message || `Action failed (${res.status}).` });
        return null;
      }
      if (successText) setFeedback({ type: 'ok', text: successText });
      await loadOverview();
      setReloadTick((t) => t + 1);
      return data;
    } catch {
      setFeedback({ type: 'err', text: 'Network error calling Admin API.' });
      return null;
    }
  };

  const handleSyncFromPostgres = async () => {
    const data = await runAction('/admin/reload-db', 'POST');
    if (data?.counts) {
      setFeedback({
        type: 'ok',
        text: `Reloaded from ${data.mode}: ${data.counts.universities} universities, ${data.counts.colleges} colleges, ${data.counts.programs} programs.`,
      });
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-blue-700 p-8 text-white">
        <div>
          <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-blue-200">
            <ShieldCheck className="h-4 w-4" /> Full Platform Authority
          </span>
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">
            System Administrator Control Center
          </h1>
          <p className="mt-1 text-xs text-blue-100">
            Approve universities &amp; colleges, manage users, inspect audit trails, sync PostgreSQL, and export CSV, Excel &amp; PDF.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleSyncFromPostgres()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-600"
          >
            <Database className="h-3.5 w-3.5" /> Sync from PostgreSQL
          </button>
          <button
            type="button"
            onClick={() => setShowExportPanel((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/25"
          >
            <Download className="h-3.5 w-3.5" />
            {showExportPanel ? 'Hide Export Center' : 'Export Data (CSV / Excel / PDF)'}
          </button>
        </div>
      </div>

      {showExportPanel && token && (
        <DataExportPanel
          token={token}
          roleLabel="Admin"
          datasets={ADMIN_EXPORT_DATASETS}
          showIncludeDeleted={true}
          onFeedback={setFeedback}
        />
      )}

      <ChangePasswordCard token={token ?? undefined} />

      {/* Live Stats Overview */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-6">
        {[
          { label: 'Universities', val: stats?.totals?.universities ?? universities.length },
          { label: 'Colleges', val: stats?.totals?.colleges ?? colleges.length },
          { label: 'Programs', val: stats?.totals?.programs ?? 0 },
          { label: 'Applications', val: stats?.totals?.applications ?? 0 },
          { label: 'Users', val: stats?.totals?.users ?? users.length },
          {
            label: 'Pending Approvals',
            val:
              (stats?.pendingApprovals?.universities ?? pendingUnis.length) +
              (stats?.pendingApprovals?.colleges ?? pendingCols.length) +
              (stats?.pendingApprovals?.restoreRequests ?? restoreRequests.length),
          },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-blue-100 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="text-xs font-semibold text-slate-500">{item.label}</div>
            <div className="mt-1 text-2xl font-extrabold text-blue-700 dark:text-blue-400">
              {item.val}
            </div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {(
          [
            ['users', `Accounts (${stats?.totals?.users ?? userMeta.total})`],
            ['approvals', `Approvals (${pendingUnis.length + pendingCols.length + restoreRequests.length})`],
            ['universities', `Universities (${stats?.totals?.universities ?? uniMeta.total})`],
            ['colleges', `Colleges (${stats?.totals?.colleges ?? colMeta.total})`],
            ['audit', `Audit Logs (${auditMeta.total || stats?.recentAuditLogs?.length || 0})`],
            ['reviews','Review moderation'],
          ] as [AdminTab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              tab === key
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-blue-50 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {feedback && (
        <div
          role={feedback.type === 'err' ? 'alert' : 'status'}
          className={`rounded-xl border p-3.5 text-xs font-semibold ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {feedback.type === 'ok' && <CheckCircle2 className="mr-1.5 inline h-4 w-4" />}
          {feedback.text}
        </div>
      )}

      {tab === 'approvals' && (
        <div className="space-y-8">
          <section className="rounded-xl border border-blue-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Pending University &amp; College Registrations ({pendingUnis.length + pendingCols.length})
            </h2>
            <p className="text-xs text-slate-500">
              Newly registered institutions stay PENDING until approved by an Administrator.
            </p>

            {pendingUnis.length + pendingCols.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">No pending institution registrations right now.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {pendingUnis.map((u) => (
                  <div
                    key={u.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                  >
                    <div>
                      <span className="rounded bg-blue-50 px-2 py-0.5 text-xs font-bold text-blue-700">
                        UNIVERSITY
                      </span>{' '}
                      <strong className="text-slate-900 dark:text-white">{u.name}</strong>
                      <p className="mt-1 text-xs text-slate-500">{u.address || 'Nepal'}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void runAction(
                            `/admin/universities/${u.id}/approval`,
                            'PATCH',
                            { approvalStatus: 'APPROVED' },
                            `Approved university "${u.name}".`,
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void runAction(
                            `/admin/universities/${u.id}/approval`,
                            'PATCH',
                            { approvalStatus: 'REJECTED' },
                            `Rejected university "${u.name}".`,
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                ))}

                {pendingCols.map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                  >
                    <div>
                      <span className="rounded bg-indigo-50 px-2 py-0.5 text-xs font-bold text-indigo-700">
                        COLLEGE
                      </span>{' '}
                      <strong className="text-slate-900 dark:text-white">{c.name}</strong>
                      <p className="mt-1 text-xs text-slate-500">
                        Affiliated to: {uniNameById.get(c.universityId) || c.universityId}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void runAction(
                            `/admin/colleges/${c.id}/approval`,
                            'PATCH',
                            { approvalStatus: 'APPROVED' },
                            `Approved college "${c.name}".`,
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void runAction(
                            `/admin/colleges/${c.id}/approval`,
                            'PATCH',
                            { approvalStatus: 'REJECTED' },
                            `Rejected college "${c.name}".`,
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-amber-200 bg-white p-6 shadow-sm dark:border-amber-900/50 dark:bg-slate-900">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Soft-Deleted Restore &amp; Approval Requests ({restoreRequests.length})
            </h2>
            <p className="text-xs text-slate-500">
              Soft-deleted universities and colleges are locked out of their dashboards until you approve and restore their access here.
            </p>

            {restoreRequests.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">No pending restore requests from soft-deleted institutions.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {restoreRequests.map((req) => (
                  <div
                    key={`${req.entityType}-${req.id}`}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-200/80 bg-amber-50/40 p-4 dark:border-amber-900/40 dark:bg-amber-950/20"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded px-2 py-0.5 text-xs font-bold ${
                            req.entityType === 'UNIVERSITY'
                              ? 'bg-blue-50 text-blue-700'
                              : 'bg-indigo-50 text-indigo-700'
                          }`}
                        >
                          {req.entityType}
                        </span>
                        <strong className="text-slate-900 dark:text-white">{req.name}</strong>
                        {req.email && (
                          <span className="text-xs text-slate-500">({req.email})</span>
                        )}
                      </div>
                      {req.reason && (
                        <p className="text-xs text-slate-700 dark:text-slate-300">
                          <strong>Reason:</strong> {req.reason}
                        </p>
                      )}
                      {req.requestedAt && (
                        <p className="text-[11px] text-slate-500">
                          Requested: {new Date(req.requestedAt).toLocaleString()}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void runAction(
                          req.entityType === 'UNIVERSITY'
                            ? `/admin/universities/${req.id}/restore`
                            : `/admin/colleges/${req.id}/restore`,
                          'POST',
                          undefined,
                          `Approved and restored ${req.entityType.toLowerCase()} "${req.name}".`,
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve &amp; Restore
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

        </div>
      )}

      {tab === 'universities' && (
        <section className="space-y-4 rounded-xl border border-blue-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative min-w-[240px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={uniQ}
                onChange={(e) => setUniQ(e.target.value)}
                placeholder="Search universities by name, city, or website..."
                aria-label="Search universities"
                className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <select
                aria-label="Filter universities by approval status"
                value={uniStatus}
                onChange={(e) => setUniStatus(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="ALL">All Approval Statuses</option>
                <option value="APPROVED">APPROVED</option>
                <option value="PENDING">PENDING</option>
                <option value="REJECTED">REJECTED</option>
                <option value="SUSPENDED">SUSPENDED</option>
              </select>
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={uniIncludeDeleted}
                  onChange={(e) => setUniIncludeDeleted(e.target.checked)}
                  className="h-3.5 w-3.5 accent-blue-600"
                />
                Include deleted
              </label>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800">
                <tr>
                  <th className="p-3">University</th>
                  <th className="p-3">Address</th>
                  <th className="p-3">Approval</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {universities.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-6 text-center text-slate-500">
                      No universities match the current filters.
                    </td>
                  </tr>
                ) : (
                  universities.map((u) => (
                    <tr key={u.id}>
                      <td className="p-3 font-bold text-slate-900 dark:text-white">
                        {u.name} {u.deletedAt && <span className="text-red-600">(Deleted)</span>}
                      </td>
                      <td className="p-3 text-slate-500">{u.address || 'Nepal'}</td>
                      <td className="p-3 font-semibold">{u.approvalStatus}</td>
                      <td className="p-3 flex flex-wrap gap-1.5">
                        {!u.deletedAt && u.approvalStatus !== 'APPROVED' && (
                          <button
                            type="button"
                            onClick={() =>
                              void runAction(`/admin/universities/${u.id}/approval`, 'PATCH', {
                                approvalStatus: 'APPROVED',
                              })
                            }
                            className="rounded bg-emerald-50 px-2 py-1 font-semibold text-emerald-700"
                          >
                            Approve
                          </button>
                        )}
                        {u.deletedAt ? (
                          <button
                            type="button"
                            onClick={() =>
                              void runAction(`/admin/universities/${u.id}/restore`, 'POST')
                            }
                            className="rounded bg-blue-50 px-2 py-1 font-semibold text-blue-700"
                          >
                            Restore
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void runAction(`/admin/universities/${u.id}`, 'DELETE')}
                            className="rounded bg-red-50 px-2 py-1 font-semibold text-red-700"
                          >
                            Soft Delete
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <PaginationBar
            page={uniPage}
            totalPages={uniMeta.totalPages}
            total={uniMeta.total}
            limit={uniLimit}
            pageSizeOptions={[12, 24, 36]}
            onPageChange={setUniPage}
            onLimitChange={(l) => {
              setUniLimit(l);
              setUniPage(1);
            }}
          />
        </section>
      )}

      {tab === 'reviews' && <section className="panel space-y-3"><h2 className="text-xl font-bold">Reported reviews moderation</h2>
        {!reviewQueue.length && <p>No reviews awaiting action.</p>}
        {reviewQueue.map(r => <article className="border-t py-3" key={r.id}><strong>{r.title}</strong><p className="mb-2">{r.comment}</p>
          {r.reported && <button className="action-chip" onClick={() => runAction('/community/reviews/'+r.id+'/editorial','POST',{action:'dismiss'})}>Dismiss report</button>}
          <button className="action-chip" onClick={() => {if(window.confirm('Hide this review from public pages?')) void runAction('/community/reviews/'+r.id,'DELETE');}}>Hide review</button>
        </article>)}</section>}
      {tab === 'colleges' && (
        <section className="space-y-4 rounded-xl border border-blue-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative min-w-[240px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={colQ}
                onChange={(e) => setColQ(e.target.value)}
                placeholder="Search 1,560+ colleges by name, address, email, or university..."
                aria-label="Search colleges"
                className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <select
                aria-label="Filter colleges by approval status"
                value={colStatus}
                onChange={(e) => setColStatus(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="ALL">All Approval Statuses</option>
                <option value="APPROVED">APPROVED</option>
                <option value="PENDING">PENDING</option>
                <option value="REJECTED">REJECTED</option>
                <option value="SUSPENDED">SUSPENDED</option>
              </select>
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={colIncludeDeleted}
                  onChange={(e) => setColIncludeDeleted(e.target.checked)}
                  className="h-3.5 w-3.5 accent-blue-600"
                />
                Include deleted
              </label>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800">
                <tr>
                  <th className="p-3">College</th>
                  <th className="p-3">Affiliated University</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {colleges.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-6 text-center text-slate-500">
                      No colleges match the current filters.
                    </td>
                  </tr>
                ) : (
                  colleges.map((c) => (
                    <tr key={c.id}>
                      <td className="p-3 font-bold text-slate-900 dark:text-white">
                        {c.name} {c.deletedAt && <span className="text-red-600">(Deleted)</span>}
                      <label className="mt-2 block text-xs">Institution type<select className="filter-input" value={c.institutionType || ''} onChange={async e => {
                          const institutionType = e.target.value || null;
                          if (await runAction('/colleges/'+c.id,'PATCH',{institutionType})) setColleges(items => items.map(row => row.id === c.id ? {...row,institutionType} : row));
                        }}><option value="">Not recorded</option>{['Public','Private','Community'].map(t => <option key={t}>{t}</option>)}</select></label></td>
                      <td className="p-3 text-slate-500">
                        {c.universityName || uniNameById.get(c.universityId) || c.universityId}
                      </td>
                      <td className="p-3 font-semibold">
                        {c.approvalStatus} / {c.affiliationStatus}
                      </td>
                      <td className="p-3 flex flex-wrap gap-1.5">
                        {!c.deletedAt && c.approvalStatus !== 'APPROVED' && (
                          <button
                            type="button"
                            onClick={() =>
                              void runAction(`/admin/colleges/${c.id}/approval`, 'PATCH', {
                                approvalStatus: 'APPROVED',
                              })
                            }
                            className="rounded bg-emerald-50 px-2 py-1 font-semibold text-emerald-700"
                          >
                            Approve
                          </button>
                        )}
                        {c.deletedAt ? (
                          <button
                            type="button"
                            onClick={() => void runAction(`/admin/colleges/${c.id}/restore`, 'POST')}
                            className="rounded bg-blue-50 px-2 py-1 font-semibold text-blue-700"
                          >
                            Restore
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void runAction(`/admin/colleges/${c.id}`, 'DELETE')}
                            className="rounded bg-red-50 px-2 py-1 font-semibold text-red-700"
                          >
                            Soft Delete
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <PaginationBar
            page={colPage}
            totalPages={colMeta.totalPages}
            total={colMeta.total}
            limit={colLimit}
            pageSizeOptions={[12, 24, 36]}
            onPageChange={setColPage}
            onLimitChange={(l) => {
              setColLimit(l);
              setColPage(1);
            }}
          />
        </section>
      )}

      {tab === 'users' && (
        <section className="space-y-4 rounded-xl border border-blue-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-xl font-semibold">Manage accounts</h2>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative min-w-[240px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={userQ}
                onChange={(e) => setUserQ(e.target.value)}
                placeholder="Search users by name, email, or phone..."
                aria-label="Search users"
                className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter users by role"
                value={userRole}
                onChange={(e) => setUserRole(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="ALL">All Roles</option>
                <option value="USER">Student</option>
                <option value="COLLEGE">College</option>
                <option value="UNIVERSITY">University</option>
                <option value="ADMIN">Admin</option>
              </select>
              <select
                aria-label="Filter users by status"
                value={userStatus}
                onChange={(e) => setUserStatus(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="ALL">All Statuses</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="PENDING">PENDING</option>
                <option value="SUSPENDED">SUSPENDED</option>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={includeRemoved} onChange={e => setIncludeRemoved(e.target.checked)} />
            Include removed accounts
          </label>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800">
                <tr>
                  <th className="p-3">Full Name &amp; Email</th>
                  <th className="p-3">Role</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-6 text-center text-slate-500">
                      No users match the current filters.
                    </td>
                  </tr>
                ) : (
                  users.map((u) => (
                    <tr key={u.id}>
                      <td className="p-3">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {u.fullName} {u.deletedAt && <span className="text-red-600">(Deleted)</span>}
                        </div>
                        <div className="text-slate-500">{u.email}</div>
                        {u.institution && <div>{u.institution}</div>}
                      </td>
                      <td className="p-3 font-semibold">{u.role === 'USER' ? 'Student' : u.role}</td>
                      <td className="p-3 font-semibold">{u.deletedAt ? 'Removed' : u.status}</td>
                      <td className="p-3 flex flex-wrap gap-1.5">
                        {u.id === session.user.id ? <span>Your account</span> : u.deletedAt ? (
                          <button className="action-chip" onClick={() => void runAction(`/admin/users/${u.id}/restore`, 'POST', undefined, 'Account restored.')}>Restore</button>
                        ) : (
                          <>
                            {u.status !== 'ACTIVE' && (
                              <button className="action-chip" onClick={() => void runAction(`/admin/users/${u.id}/status`, 'PATCH', {
                                status: 'ACTIVE',
                              }, 'Account activated.')}>Activate</button>
                            )}
                            {u.role !== 'ADMIN' && <button className="action-chip" disabled={savingPassword}
                              onClick={() => { setFeedback(null); setResetId(u.id); }}>Reset password</button>}
                            <button className="action-chip text-red-700" onClick={() => void runAction(`/admin/users/${u.id}`, 'DELETE', undefined, 'Account removed.')}>Remove account</button>
                          </>
                        )}
                        {resetId === u.id && !u.deletedAt && (
                          <form className="w-full space-y-2 rounded-xl border p-3" onSubmit={async event => {
                            event.preventDefault();
                            const newPassword = new FormData(event.currentTarget).get('newPassword');
                            setSavingPassword(true);
                            try {
                              const result = await runAction(`/admin/users/${u.id}/reset-password`, 'POST', { newPassword }, `Password reset for ${u.email}.`);
                              if (result) setResetId(null);
                            } finally { setSavingPassword(false); }
                          }}>
                            <label className="block font-medium">New password for {u.email}
                              <input autoFocus className="filter-input" name="newPassword" type="password" autoComplete="new-password" required minLength={10} maxLength={128} />
                            </label>
                            <p>Use at least 10 characters with uppercase, lowercase, a number and a symbol.</p>
                            <button className="action-chip mr-2" disabled={savingPassword}>{savingPassword ? 'Saving…' : 'Save password'}</button>
                            <button type="button" className="action-chip" disabled={savingPassword} onClick={() => setResetId(null)}>Cancel</button>
                          </form>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <PaginationBar
            page={userPage}
            totalPages={userMeta.totalPages}
            total={userMeta.total}
            limit={userLimit}
            pageSizeOptions={[12, 24, 36]}
            onPageChange={setUserPage}
            onLimitChange={(l) => {
              setUserLimit(l);
              setUserPage(1);
            }}
          />
        </section>
      )}

      {tab === 'audit' && (
        <section className="space-y-4 rounded-xl border border-blue-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={auditQ}
              onChange={(e) => setAuditQ(e.target.value)}
              placeholder="Search audit logs by action, entity, role, or ID..."
              aria-label="Search audit logs"
              className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800">
                <tr>
                  <th className="p-3">Time</th>
                  <th className="p-3">Role</th>
                  <th className="p-3">Action</th>
                  <th className="p-3">Entity</th>
                  <th className="p-3">Entity ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-slate-500">
                      No audit logs match the search query.
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((a) => (
                    <tr key={a.id}>
                      <td className="p-3 text-slate-500">
                        {new Date(a.createdAt).toLocaleString()}
                      </td>
                      <td className="p-3 font-semibold">{a.actorRole}</td>
                      <td className="p-3 font-mono font-bold text-blue-700">{a.action}</td>
                      <td className="p-3">{a.entityType}</td>
                      <td className="p-3 font-mono text-xs">{a.entityId || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <PaginationBar
            page={auditPage}
            totalPages={auditMeta.totalPages}
            total={auditMeta.total}
            limit={auditLimit}
            pageSizeOptions={[12, 24, 36]}
            onPageChange={setAuditPage}
            onLimitChange={(l) => {
              setAuditLimit(l);
              setAuditPage(1);
            }}
          />
        </section>
      )}
    </div>
  );
}
