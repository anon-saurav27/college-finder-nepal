'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Upload,
  CheckCircle2,
  Building2,
  Lock,
  RefreshCw,
  Trash2,
  Plus,
  Globe,
  Search,
  Download,
} from 'lucide-react';
import { API_BASE_URL } from '@/lib/api-data';
import { useApp } from '@/components/AppProvider';
import { DataExportPanel, ExportDatasetOption } from '@/components/DataExportPanel';
import { ChangePasswordCard } from '@/components/ChangePasswordCard';
import { SoftDeletedInstitutionGate } from '@/components/SoftDeletedInstitutionGate';
import { PaginationBar } from '@/components/PaginationBar';
import { useDebouncedValue } from '@/lib/useDebouncedValue';

import { UniversityAdmissions } from '@/components/UniversityAdmissions';

import { UniversityExamNotices } from '@/components/UniversityExamNotices';

type UniTab = 'exams' | 'programs' | 'syllabus' | 'colleges' | 'profile';

interface SyllabusTerm {
  id: string;
  termNumber: number;
  type: 'YEAR' | 'SEMESTER';
  title?: string | null;
  termCreditHours: number;
  subjects: { id: string; code: string; name: string; creditHours: number; isElective: boolean }[];
}

function termLabel(term: SyllabusTerm) {
  return term.title?.trim() || `${term.type === 'YEAR' ? 'Year' : 'Semester'} ${term.termNumber}`;
}

const UNIVERSITY_EXPORT_DATASETS: ExportDatasetOption[] = [
  {
    id: 'courses',
    label: 'University Courses / Programs',
    description: 'Academic degree catalog with syllabus terms, subjects, credits, and eligibility.',
  },
  {
    id: 'colleges',
    label: 'Affiliated Colleges',
    description: 'All colleges affiliated with your university, including district and approval status.',
  },
  {
    id: 'universities',
    label: 'University Profile Data',
    description: 'Official university profile, contact details, website, and summary counts.',
  },
  {
    id: 'offerings',
    label: 'Affiliated Course Offerings',
    description: 'Seats, fees (NPR), scholarships, and intake months across affiliated colleges.',
  },
  {
    id: 'applications',
    label: 'Student Applications',
    description: 'Applications submitted to your affiliated colleges with statuses and scholarships.',
  },
  {
    id: 'all',
    label: 'All University Data Bundle',
    description: 'Combined export of your university profile, colleges, courses, offerings & applications.',
  },
];

