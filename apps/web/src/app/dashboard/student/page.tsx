'use client';

import { readPagedRows } from '@/lib/api-data';
import { StudentCollegeLists, useCollegeLibrary } from '@/components/CollegeLibrary';
import { AwardSummary } from '@/components/AdmissionAward';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Building2,
  Heart,
  FileCheck2,
  Trash2,
  RotateCcw,
  FileDown,
  Lock,
  KeyRound,
  RefreshCw,
  BellRing,
  Search,
} from 'lucide-react';
import {
  API_BASE_URL,
  FALLBACK_OFFERINGS,
  OfferingItem,
  formatNpr,
  normalizeOffering,
} from '@/lib/api-data';
import { useApp } from '@/components/AppProvider';
import { PaginationBar } from '@/components/PaginationBar';

const admissionMessages = {
  ACCEPTED: 'Your application is approved.',
  UNDER_REVIEW: 'Your application is under review.',
  REJECTED: 'Your application was declined.',
};

export default function StudentDashboardPage() {
  const {
    session,
    favorites,
    favoritesVersion,
    refreshFavorites,
    toggleFavorite,
    applications,
    refreshApplications,
    updateApplicationStatusLocal,
    deleteApplicationLocal,
  } = useApp();
  const { rows: collegeRows, update: updateCollegeActivity } = useCollegeLibrary();

  const [savedOfferings, setSavedOfferings] = useState<OfferingItem[]>(() =>
    FALLBACK_OFFERINGS.filter((o) => favorites.includes(o.id)),
  );
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [actionErr, setActionErr] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [pwErr, setPwErr] = useState<string | null>(null);

  // Common Application Profile
  const [profPhone, setProfPhone] = useState('');
  const [profDob, setProfDob] = useState('');
  const [profGender, setProfGender] = useState<'Male' | 'Female' | 'Other' | 'Prefer not to say'>('Male');
  const [profAddress, setProfAddress] = useState('');
  const [profSeeGpa, setProfSeeGpa] = useState('');
  const [profPlusTwoGpa, setProfPlusTwoGpa] = useState('');
  const [profStream, setProfStream] = useState('Science');
  const [profBoard, setProfBoard] = useState('NEB Nepal');
  const [profPrevInst, setProfPrevInst] = useState('');
  const [profPassYear, setProfPassYear] = useState('');
  const [profEntranceName, setProfEntranceName] = useState('');
  const [profEntranceScore, setProfEntranceScore] = useState('');
  const [profCitizenship, setProfCitizenship] = useState('');
  const [profMsg, setProfMsg] = useState<string | null>(null);
  const [profErr, setProfErr] = useState<string | null>(null);

  // Applications & Saved Courses search/pagination
  const [appQ, setAppQ] = useState('');
  const [appStatus, setAppStatus] = useState('ALL');
  const [appPage, setAppPage] = useState(1);
  const [appLimit, setAppLimit] = useState(5);
  const [savedQ, setSavedQ] = useState('');
  const [savedPage, setSavedPage] = useState(1);
  const [savedLimit, setSavedLimit] = useState(6);

  useEffect(() => {
    if (session?.user.role !== 'USER') return;
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') void refreshApplications();
    };
    const timer = window.setInterval(refreshWhenVisible, 15000);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [session?.user.role, refreshApplications]);

  useEffect(() => {
    if (!session?.accessToken || session.accessToken === 'demo-jwt-token') {
      setSavedOfferings(FALLBACK_OFFERINGS.filter((o) => favorites.includes(o.id)));
      return;
    }

    const headers = { Authorization: `Bearer ${session.accessToken}` };
    void refreshApplications();

    readPagedRows(`${API_BASE_URL}/favorites?limit=50`, {
      headers,
      cache: 'no-store',
    })
      .then((rows) => {
        if (rows.length > 0) {
          setSavedOfferings(
            rows
              .map((row: any) => (row.offering ? normalizeOffering(row.offering) : null))
              .filter(Boolean) as OfferingItem[],
          );
        } else {
          setSavedOfferings([]);
        }
      })
      .catch(() => {
        setSavedOfferings(FALLBACK_OFFERINGS.filter((o) => favorites.includes(o.id)));
      });

    fetch(`${API_BASE_URL}/hub/student-profile`, { headers, cache: 'no-store' })
      .then(async (pRes) => {
        if (pRes.ok) {
          const p = await pRes.json();
          setProfPhone(p.phone || '');
          setProfDob(p.dateOfBirth || '');
          setProfGender(p.gender || 'Male');
          setProfAddress(p.address || '');
          setProfSeeGpa(p.seeGpa != null ? String(p.seeGpa) : '');
          setProfPlusTwoGpa(p.plusTwoGpa != null ? String(p.plusTwoGpa) : '');
          setProfStream(p.plusTwoStream || 'Science');
          setProfBoard(p.plusTwoBoard || 'NEB Nepal');
          setProfPrevInst(p.previousInstitution || '');
          setProfPassYear(p.passingYear != null ? String(p.passingYear) : '');
          setProfEntranceName(p.entranceExamName || '');
          setProfEntranceScore(p.entranceScore || '');
          setProfCitizenship(p.citizenshipNo || '');
        }
      })
      .catch(() => undefined);
  }, [session, favoritesVersion, refreshApplications]);

  const handleSaveCommonProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfMsg(null);
    setProfErr(null);
    if (!session?.accessToken || session.accessToken === 'demo-jwt-token') {
      setProfErr('Sign in with a live Student account to save your Common Profile.');
      return;
    }
    try {
      const res = await fetch(`${API_BASE_URL}/hub/student-profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.accessToken}`,
        },
        body: JSON.stringify({
          phone: profPhone || undefined,
          dateOfBirth: profDob || undefined,
          gender: profGender,
          address: profAddress || undefined,
          seeGpa: profSeeGpa ? Number(profSeeGpa) : null,
          plusTwoGpa: profPlusTwoGpa ? Number(profPlusTwoGpa) : null,
          plusTwoStream: profStream as any,
          plusTwoBoard: profBoard || undefined,
          previousInstitution: profPrevInst || undefined,
          passingYear: profPassYear ? Number(profPassYear) : null,
          entranceExamName: profEntranceName || undefined,
          entranceScore: profEntranceScore || undefined,
          citizenshipNo: profCitizenship || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const detail = Array.isArray(data?.errors)
          ? data.errors.map((x: any) => x.message).join('; ')
          : '';
        setProfErr(detail || data?.message || 'Unable to save Common Profile.');
        return;
      }
      setProfMsg('Common Application Profile saved. All "Apply Here" forms will now auto-fill.');
    } catch {
      setProfErr('Network error saving profile.');
    }
  };

  const handleDownloadReceiptPdf = async (applicationId: string) => {
    if (!session?.accessToken || session.accessToken === 'demo-jwt-token') return;
    try {
      const res = await fetch(`${API_BASE_URL}/hub/pdf/application/${applicationId}`, {
        headers: { Authorization: `Bearer ${session.accessToken}` },
      });
      if (!res.ok) {
        setActionErr('Failed to download official PDF receipt.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `collegenepal-receipt-${applicationId.slice(0, 8)}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setActionErr('Unable to download PDF receipt.');
    }
  };

  const handleWithdraw = async (id: string) => {
    setActionErr(null);
    setActionMsg(null);
    const res = await updateApplicationStatusLocal(id, 'WITHDRAWN');
    if (!res.ok) setActionErr(res.error || 'Failed to withdraw application.');
    else setActionMsg('Application status updated to WITHDRAWN in PostgreSQL.');
  };

  const handleDelete = async (id: string) => {
    setActionErr(null);
    setActionMsg(null);
    const res = await deleteApplicationLocal(id);
    if (!res.ok) setActionErr(res.error || 'Failed to delete application.');
    else setActionMsg('Application and uploaded documents permanently deleted (GDPR).');
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    setPwErr(null);
    if (!session?.accessToken || session.accessToken === 'demo-jwt-token') {
      setPwErr('Sign in with a live student session to change your password.');
      return;
    }
    try {
      const res = await fetch(`${API_BASE_URL}/auth/change-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.accessToken}`,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const detail = Array.isArray(data?.errors)
          ? data.errors.map((x: any) => x.message).join('; ')
          : '';
        setPwErr(detail || data?.message || 'Password change failed.');
        return;
      }
      setPwMsg(data?.message || 'Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
    } catch {
      setPwErr('Unable to reach API server.');
    }
  };

  useEffect(() => {
    setAppPage(1);
  }, [appQ, appStatus, appLimit]);

  useEffect(() => {
    setSavedPage(1);
  }, [savedQ, savedLimit]);

  const filteredApps = useMemo(() => {
    const q = appQ.trim().toLowerCase();
    return applications.filter((app) => {
      if (appStatus !== 'ALL' && app.status !== appStatus) return false;
      if (q) {
        const hay = `${app.offering?.program?.name || ''} ${app.offering?.college?.name || ''} ${app.preferredIntake || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [applications, appQ, appStatus]);

  const recentUpdates = applications.flatMap((app) =>
    app.status === 'ACCEPTED' || app.status === 'UNDER_REVIEW' || app.status === 'REJECTED'
      ? [{ app, message: admissionMessages[app.status] }]
      : [],
  ).slice(0, 3);

  const appTotalPages = Math.max(1, Math.ceil(filteredApps.length / appLimit));
  const pagedApps = useMemo(
    () => filteredApps.slice((appPage - 1) * appLimit, appPage * appLimit),
    [filteredApps, appPage, appLimit],
  );

  const filteredSaved = useMemo(() => {
    const q = savedQ.trim().toLowerCase();
    if (!q) return savedOfferings;
    return savedOfferings.filter((item) => {
      const hay = `${item.program?.name || ''} ${item.college?.name || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [savedOfferings, savedQ]);

  const savedColleges = useMemo(
    () => collegeRows.filter((r) => r.saved),
    [collegeRows],
  );

  const filteredSavedColleges = useMemo(() => {
    const q = savedQ.trim().toLowerCase();
    if (!q) return savedColleges;
    return savedColleges.filter((c) => c.name.toLowerCase().includes(q));
  }, [savedColleges, savedQ]);

  const savedTotalPages = Math.max(1, Math.ceil(filteredSaved.length / savedLimit));
  const pagedSaved = useMemo(
    () => filteredSaved.slice((savedPage - 1) * savedLimit, savedPage * savedLimit),
    [filteredSaved, savedPage, savedLimit],
  );

  if (!session) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <div className="rounded-2xl border border-blue-100 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <Lock className="mx-auto h-10 w-10 text-blue-600" />
          <h1 className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">
            Student Dashboard Sign-In Required
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Sign in with your Student account to track submitted applications, download uploaded documents, and manage saved courses.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/login/student"
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
            >
              Student Login
            </Link>
            <Link
              href="/register"
              className="rounded-xl border border-blue-200 bg-blue-50 px-5 py-2.5 text-xs font-bold text-blue-700 hover:bg-blue-100"
            >
              Register Student Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-blue-700 p-8 text-white">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-blue-200">
            Student &amp; Applicant Portal
          </span>
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">
            Welcome, {session.user.fullName}
          </h1>
          <p className="mt-1 text-xs text-blue-100">
            Email: {session.user.email} • Track your online college applications and saved courses.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            void refreshApplications();
            void refreshFavorites();
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-4 py-2 text-xs font-bold text-white hover:bg-white/25"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Refresh updates
        </button>
      </div>

      <div aria-live="polite">
        {recentUpdates.length > 0 && (
          <section aria-labelledby="admission-updates" className="rounded-xl border border-blue-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 id="admission-updates" className="flex items-center gap-2 text-xl font-bold">
              <BellRing aria-hidden="true" className="h-5 w-5 text-blue-600" /> Application notifications
            </h2>
            <ul className="mt-3 divide-y divide-slate-200 dark:divide-slate-700">
              {recentUpdates.map(({ app, message }) => (
                <li key={app.id} className="py-3">
                  <p className="text-lg font-semibold">{message}</p>
                  <p>{app.offering.program.name} at {app.offering.college.name}</p>
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    {app.preferredIntake} intake
                    {app.offering.program.durationYears > 0 && ` · ${app.offering.program.durationYears} ${app.offering.program.durationYears === 1 ? 'year' : 'years'}`}
                  </p>
                  <Link href={`/offerings/${app.collegeProgramId}`} className="font-semibold text-blue-700 underline dark:text-blue-300">
                    View course details
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {/* My Applications with Status */}
      <section className="rounded-xl border border-blue-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <FileCheck2 className="h-5 w-5 text-blue-600" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              My Applications ({filteredApps.length})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={appQ}
                onChange={(e) => setAppQ(e.target.value)}
                placeholder="Search applications..."
                aria-label="Search my applications"
                className="w-full rounded-xl border border-slate-300 py-1.5 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <select
              aria-label="Filter applications by status"
              value={appStatus}
              onChange={(e) => setAppStatus(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="ALL">All Statuses</option>
              <option value="SUBMITTED">SUBMITTED</option>
              <option value="UNDER_REVIEW">UNDER_REVIEW</option>
              <option value="ACCEPTED">ACCEPTED</option>
              <option value="REJECTED">REJECTED</option>
              <option value="WITHDRAWN">WITHDRAWN</option>
            </select>
          </div>
        </div>

        {actionMsg && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
            {actionMsg}
          </div>
        )}
        {actionErr && (
          <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
            {actionErr}
          </div>
        )}

        {pagedApps.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">
            {applications.length === 0
              ? 'You have not submitted any applications yet. Browse courses and click "Apply Here".'
              : 'No applications match the selected filters.'}
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            {pagedApps.map((app) => (
              <div
                key={app.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 p-4 dark:border-slate-800"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-3 py-0.5 text-xs font-bold ${
                        app.status === 'ACCEPTED'
                          ? 'bg-emerald-50 text-emerald-700'
                          : app.status === 'REJECTED' || app.status === 'WITHDRAWN'
                            ? 'bg-red-50 text-red-700'
                            : 'bg-blue-50 text-blue-700'
                      }`}
                    >
                      {app.status}
                    </span>
                    <span className="text-xs text-slate-500">
                      Intake: {app.preferredIntake} • GPA: {app.gpaOrPercentage}
                    </span>
                  </div>
                  <h3 className="mt-1 font-bold text-slate-900 dark:text-white">
                    {app.offering.program.name} — {app.offering.college.name}
                  </h3>
                  <Link href={`/offerings/${app.collegeProgramId}`} className="text-sm font-semibold text-blue-700 underline dark:text-blue-300">
                    Course details
                  </Link>
                  {app.award && <AwardSummary award={app.award} />}
                  {app.status === 'REJECTED' && app.rejectionRemarks && (
                    <div className="mt-2 rounded-lg border border-red-200 bg-red-50/70 px-3 py-1.5 text-xs text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200">
                      <strong>Rejection remarks:</strong> {app.rejectionRemarks}
                    </div>
                  )}
                  {app.documents && app.documents.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {app.documents.map((doc) => (
                        <a
                          key={doc.id}
                          href={doc.signedDownloadUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100"
                        >
                          <FileDown className="h-3 w-3" /> {doc.originalName}
                        </a>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {session.accessToken !== 'demo-jwt-token' && (
                    <button
                      type="button"
                      onClick={() => void handleDownloadReceiptPdf(app.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                    >
                      <FileDown className="h-3.5 w-3.5" /> Receipt PDF
                    </button>
                  )}
                  {app.status !== 'WITHDRAWN' && (
                    <button
                      type="button"
                      onClick={() => void handleWithdraw(app.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Withdraw
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleDelete(app.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete Data (GDPR)
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <PaginationBar
          page={appPage}
          totalPages={appTotalPages}
          total={filteredApps.length}
          limit={appLimit}
          pageSizeOptions={[5, 10, 20]}
          onPageChange={setAppPage}
          onLimitChange={(l) => {
            setAppLimit(l);
            setAppPage(1);
          }}
        />
      </section>

      {/* Saved Colleges & Programs */}
      <section className="rounded-xl border border-blue-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Heart className="h-5 w-5 text-blue-600" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Saved Colleges &amp; Programs ({filteredSavedColleges.length + filteredSaved.length})
            </h2>
          </div>

          <div className="relative min-w-[240px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={savedQ}
              onChange={(e) => setSavedQ(e.target.value)}
              placeholder="Search saved colleges & programs..."
              aria-label="Search saved colleges and programs"
              className="w-full rounded-xl border border-slate-300 py-1.5 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        </div>

        {filteredSavedColleges.length === 0 && pagedSaved.length === 0 ? (
          <div className="mt-4 space-y-2 text-sm text-slate-500">
            <p>
              {savedColleges.length === 0 && savedOfferings.length === 0
                ? 'No saved colleges or courses yet. Click Save on any college or heart any course card to shortlist it.'
                : 'No saved colleges or programs match your search.'}
            </p>
            <div className="flex flex-wrap gap-3 text-xs font-semibold">
              <Link href="/search" className="text-blue-700 hover:underline dark:text-blue-400">
                Browse Courses →
              </Link>
              <Link href="/colleges" className="text-blue-700 hover:underline dark:text-blue-400">
                Browse Colleges →
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-6">
            {pagedSaved.length > 0 && (
              <div>
                <h3 className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <Heart className="h-3.5 w-3.5 text-blue-600" />
                  Saved Courses / Programs ({filteredSaved.length})
                </h3>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {pagedSaved.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                    >
                      <div className="min-w-0">
                        <h4 className="truncate font-bold text-slate-900 dark:text-white">
                          {item.program.name}
                        </h4>
                        <p className="truncate text-xs text-slate-500">
                          {item.college.name} • {formatNpr(item.feeStructure.totalEstimatedFee)}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Link
                          href={`/offerings/${item.id}`}
                          className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
                        >
                          View &amp; Apply
                        </Link>
                        <button
                          type="button"
                          onClick={() => void toggleFavorite(item.id)}
                          className="text-xs font-semibold text-red-600 hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <PaginationBar
                  page={savedPage}
                  totalPages={savedTotalPages}
                  total={filteredSaved.length}
                  limit={savedLimit}
                  pageSizeOptions={[6, 12, 24]}
                  onPageChange={setSavedPage}
                  onLimitChange={(l) => {
                    setSavedLimit(l);
                    setSavedPage(1);
                  }}
                />
              </div>
            )}

            {filteredSavedColleges.length > 0 && (
              <div>
                <h3 className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <Building2 className="h-3.5 w-3.5 text-blue-600" />
                  Saved Colleges ({filteredSavedColleges.length})
                </h3>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {filteredSavedColleges.map((col) => (
                    <div
                      key={col.collegeId}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                    >
                      <div className="min-w-0">
                        <h4 className="truncate font-bold text-slate-900 dark:text-white">
                          {col.name}
                        </h4>
                        <p className="text-xs text-slate-500">Saved college shortlist</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Link
                          href={`/colleges/${col.slug}`}
                          className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100 dark:border-slate-700 dark:bg-slate-800 dark:text-blue-300"
                        >
                          View College
                        </Link>
                        <button
                          type="button"
                          onClick={() =>
                            void updateCollegeActivity(
                              { id: col.collegeId, name: col.name, slug: col.slug },
                              { saved: false },
                            )
                          }
                          className="text-xs font-semibold text-red-600 hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      <details className="panel">
        <summary className="cursor-pointer text-lg font-bold">Application profile</summary>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Save your contact and academic details to fill out future applications faster.</p>
        <form onSubmit={handleSaveCommonProfile} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="block text-xs">
            <span className="font-semibold text-slate-600 dark:text-slate-300">Phone (+977)</span>
            <input
              value={profPhone}
              onChange={(e) => setProfPhone(e.target.value)}
              placeholder="+977-9841234567"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-slate-600 dark:text-slate-300">Date of Birth</span>
            <input
              type="date"
              value={profDob}
              onChange={(e) => setProfDob(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-slate-600 dark:text-slate-300">Gender</span>
            <select
              value={profGender}
              onChange={(e) => setProfGender(e.target.value as any)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
              <option value="Prefer not to say">Prefer not to say</option>
            </select>
          </label>
          <label className="block text-xs sm:col-span-2">
            <span className="font-semibold text-slate-600 dark:text-slate-300">Permanent / Current Address</span>
            <input
              value={profAddress}
              onChange={(e) => setProfAddress(e.target.value)}
              placeholder="Baneshwor, Kathmandu"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-slate-600 dark:text-slate-300">Citizenship / NID No.</span>
            <input
              value={profCitizenship}
              onChange={(e) => setProfCitizenship(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-slate-600 dark:text-slate-300">SEE GPA</span>
            <input
              type="number"
              step="0.05"
              min="0"
              max="4"
              value={profSeeGpa}
              onChange={(e) => setProfSeeGpa(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-slate-600 dark:text-slate-300">+2 / Equivalent GPA</span>
            <input
              type="number"
              step="0.05"
              min="0"
              max="4"
              value={profPlusTwoGpa}
              onChange={(e) => setProfPlusTwoGpa(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-slate-600 dark:text-slate-300">+2 Stream</span>
            <select
              value={profStream}
              onChange={(e) => setProfStream(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="Science">Science</option>
              <option value="Management">Management</option>
              <option value="Humanities">Humanities</option>
              <option value="Education">Education</option>
              <option value="Diploma">Diploma</option>
            </select>
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-slate-600 dark:text-slate-300">Previous School / +2 College</span>
            <input
              value={profPrevInst}
              onChange={(e) => setProfPrevInst(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-slate-600 dark:text-slate-300">Passing Year</span>
            <input
              type="number"
              value={profPassYear}
              onChange={(e) => setProfPassYear(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-slate-600 dark:text-slate-300">Entrance Exam &amp; Score</span>
            <div className="mt-1 flex gap-2">
              <input
                value={profEntranceName}
                onChange={(e) => setProfEntranceName(e.target.value)}
                placeholder="IOE / CSIT / CMAT"
                className="w-2/3 rounded-xl border border-slate-300 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                value={profEntranceScore}
                onChange={(e) => setProfEntranceScore(e.target.value)}
                placeholder="Score"
                className="w-1/3 rounded-xl border border-slate-300 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </label>
          <div className="sm:col-span-3 flex items-center justify-between pt-2">
            <div>
              {profMsg && <p className="text-xs font-semibold text-emerald-700">{profMsg}</p>}
              {profErr && <p className="text-xs font-semibold text-red-600">{profErr}</p>}
            </div>
            <button
              type="submit"
              className="rounded-xl bg-blue-700 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-600"
            >
              Save Common Application Profile
            </button>
          </div>
        </form>
      </details>

      <StudentCollegeLists />

      {/* Change Password */}
      <section className="rounded-xl border border-blue-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
          <KeyRound className="h-5 w-5 text-blue-600" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Account Security — Change Password
          </h2>
        </div>

        <form onSubmit={handleChangePassword} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="stu-cur-pw" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Current Password
            </label>
            <input
              id="stu-cur-pw"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label htmlFor="stu-new-pw" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
              New Password (Min 10 chars, strong)
            </label>
            <input
              id="stu-new-pw"
              type="password"
              required
              minLength={10}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
            >
              Update Password
            </button>
          </div>
        </form>
        {pwMsg && <p className="mt-3 text-xs font-semibold text-emerald-700">{pwMsg}</p>}
        {pwErr && <p className="mt-3 text-xs font-semibold text-red-600">{pwErr}</p>}
      </section>
    </div>
  );
}