export default function UniversityDashboardPage() {
  const { session, logout } = useApp();
  const [admissionsCollege, setAdmissionsCollege] = useState<string | null>(null);
  const [tab, setTab] = useState<UniTab>('programs');
  const [showExportPanel, setShowExportPanel] = useState(false);

  const [university, setUniversity] = useState<any>(null);
  const [levels, setLevels] = useState<any[]>([]);
  const [affiliatedColleges, setAffiliatedColleges] = useState<any[]>([]);
  const [selectedProgramId, setSelectedProgramId] = useState('');
  const [syllabus, setSyllabus] = useState<{
    programId: string; terms: SyllabusTerm[]; selectedTermId: string;
  } | null>(null);
  const [syllabusVersion, setSyllabusVersion] = useState(0);
  const [failedSyllabusId, setFailedSyllabusId] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Programs tab filters & pagination
  const [progQ, setProgQ] = useState('');
  const [progLevelFilter, setProgLevelFilter] = useState('ALL');
  const [progStructFilter, setProgStructFilter] = useState<'ALL' | 'SEMESTER' | 'YEARLY'>('ALL');
  const [progPage, setProgPage] = useState(1);
  const [progLimit, setProgLimit] = useState(12);

  // Affiliated colleges server-side search & pagination
  const [colQ, setColQ] = useState('');
  const debouncedColQ = useDebouncedValue(colQ, 200);
  const [colStatus, setColStatus] = useState('ALL');
  const [colPage, setColPage] = useState(1);
  const [colLimit, setColLimit] = useState(12);
  const [colMeta, setColMeta] = useState({ page: 1, limit: 12, total: 0, totalPages: 1 });
  const [colLoading, setColLoading] = useState(false);
  const [colReloadTick, setColReloadTick] = useState(0);

  // Create program state
  const [progName, setProgName] = useState('');
  const [progCode, setProgCode] = useState('');
  const [levelId, setLevelId] = useState('');
  const [structureType, setStructureType] = useState<'SEMESTER' | 'YEARLY'>('SEMESTER');
  const [durationUnits, setDurationUnits] = useState('8');
  const [progDesc, setProgDesc] = useState('');
  const [baseEligibility, setBaseEligibility] = useState('');
  const [careerProspects, setCareerProspects] = useState('');

  // Term & subject quick-add state
  const [termNum, setTermNum] = useState('1');
  const [termTitle, setTermTitle] = useState('');
  const [subCode, setSubCode] = useState('');
  const [subName, setSubName] = useState('');
  const [subCredits, setSubCredits] = useState('3');
  const [subElective, setSubElective] = useState(false);

  // Bulk CSV state
  const [csvText, setCsvText] = useState(
    [
      'termNumber,code,name,creditHours,isElective,electiveGroup,theoryMarks,practicalMarks',
      '1,BIT101,Introduction to Information Technology,3,false,,60,40',
      '1,BIT102,C Programming,3,false,,60,40',
      '8,BIT454,Cloud Computing & Data Warehousing,3,true,Elective III,60,40',
    ].join('\n'),
  );
  const [previewRows, setPreviewRows] = useState<any[] | null>(null);

  // Profile edit state
  const [uniDesc, setUniDesc] = useState('');
  const [uniWebsite, setUniWebsite] = useState('');
  const [uniEmail, setUniEmail] = useState('');
  const [uniPhone, setUniPhone] = useState('');
  const [uniAddress, setUniAddress] = useState('');
  const [uniEstYear, setUniEstYear] = useState('');

  const token = session?.accessToken;
  const isAuthorized = Boolean(
    token && token !== 'demo-jwt-token' && (session?.user.role === 'UNIVERSITY' || session?.user.role === 'ADMIN'),
  );

  useEffect(() => {
    if (!isAuthorized || !selectedProgramId) return;
    const controller = new AbortController();
    async function readSyllabus() {
      try {
        const res = await fetch(`${API_BASE_URL}/programs/${selectedProgramId}`, {
          cache: 'no-store', signal: controller.signal,
        });
        if (!res.ok) throw new Error('Could not load syllabus');
        const detail = await res.json();
        if (detail.id !== selectedProgramId || !Array.isArray(detail.syllabus)) throw new Error('Invalid syllabus');
        if (controller.signal.aborted) return;
        const terms: SyllabusTerm[] = detail.syllabus;
        setSyllabus(previous => ({
          programId: selectedProgramId, terms,
          selectedTermId: terms.find(t => t.id === previous?.selectedTermId)?.id || terms[0]?.id || '',
        }));
        setFailedSyllabusId('');
      } catch {
        if (!controller.signal.aborted) setFailedSyllabusId(selectedProgramId);
      }
    }
    void readSyllabus();
    return () => controller.abort();
  }, [isAuthorized, selectedProgramId, syllabusVersion]);

  const loadDashboard = useCallback(async (): Promise<boolean> => {
    if (!isAuthorized || !token) return false;
    setLoading(true);
    try {
      let profileUrl = `${API_BASE_URL}/universities/me/profile`;
      if (session?.user.role === 'ADMIN' && !session.user.universityId) {
        const listRes = await fetch(`${API_BASE_URL}/universities?limit=1`, { cache: 'no-store' });
        const listJson = listRes.ok ? await listRes.json() : null;
        const firstId = listJson?.data?.[0]?.id;
        if (firstId) profileUrl = `${API_BASE_URL}/universities/${firstId}`;
      }

      const [profRes, lvlRes] = await Promise.all([
        fetch(profileUrl, {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        }),
        fetch(`${API_BASE_URL}/programs/levels`, { cache: 'no-store' }),
      ]);

      if (lvlRes.ok) {
        const lvls = await lvlRes.json();
        if (Array.isArray(lvls)) {
          setLevels(lvls);
          setLevelId((prev) =>
            lvls.some((l: any) => l.id === prev)
              ? prev
              : lvls.find((l: any) => l.name === 'Bachelor')?.id || lvls[0]?.id || '',
          );
        }
      }

      if (!profRes.ok) return Boolean(session?.user.institutionDeleted);
      const uniData = await profRes.json();
      setUniversity(uniData);
      if (uniData?.isSoftDeleted || uniData?.deletedAt) {
        return true;
      }
      setUniDesc(uniData.description || '');
      setUniWebsite(uniData.website || '');
      setUniEmail(uniData.contactEmail || '');
      setUniPhone(uniData.contactPhone || '');
      setUniAddress(uniData.address || '');
      setUniEstYear(uniData.establishedYear ? String(uniData.establishedYear) : '');

      const uniProgs = Array.isArray(uniData.programs) ? uniData.programs : [];
      setSelectedProgramId(current => uniProgs.some((p: any) => p.id === current) ? current : uniProgs[0]?.id || '');
      return false;
    } catch {
      return Boolean(session?.user.institutionDeleted);
    } finally {
      setLoading(false);
    }
  }, [isAuthorized, token, session]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    setProgPage(1);
  }, [progQ, progLevelFilter, progStructFilter, progLimit]);

  useEffect(() => {
    setColPage(1);
  }, [debouncedColQ, colStatus, colLimit]);

  const uniId = university?.id || session?.user.universityId || '';

  const isSoftDeleted =
    session?.user.role === 'UNIVERSITY' &&
    Boolean(
      session.user.institutionDeleted || university?.isSoftDeleted || university?.deletedAt,
    );

  useEffect(() => {
    if (!isAuthorized || !token || !uniId || isSoftDeleted) return;
    const ctrl = new AbortController();
    const params = new URLSearchParams({
      page: String(colPage),
      limit: String(colLimit),
    });
    if (debouncedColQ.trim()) params.set('q', debouncedColQ.trim());
    if (colStatus !== 'ALL') params.set('status', colStatus);

    setColLoading(true);
    fetch(`${API_BASE_URL}/universities/${uniId}/colleges?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
      signal: ctrl.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((colJson) => {
        if (!colJson) return;
        setAffiliatedColleges(Array.isArray(colJson.data) ? colJson.data : []);
        if (colJson.meta) setColMeta(colJson.meta);
      })
      .catch(() => undefined)
      .finally(() => setColLoading(false));

    return () => ctrl.abort();
  }, [isAuthorized, token, uniId, isSoftDeleted, colPage, colLimit, debouncedColQ, colStatus, colReloadTick]);

  const programs: any[] = useMemo(
    () => (Array.isArray(university?.programs) ? university.programs : []),
    [university],
  );

  const filteredPrograms = useMemo(() => {
    const q = progQ.trim().toLowerCase();
    return programs.filter((prog) => {
      if (progLevelFilter !== 'ALL' && prog.levelName !== progLevelFilter) return false;
      if (progStructFilter !== 'ALL' && prog.structureType !== progStructFilter) return false;
      if (q) {
        const hay = `${prog.name || ''} ${prog.code || ''} ${prog.levelName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [programs, progQ, progLevelFilter, progStructFilter]);

  const progTotalPages = Math.max(1, Math.ceil(filteredPrograms.length / progLimit));
  const pagedPrograms = useMemo(
    () => filteredPrograms.slice((progPage - 1) * progLimit, progPage * progLimit),
    [filteredPrograms, progPage, progLimit],
  );

  if (!session || (session.user.role !== 'UNIVERSITY' && session.user.role !== 'ADMIN')) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <div className="rounded-2xl border border-blue-100 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <Lock className="mx-auto h-10 w-10 text-blue-600" />
          <h1 className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">
            University Registrar Sign-In Required
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Sign in with a University account to create academic programs, edit yearly/semester syllabuses, and approve affiliated colleges.
          </p>
          <Link
            href="/login/university"
            className="mt-6 inline-block rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
          >
            Go to University Login
          </Link>
        </div>
      </div>
    );
  }

  if (isSoftDeleted && token) {
    return (
      <SoftDeletedInstitutionGate
        institutionType="UNIVERSITY"
        institutionName={university?.name || session.user.deletedInstitutionName}
        deletedAt={university?.deletedAt || session.user.deletedAt}
        initialRequested={Boolean(university?.restoreRequested ?? session.user.restoreRequested)}
        initialRequestedAt={
          university?.restoreRequestedAt || session.user.restoreRequestedAt || null
        }
        initialReason={university?.restoreRequestReason || null}
        token={token}
        onRecheck={loadDashboard}
        onLogout={logout}
      />
    );
  }

  const handleCreateProgram = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/programs`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...(session.user.role === 'ADMIN' && uniId ? { universityId: uniId } : {}),
          levelId: levelId || undefined,
          name: progName,
          code: progCode,
          structureType,
          durationUnits: Number(durationUnits),
          description: progDesc || undefined,
          baseEligibility: baseEligibility || undefined,
          careerProspects: careerProspects || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: 'err', text: data?.message || `Failed to create program (${res.status}).` });
        return;
      }
      setProgName('');
      setProgCode('');
      setProgDesc('');
      setSelectedProgramId(data.id);
      setFeedback({ type: 'ok', text: `Program "${data.name}" saved to PostgreSQL.` });
      await loadDashboard();
    } catch {
      setFeedback({ type: 'err', text: 'Network error creating program.' });
    }
  };

  const handleDeleteProgram = async (progId: string, name: string) => {
    if (!token) return;
    setFeedback(null);
    const res = await fetch(`${API_BASE_URL}/programs/${progId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => null);
    if (!res || !res.ok) {
      setFeedback({ type: 'err', text: `Failed to delete "${name}".` });
      return;
    }
    setFeedback({ type: 'ok', text: `Deleted program "${name}".` });
    await loadDashboard();
  };

  const handleAddTerm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !currentSyllabus) return;
    setFeedback(null);
    const type = programs.find(p => p.id === selectedProgramId)?.structureType === 'YEARLY' ? 'YEAR' : 'SEMESTER';
    const res = await fetch(`${API_BASE_URL}/programs/${selectedProgramId}/terms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        type,
        termNumber: Number(termNum),
        ...(termTitle.trim() ? { title: termTitle.trim() } : {}),
      }),
    }).catch(() => null);
    if (!res || !res.ok) {
      const err = res ? await res.json().catch(() => ({})) : {};
      setFeedback({ type: 'err', text: err?.message || 'Failed to add term.' });
      return;
    }
    const term = await res.json() as SyllabusTerm;
    setSyllabus(previous => {
      if (previous?.programId !== selectedProgramId) return previous;
      const terms = previous.terms.filter(t => t.id !== term.id);
      terms.push({ ...term, subjects: [], termCreditHours: 0 });
      return { ...previous, terms: terms.sort((a, b) => a.termNumber - b.termNumber), selectedTermId: term.id };
    });
    setTermTitle('');
    setFeedback({ type: 'ok', text: `${type} ${termNum} added to syllabus.` });
    setSyllabusVersion(v => v + 1);
  };

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !targetTermId) return;
    setFeedback(null);
    const res = await fetch(`${API_BASE_URL}/programs/terms/${targetTermId}/subjects`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        code: subCode,
        name: subName,
        creditHours: Number(subCredits),
        isElective: subElective,
      }),
    }).catch(() => null);
    if (!res || !res.ok) {
      const err = res ? await res.json().catch(() => ({})) : {};
      setFeedback({ type: 'err', text: err?.message || 'Failed to add subject.' });
      return;
    }
    setSubCode('');
    setSubName('');
    setFeedback({ type: 'ok', text: `Subject "${subCode.toUpperCase()}" added and credits updated.` });
    setSyllabusVersion(v => v + 1);
    await loadDashboard();
  };

  const handleDeleteSubject = async (subjectId: string) => {
    if (!token) return;
    const res = await fetch(`${API_BASE_URL}/programs/subjects/${subjectId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => null);
    if (res && res.ok) {
      setFeedback({ type: 'ok', text: 'Subject removed from syllabus.' });
      setSyllabusVersion(v => v + 1);
      await loadDashboard();
    }
  };

  const handlePreviewCsv = async () => {
    setFeedback(null);
    if (!token || !selectedProgramId) return;
    try {
      const res = await fetch(`${API_BASE_URL}/programs/${selectedProgramId}/syllabus/import`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ csvText, dryRun: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: 'err', text: data?.message || 'CSV validation failed.' });
        return;
      }
      setPreviewRows(Array.isArray(data?.preview) ? data.preview : []);
      setFeedback({
        type: 'ok',
        text: `Validated ${data.validCount} rows (${data.totalPreviewCredits} credit hours).`,
      });
    } catch {
      setFeedback({ type: 'err', text: 'Network error validating CSV.' });
    }
  };

  const handleCommitCsv = async () => {
    setFeedback(null);
    if (!token || !selectedProgramId) return;
    try {
      const res = await fetch(`${API_BASE_URL}/programs/${selectedProgramId}/syllabus/import`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ csvText, dryRun: false, replaceExisting: false }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: 'err', text: data?.message || 'CSV import failed.' });
        return;
      }
      setPreviewRows(null);
      setFeedback({
        type: 'ok',
        text: `Imported ${data.importedCount} subjects into PostgreSQL and recalculated credits.`,
      });
      setSyllabusVersion(v => v + 1);
      await loadDashboard();
    } catch {
      setFeedback({ type: 'err', text: 'Network error importing CSV.' });
    }
  };

  const handleAffiliation = async (collegeId: string, affiliationStatus: 'APPROVED' | 'REJECTED') => {
    if (!token || !uniId) return;
    setFeedback(null);
    const res = await fetch(
      `${API_BASE_URL}/universities/${uniId}/colleges/${collegeId}/affiliation`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ affiliationStatus }),
      },
    ).catch(() => null);
    if (!res || !res.ok) {
      setFeedback({ type: 'err', text: 'Failed to update college affiliation.' });
      return;
    }
    setFeedback({ type: 'ok', text: `College affiliation status updated to ${affiliationStatus}.` });
    setColReloadTick((t) => t + 1);
    await loadDashboard();
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !uniId) return;
    setFeedback(null);
    const res = await fetch(`${API_BASE_URL}/universities/${uniId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        description: uniDesc,
        website: uniWebsite,
        contactEmail: uniEmail || undefined,
        contactPhone: uniPhone,
        address: uniAddress,
        establishedYear: uniEstYear ? Number(uniEstYear) : undefined,
      }),
    }).catch(() => null);
    if (!res || !res.ok) {
      const err = res ? await res.json().catch(() => ({})) : {};
      setFeedback({ type: 'err', text: err?.message || 'Failed to update university profile.' });
      return;
    }
    setFeedback({ type: 'ok', text: 'University profile updated in PostgreSQL.' });
    await loadDashboard();
  };

  const currentSyllabus = syllabus?.programId === selectedProgramId ? syllabus : null;
  const terms = currentSyllabus?.terms || [];
  const targetTermId = currentSyllabus?.selectedTermId || '';

  const totalAffiliatedCount =
    colMeta.total || university?.collegeCount || affiliatedColleges.length;

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-blue-700 p-8 text-white">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-blue-200">
            University Registrar Portal
          </span>
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">
            {university?.name || 'University Program & Syllabus Manager'}
          </h1>
          <p className="mt-1 text-xs text-blue-100">
            Approval: <strong>{university?.approvalStatus || 'APPROVED'}</strong> •{' '}
            {programs.length} Programs • {totalAffiliatedCount} Affiliated Colleges
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowExportPanel((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-4 py-2 text-xs font-bold text-white hover:bg-white/25"
          >
            <Download className="h-3.5 w-3.5" />
            {showExportPanel ? 'Hide Export Center' : 'Export Data (CSV / Excel / PDF)'}
          </button>
          <button
            type="button"
            onClick={() => {
              setColReloadTick((t) => t + 1);
              setSyllabusVersion(v => v + 1);
              void loadDashboard();
            }}
            disabled={loading || colLoading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-4 py-2 text-xs font-bold text-white hover:bg-white/25"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading || colLoading ? 'animate-spin' : ''}`} />
            Refresh Data
          </button>
        </div>
      </div>

      {showExportPanel && token && (
        <DataExportPanel
          token={token}
          roleLabel="University"
          datasets={UNIVERSITY_EXPORT_DATASETS}
          onFeedback={setFeedback}
        />
      )}

      <ChangePasswordCard token={token ?? undefined} />

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {(
          [
            ['programs', `Programs (${programs.length})`],
            ['syllabus', 'Syllabus Editor & Bulk CSV'],
            ['colleges', `Affiliated Colleges (${totalAffiliatedCount})`],
            ...(session?.user.role === 'UNIVERSITY' && university?.canPublishExams ? [['exams', 'Entrance Exams']] : []),
            ['profile', 'University Profile'],
          ] as [UniTab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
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

      {tab === 'programs' && (
        <div className="space-y-8">
          <section className="rounded-xl border border-blue-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
              <Plus className="h-5 w-5 text-blue-600" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Create New University Program
              </h2>
            </div>

            <form onSubmit={handleCreateProgram} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <label htmlFor="u-prog-name" className="block text-xs font-semibold">
                  Program Name
                </label>
                <input
                  id="u-prog-name"
                  type="text"
                  required
                  placeholder="e.g. Bachelor in Data Science"
                  value={progName}
                  onChange={(e) => setProgName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label htmlFor="u-prog-code" className="block text-xs font-semibold">
                  Code
                </label>
                <input
                  id="u-prog-code"
                  type="text"
                  required
                  placeholder="BDS"
                  value={progCode}
                  onChange={(e) => setProgCode(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label htmlFor="u-prog-lvl" className="block text-xs font-semibold">
                  Level
                </label>
                <select
                  id="u-prog-lvl"
                  value={levelId}
                  onChange={(e) => setLevelId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  {levels.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="u-prog-struct" className="block text-xs font-semibold">
                  Structure Type
                </label>
                <select
                  id="u-prog-struct"
                  value={structureType}
                  onChange={(e) => setStructureType(e.target.value as 'SEMESTER' | 'YEARLY')}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="SEMESTER">SEMESTER</option>
                  <option value="YEARLY">YEARLY</option>
                </select>
              </div>
              <div>
                <label htmlFor="u-prog-units" className="block text-xs font-semibold">
                  Duration ({structureType === 'YEARLY' ? 'Years' : 'Semesters'})
                </label>
                <input
                  id="u-prog-units"
                  type="number"
                  min={1}
                  max={20}
                  required
                  value={durationUnits}
                  onChange={(e) => setDurationUnits(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="u-prog-elig" className="block text-xs font-semibold">
                  Base Eligibility
                </label>
                <input
                  id="u-prog-elig"
                  type="text"
                  value={baseEligibility}
                  onChange={(e) => setBaseEligibility(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="u-prog-desc" className="block text-xs font-semibold">
                  Description
                </label>
                <input
                  id="u-prog-desc"
                  type="text"
                  value={progDesc}
                  onChange={(e) => setProgDesc(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="u-prog-career" className="block text-xs font-semibold">
                  Career Prospects
                </label>
                <input
                  id="u-prog-career"
                  type="text"
                  value={careerProspects}
                  onChange={(e) => setCareerProspects(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div className="sm:col-span-4 flex justify-end">
                <button
                  type="submit"
                  className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
                >
                  Create Program
                </button>
              </div>
            </form>
          </section>

          <section className="rounded-xl border border-blue-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-blue-600" />
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  University Programs ({filteredPrograms.length})
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[200px]">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={progQ}
                    onChange={(e) => setProgQ(e.target.value)}
                    placeholder="Filter programs by name or code..."
                    aria-label="Filter university programs"
                    className="w-full rounded-xl border border-slate-300 py-1.5 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <select
                  aria-label="Filter programs by degree level"
                  value={progLevelFilter}
                  onChange={(e) => setProgLevelFilter(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="ALL">All Levels</option>
                  {levels.map((l) => (
                    <option key={l.id} value={l.name}>
                      {l.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter programs by structure"
                  value={progStructFilter}
                  onChange={(e) =>
                    setProgStructFilter(e.target.value as 'ALL' | 'SEMESTER' | 'YEARLY')
                  }
                  className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="ALL">All Structures</option>
                  <option value="SEMESTER">SEMESTER</option>
                  <option value="YEARLY">YEARLY</option>
                </select>
              </div>
            </div>

            {pagedPrograms.length === 0 ? (
              <p className="mt-6 text-center text-xs text-slate-500">
                No university programs match the selected filters.
              </p>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                {pagedPrograms.map((prog) => (
                  <div
                    key={prog.id}
                    className="flex items-center justify-between rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-bold text-blue-700">
                          {prog.levelName} • {prog.structureType}
                        </span>
                        <span className="font-semibold text-slate-500">
                          {prog.durationUnits}{' '}
                          {prog.structureType === 'YEARLY' ? 'Years' : 'Semesters'} ({prog.totalCreditHours} Cr)
                        </span>
                      </div>
                      <h3 className="mt-1.5 font-bold text-slate-900 dark:text-white">
                        {prog.name} ({prog.code})
                      </h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedProgramId(prog.id);
                          setTab('syllabus');
                        }}
                        className="rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100"
                      >
                        Syllabus
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteProgram(prog.id, prog.name)}
                        aria-label={`Delete ${prog.name}`}
                        className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <PaginationBar
              page={progPage}
              totalPages={progTotalPages}
              total={filteredPrograms.length}
              limit={progLimit}
              pageSizeOptions={[12, 24, 36]}
              onPageChange={setProgPage}
              onLimitChange={(l) => {
                setProgLimit(l);
                setProgPage(1);
              }}
            />
          </section>
        </div>
      )}

      {tab === 'syllabus' && (
        <div className="space-y-8">
          <section className="rounded-xl border border-blue-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Manage Syllabus Terms &amp; Subjects
              </h2>
              <select
                aria-label="Select program to manage syllabus"
                value={selectedProgramId}
                onChange={e => setSelectedProgramId(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
              >
                {programs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.code} • {p.structureType})
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-2">
              <form onSubmit={handleAddTerm} className="rounded-xl bg-slate-50 p-4 space-y-3 dark:bg-slate-800/60">
                <h3 className="text-xs font-bold uppercase text-blue-700">Add Term (Year/Semester)</h3>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="number"
                    min={1}
                    max={20}
                    required
                    value={termNum}
                    onChange={(e) => setTermNum(e.target.value)}
                    placeholder="Number"
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                  <input
                    type="text"
                    value={termTitle}
                    onChange={(e) => setTermTitle(e.target.value)}
                    placeholder="Title (optional)"
                    className="col-span-2 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <button
                  type="submit"
                  disabled={!currentSyllabus}
                  className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
                >
                  Add Term
                </button>
              </form>

              <form onSubmit={handleAddSubject} className="rounded-xl bg-slate-50 p-4 space-y-3 dark:bg-slate-800/60">
                <h3 className="text-xs font-bold uppercase text-blue-700">Add Subject to Term</h3>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    aria-label="Term for new subject"
                    disabled={!terms.length}
                    value={targetTermId}
                    onChange={e => {
                      const selectedTermId = e.target.value;
                      setSyllabus(previous => previous && { ...previous, selectedTermId });
                    }}
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  >
                    {!terms.length && <option value="">
                      {!selectedProgramId ? 'Select a program' : failedSyllabusId === selectedProgramId
                        ? 'Could not load terms. Refresh Data to retry.' : currentSyllabus ? 'Add a term first' : 'Loading terms…'}
                    </option>}
                    {terms.map((t) => (
                      <option key={t.id} value={t.id}>
                        {termLabel(t)}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    value={subCode}
                    onChange={(e) => setSubCode(e.target.value)}
                    placeholder="Code (e.g. CSC109)"
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                  <input
                    type="text"
                    required
                    value={subName}
                    onChange={(e) => setSubName(e.target.value)}
                    placeholder="Subject Name"
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      step="0.5"
                      min={0.5}
                      required
                      value={subCredits}
                      onChange={(e) => setSubCredits(e.target.value)}
                      className="w-20 rounded-lg border border-slate-300 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                    />
                    <label className="flex items-center gap-1 text-xs">
                      <input
                        type="checkbox"
                        checked={subElective}
                        onChange={(e) => setSubElective(e.target.checked)}
                      />
                      Elective
                    </label>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={!targetTermId}
                  className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  Add Subject
                </button>
              </form>
            </div>

            {terms.length > 0 && (
              <div className="mt-6 space-y-4">
                {terms.map((term) => (
                  <div key={term.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-white">
                      <span>{termLabel(term)}</span>
                      <span className="text-blue-700">{term.termCreditHours} Credits</span>
                    </div>
                    <div className="mt-2 divide-y divide-slate-100 text-xs dark:divide-slate-800">
                      {(term.subjects || []).map((sub: any) => (
                        <div key={sub.id} className="flex items-center justify-between py-2">
                          <div>
                            <span className="font-mono font-bold text-blue-700">{sub.code}</span>{' '}
                            <span className="font-medium">{sub.name}</span>{' '}
                            <span className="text-slate-500">({sub.creditHours} Cr)</span>
                            {sub.isElective && (
                              <span className="ml-2 rounded bg-amber-50 px-1.5 py-0.5 text-xs font-bold text-amber-700">
                                Elective
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleDeleteSubject(sub.id)}
                            className="text-red-600 hover:underline"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-blue-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
              <Upload className="h-5 w-5 text-blue-600" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Bulk Syllabus Import (CSV with Validation &amp; Preview)
              </h2>
            </div>

            <div className="mt-4 space-y-3">
              <label htmlFor="csv-syllabus-input" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                CSV Rows (termNumber, code, name, creditHours, isElective, electiveGroup, theoryMarks, practicalMarks)
              </label>
              <textarea
                id="csv-syllabus-input"
                rows={5}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                className="w-full rounded-xl border border-slate-300 p-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
              />
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => void handlePreviewCsv()}
                  className="rounded-xl border border-blue-600 bg-blue-50 px-4 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100"
                >
                  Validate &amp; Preview (dryRun=true)
                </button>
                <button
                  type="button"
                  onClick={() => void handleCommitCsv()}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
                >
                  Import Syllabus Now
                </button>
              </div>

              {previewRows && (
                <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 uppercase text-slate-500 dark:bg-slate-800">
                      <tr>
                        <th className="p-2.5">Term</th>
                        <th className="p-2.5">Code</th>
                        <th className="p-2.5">Subject Name</th>
                        <th className="p-2.5">Credits</th>
                        <th className="p-2.5">Elective</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {previewRows.map((r, i) => (
                        <tr key={i}>
                          <td className="p-2.5">Term {r.termNumber}</td>
                          <td className="p-2.5 font-mono font-bold text-blue-700">{r.code}</td>
                          <td className="p-2.5">{r.name}</td>
                          <td className="p-2.5">{r.creditHours} Cr</td>
                          <td className="p-2.5">
                            {r.isElective ? `Yes (${r.electiveGroup || 'Elective'})` : 'Core'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {tab === 'colleges' && (
        <section className="rounded-xl border border-blue-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-blue-600" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Affiliated Colleges &amp; Affiliation Requests ({colMeta.total})
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[220px]">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={colQ}
                  onChange={(e) => setColQ(e.target.value)}
                  placeholder="Search affiliated colleges..."
                  aria-label="Search affiliated colleges"
                  className="w-full rounded-xl border border-slate-300 py-1.5 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <select
                aria-label="Filter colleges by affiliation status"
                value={colStatus}
                onChange={(e) => setColStatus(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="ALL">All Affiliation Statuses</option>
                <option value="APPROVED">APPROVED</option>
                <option value="PENDING">PENDING</option>
                <option value="REJECTED">REJECTED</option>
              </select>
            </div>
          </div>

          {affiliatedColleges.length === 0 ? (
            <p className="mt-6 text-center text-xs text-slate-500">
              {colLoading ? 'Loading affiliated colleges...' : 'No affiliated colleges match the current filters.'}
            </p>
          ) : (
            <div className="mt-4 space-y-3 text-sm">
              {affiliatedColleges.map((col) => (
                <div
                  key={col.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                >
                  <div>
                    <strong className="text-slate-900 dark:text-white">{col.name}</strong>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-bold text-blue-700">
                        Approval: {col.approvalStatus}
                      </span>
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-bold text-emerald-700">
                        Affiliation: {col.affiliationStatus}
                      </span>
                      <span className="text-slate-500">{col.address}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {col.approvalStatus === 'APPROVED' && col.affiliationStatus === 'APPROVED' &&
                      <button type="button" aria-expanded={admissionsCollege === col.id}
                        className="rounded-lg border px-3 py-1.5 text-xs font-semibold"
                        onClick={() => setAdmissionsCollege(admissionsCollege === col.id ? null : col.id)}>Admission applications</button>}
                    {col.affiliationStatus !== 'APPROVED' && (
                      <button
                        type="button"
                        onClick={() => void handleAffiliation(col.id, 'APPROVED')}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        Approve Affiliation
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleAffiliation(col.id, 'REJECTED')}
                      className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
                    >
                      Reject
                    </button>
                  </div>
                  {admissionsCollege === col.id && token && <UniversityAdmissions key={col.id} collegeId={col.id} token={token} />}
                </div>
              ))}
            </div>
          )}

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

      {tab === 'exams' && university?.canPublishExams && token && uniId && <UniversityExamNotices key={uniId} universityId={uniId} token={token} />}

      {tab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="space-y-4 rounded-xl border border-blue-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            <Globe className="h-5 w-5 text-blue-600" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Edit University Profile
            </h2>
          </div>

          <div>
            <label htmlFor="up-desc" className="block text-xs font-semibold">
              Description
            </label>
            <textarea
              id="up-desc"
              rows={3}
              value={uniDesc}
              onChange={(e) => setUniDesc(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="up-addr" className="block text-xs font-semibold">
                Address
              </label>
              <input
                id="up-addr"
                type="text"
                value={uniAddress}
                onChange={(e) => setUniAddress(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label htmlFor="up-web" className="block text-xs font-semibold">
                Website URL
              </label>
              <input
                id="up-web"
                type="url"
                value={uniWebsite}
                onChange={(e) => setUniWebsite(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label htmlFor="up-email" className="block text-xs font-semibold">
                Contact Email
              </label>
              <input
                id="up-email"
                type="email"
                value={uniEmail}
                onChange={(e) => setUniEmail(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label htmlFor="up-phone" className="block text-xs font-semibold">
                Contact Phone
              </label>
              <input
                id="up-phone"
                type="text"
                value={uniPhone}
                onChange={(e) => setUniPhone(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label htmlFor="up-est" className="block text-xs font-semibold">
                Established Year
              </label>
              <input
                id="up-est"
                type="number"
                value={uniEstYear}
                onChange={(e) => setUniEstYear(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <button
            type="submit"
            className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
          >
            Save University Profile
          </button>
        </form>
      )}
    </div>
  );
}
