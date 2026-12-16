'use client';

import { readPagedRows } from '@/lib/api-data';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ShieldAlert,
  CheckCircle2,
  FileDown,
  Building2,
  Lock,
  RefreshCw,
  ImagePlus,
  Home as HomeIcon,
  Search,
  Download,
} from 'lucide-react';
import { API_BASE_URL, formatNpr } from '@/lib/api-data';
import { mapApiApplication, SubmittedApplicationItem, useApp } from '@/components/AppProvider';
import { DataExportPanel, ExportDatasetOption } from '@/components/DataExportPanel';
import { ChangePasswordCard } from '@/components/ChangePasswordCard';
import { SoftDeletedInstitutionGate } from '@/components/SoftDeletedInstitutionGate';
import { PaginationBar } from '@/components/PaginationBar';
import { AwardSummary, CollegeAwardApproval } from '@/components/AdmissionAward';
import {
  CollegeScholarshipEditor,
  mapApiScholarshipsToDrafts,
  ScholarshipTierDraft,
  toScholarshipPayload,
} from '@/components/CollegeScholarshipEditor';
import type { AdmissionAward } from '@collegenepal/shared';

type CollegeTab = 'offerings' | 'applications' | 'engagement' | 'analytics' | 'profile';

const COLLEGE_EXPORT_DATASETS: ExportDatasetOption[] = [
  {
    id: 'courses',
    label: 'College Courses & Fees',
    description: 'All course offerings, seats, fee structures (NPR), scholarships, GPA cutoffs & intakes.',
  },
  {
    id: 'colleges',
    label: 'College Profile Data',
    description: 'Your college directory record, province/district location, hostel info, and contact details.',
  },
  {
    id: 'universities',
    label: 'Affiliated University Data',
    description: 'Official directory details of your affiliated university.',
  },
  {
    id: 'applications',
    label: 'Received Applications',
    description: 'Applicant records, GPA, admission statuses, awarded scholarships & rejection remarks.',
  },
  {
    id: 'all',
    label: 'All College Data Bundle',
    description: 'Combined workbook/report of your college profile, university, courses & applications.',
  },
];

export default function CollegeDashboardPage() {
  const { session, logout, updateApplicationStatusLocal } = useApp();
  const [tab, setTab] = useState<CollegeTab>('offerings');
  const [showExportPanel, setShowExportPanel] = useState(false);

  const [college, setCollege] = useState<any>(null);
  const [eligiblePrograms, setEligiblePrograms] = useState<any[]>([]);
  const [inboxApps, setInboxApps] = useState<SubmittedApplicationItem[]>([]);
  const [inboxState, setInboxState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [notesByApp, setNotesByApp] = useState<Record<string, string>>({});
  const [rejectingAppId, setRejectingAppId] = useState<string | null>(null);
  const [rejectionRemarksByApp, setRejectionRemarksByApp] = useState<Record<string, string>>({});
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Offerings & Applications search/pagination
  const [offeringQ, setOfferingQ] = useState('');
  const [offeringPage, setOfferingPage] = useState(1);
  const [offeringLimit, setOfferingLimit] = useState(8);
  const [appQ, setAppQ] = useState('');
  const [appPage, setAppPage] = useState(1);
  const [appLimit, setAppLimit] = useState(10);

  // Add Offering form state
  const [selectedProgramId, setSelectedProgramId] = useState('');
  const [seats, setSeats] = useState('48');
  const [intakeMonths, setIntakeMonths] = useState('September, October');
  const [admissionFee, setAdmissionFee] = useState('50000');
  const [tuitionPerTerm, setTuitionPerTerm] = useState('70000');
  const [feeSource, setFeeSource] = useState('');
  const [totalFee, setTotalFee] = useState('610000');
  const [eligibility, setEligibility] = useState('Minimum +2 pass with C grade (2.4 GPA) + University Entrance.');
  const [minGpa, setMinGpa] = useState('2.4');
  const [entranceExam, setEntranceExam] = useState('University Entrance Exam');
  const [careerProspects, setCareerProspects] = useState('Software Engineer, Systems Analyst, Project Lead.');
  const [newOfferingTiers, setNewOfferingTiers] = useState<ScholarshipTierDraft[]>([]);
  const [editingOfferingId, setEditingOfferingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState({
    seats: '48',
    status: 'ACTIVE' as 'ACTIVE' | 'INACTIVE',
    intakeMonths: '',
    minGpa: '',
    entranceExam: '',
    eligibility: '',
    admissionRequirements: '',
    careerProspects: '',
    durationNotes: '',
    admissionFee: '0',
    tuitionPerTerm: '0',
    otherFees: '0',
    totalEstimatedFee: '0',
    feeSource: '',
    feeNotes: '',
  });
  const [editingSchTiers, setEditingSchTiers] = useState<ScholarshipTierDraft[]>([]);
  const [savingOffering, setSavingOffering] = useState(false);

  // College Profile & Hostel edit state
  const [desc, setDesc] = useState('');
  const [address, setAddress] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [website, setWebsite] = useState('');
  const [facilitiesText, setFacilitiesText] = useState('');
  const [hostelAvail, setHostelAvail] = useState(false);
  const [boysAvail, setBoysAvail] = useState(false);
  const [girlsAvail, setGirlsAvail] = useState(false);
  const [hostelCap, setHostelCap] = useState('100');
  const [hostelFee, setHostelFee] = useState('12000');
  const [hostelFacText, setHostelFacText] = useState('');

  // Gallery Image state
  const [imgUrl, setImgUrl] = useState('');
  const [imgCaption, setImgCaption] = useState('');

  // Student Q&A
  const [questions, setQuestions] = useState<any[]>([]);
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});
  const [analyticsData, setAnalyticsData] = useState<any>(null);

  const token = session?.accessToken;
  const isLiveAuthorized = Boolean(
    token && token !== 'demo-jwt-token' && (session?.user.role === 'COLLEGE' || session?.user.role === 'ADMIN'),
  );

  const loadDashboard = useCallback(async (): Promise<boolean> => {
    if (!isLiveAuthorized || !token) return false;
    setLoading(true);
    try {
      let profileUrl = `${API_BASE_URL}/colleges/me/profile`;
      if (session?.user.role === 'ADMIN' && !session.user.collegeId) {
        const listRes = await fetch(`${API_BASE_URL}/colleges?limit=1`, { cache: 'no-store' });
        const listJson = listRes.ok ? await listRes.json() : null;
        const firstId = listJson?.data?.[0]?.id;
        if (firstId) profileUrl = `${API_BASE_URL}/colleges/${firstId}`;
      }

      const profRes = await fetch(profileUrl, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      if (!profRes.ok) throw new Error('Could not load the college profile.');
      const colData = await profRes.json();
      setCollege(colData);
      if (colData?.isSoftDeleted || colData?.deletedAt) {
        return true;
      }

      setDesc(colData.description || '');
      setAddress(colData.address || '');
      setContactEmail(colData.contactEmail || '');
      setContactPhone(colData.contactPhone || '');
      setWebsite(colData.website || '');
      setFacilitiesText(Array.isArray(colData.facilities) ? colData.facilities.join(', ') : '');
      setHostelAvail(Boolean(colData.hostel?.isAvailable));
      setBoysAvail(Boolean(colData.hostel?.boysAvailable));
      setGirlsAvail(Boolean(colData.hostel?.girlsAvailable));
      setHostelCap(colData.hostel?.capacity != null ? String(colData.hostel.capacity) : '100');
      setHostelFee(colData.hostel?.monthlyFee != null ? String(colData.hostel.monthlyFee) : '12000');
      setHostelFacText(
        Array.isArray(colData.hostel?.facilities) ? colData.hostel.facilities.join(', ') : '',
      );

      const [eligRes, applicationRows, qaRes, anaRes] = await Promise.all([
        fetch(`${API_BASE_URL}/colleges/${colData.id}/eligible-programs`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        }),
        readPagedRows(`${API_BASE_URL}/applications/college/${colData.id}?limit=50`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        }).catch(() => null),
        fetch(`${API_BASE_URL}/community/colleges/${colData.id}/questions`, {
          cache: 'no-store',
        }),
        fetch(`${API_BASE_URL}/analytics/college/${colData.id}`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        }),
      ]);

      if (anaRes.ok) setAnalyticsData(await anaRes.json());

      if (qaRes.ok) {
        const qJson = await qaRes.json();
        if (Array.isArray(qJson)) setQuestions(qJson);
      }

      if (eligRes.ok) {
        const eligData = await eligRes.json();
        const progs = Array.isArray(eligData) ? eligData : eligData?.programs || [];
        setEligiblePrograms(progs);
        setSelectedProgramId((prev) =>
          progs.some((p: any) => p.id === prev) ? prev : progs[0]?.id || '',
        );
      }

      if (applicationRows) {
        const mapped = applicationRows.map(mapApiApplication);
        setInboxApps(mapped);
        setInboxState('ready');
        setNotesByApp((prev) => {
          const next = { ...prev };
          mapped.forEach((a: SubmittedApplicationItem) => {
            if (next[a.id] === undefined) next[a.id] = a.collegeInternalNotes || '';
          });
          return next;
        });
      } else {
        setInboxState('error');
      }
      return false;
    } catch {
      setInboxState('error');
      return Boolean(session?.user.institutionDeleted);
    } finally {
      setLoading(false);
    }
  }, [isLiveAuthorized, token, session]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    setOfferingPage(1);
  }, [offeringQ, offeringLimit]);

  useEffect(() => {
    setAppPage(1);
  }, [appQ, statusFilter, appLimit]);

  const offerings: any[] = useMemo(
    () => (Array.isArray(college?.offerings) ? college.offerings : []),
    [college],
  );

  const filteredOfferings = useMemo(() => {
    const q = offeringQ.trim().toLowerCase();
    if (!q) return offerings;
    return offerings.filter((off) => {
      const name = String(off.program?.name || off.programName || '').toLowerCase();
      const code = String(off.program?.code || '').toLowerCase();
      return name.includes(q) || code.includes(q);
    });
  }, [offerings, offeringQ]);

  const offeringTotalPages = Math.max(1, Math.ceil(filteredOfferings.length / offeringLimit));
  const pagedOfferings = useMemo(
    () =>
      filteredOfferings.slice(
        (offeringPage - 1) * offeringLimit,
        offeringPage * offeringLimit,
      ),
    [filteredOfferings, offeringPage, offeringLimit],
  );

  const visibleApps = useMemo(() => {
    const byStatus =
      statusFilter === 'ALL' ? inboxApps : inboxApps.filter((a) => a.status === statusFilter);
    const q = appQ.trim().toLowerCase();
    if (!q) return byStatus;
    return byStatus.filter((a) => {
      const hay = `#${a.id} ${a.fullName} ${a.email} ${a.preferredIntake} ${a.offering?.program?.name || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [inboxApps, statusFilter, appQ]);

  const appTotalPages = Math.max(1, Math.ceil(visibleApps.length / appLimit));
  const pagedApps = useMemo(
    () => visibleApps.slice((appPage - 1) * appLimit, appPage * appLimit),
    [visibleApps, appPage, appLimit],
  );

  if (!session || (session.user.role !== 'COLLEGE' && session.user.role !== 'ADMIN')) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <div className="rounded-2xl border border-blue-100 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <Lock className="mx-auto h-10 w-10 text-blue-600" />
          <h1 className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">
            College Portal Sign-In Required
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Sign in with a College account to manage program offerings, review incoming student applications, and update hostel &amp; campus details.
          </p>
          <Link
            href="/login/college"
            className="mt-6 inline-block rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
          >
            Go to College Login
          </Link>
        </div>
      </div>
    );
  }

  const isSoftDeleted =
    session.user.role === 'COLLEGE' &&
    Boolean(session.user.institutionDeleted || college?.isSoftDeleted || college?.deletedAt);

  if (isSoftDeleted && token) {
    return (
      <SoftDeletedInstitutionGate
        institutionType="COLLEGE"
        institutionName={college?.name || session.user.deletedInstitutionName}
        deletedAt={college?.deletedAt || session.user.deletedAt}
        initialRequested={Boolean(college?.restoreRequested ?? session.user.restoreRequested)}
        initialRequestedAt={college?.restoreRequestedAt || session.user.restoreRequestedAt || null}
        initialReason={college?.restoreRequestReason || null}
        token={token}
        onRecheck={loadDashboard}
        onLogout={logout}
      />
    );
  }

  const collegeId = college?.id || session.user.collegeId || '';

  const handleAddOffering = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!token || !collegeId || !selectedProgramId) {
      setFeedback({ type: 'err', text: 'Select an eligible program from your affiliated university.' });
      return;
    }

    try {
      const res = await fetch(`${API_BASE_URL}/colleges/${collegeId}/programs`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          programId: selectedProgramId,
          seats: Number(seats),
          intakeMonths: intakeMonths
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          eligibility,
          minGpa: minGpa ? Number(minGpa) : undefined,
          entranceExam,
          careerProspects,
          feeStructure: {
            admissionFee: Number(admissionFee),
            tuitionPerTerm: Number(tuitionPerTerm),
            totalEstimatedFee: Number(totalFee),
            verifiedSourceUrl: feeSource || null,
            otherFees: 0,
            currency: 'NPR',
          },
          ...(toScholarshipPayload(newOfferingTiers).length > 0
            ? { scholarships: toScholarshipPayload(newOfferingTiers) }
            : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const detail = Array.isArray(data?.errors)
          ? data.errors.map((x: any) => x.message).join('; ')
          : '';
        setFeedback({
          type: 'err',
          text: detail || data?.message || `Failed to save offering (${res.status}).`,
        });
        return;
      }

      setFeedback({
        type: 'ok',
        text: `Program offering saved to PostgreSQL for "${data?.program?.name || 'Program'}".`,
      });
      setNewOfferingTiers([]);
      await loadDashboard();
    } catch {
      setFeedback({ type: 'err', text: 'Network error saving program offering.' });
    }
  };

  const startEditingOffering = (off: any) => {
    const tiers = Array.isArray(off.scholarships) ? off.scholarships : [];
    const fee = off.feeStructure || {};
    setEditingOfferingId(off.id);
    setEditDraft({
      seats: String(off.seats ?? 48),
      status: off.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
      intakeMonths: Array.isArray(off.intakeMonths) ? off.intakeMonths.join(', ') : '',
      minGpa: off.minGpa != null ? String(off.minGpa) : '',
      entranceExam: off.entranceExam || '',
      eligibility: off.eligibility || '',
      admissionRequirements: off.admissionRequirements || '',
      careerProspects: off.careerProspects || '',
      durationNotes: off.durationNotes || '',
      admissionFee: String(fee.admissionFee ?? 0),
      tuitionPerTerm: String(fee.tuitionPerTerm ?? 0),
      otherFees: String(fee.otherFees ?? 0),
      totalEstimatedFee: String(fee.totalEstimatedFee ?? off.totalEstimatedFee ?? 0),
      feeSource: fee.verifiedSourceUrl || '',
      feeNotes: fee.notes || '',
    });
    setEditingSchTiers(mapApiScholarshipsToDrafts(tiers));
  };

  const handleSaveOfferingEdit = async (offeringId: string) => {
    if (!token || !collegeId) return;
    setSavingOffering(true);
    setFeedback(null);
    try {
      const schPayload = toScholarshipPayload(editingSchTiers);
      const res = await fetch(`${API_BASE_URL}/colleges/${collegeId}/programs/${offeringId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          seats: Number(editDraft.seats) || 1,
          status: editDraft.status,
          intakeMonths: editDraft.intakeMonths
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          minGpa: editDraft.minGpa.trim() ? Number(editDraft.minGpa) : null,
          entranceExam: editDraft.entranceExam.trim() || null,
          eligibility: editDraft.eligibility.trim(),
          admissionRequirements: editDraft.admissionRequirements.trim(),
          careerProspects: editDraft.careerProspects.trim(),
          durationNotes: editDraft.durationNotes.trim(),
          feeStructure: {
            admissionFee: Number(editDraft.admissionFee) || 0,
            tuitionPerTerm: Number(editDraft.tuitionPerTerm) || 0,
            otherFees: Number(editDraft.otherFees) || 0,
            totalEstimatedFee: Number(editDraft.totalEstimatedFee) || 0,
            verifiedSourceUrl: editDraft.feeSource.trim() || null,
            notes: editDraft.feeNotes.trim() || null,
            currency: 'NPR',
          },
          scholarships: schPayload,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const detail = Array.isArray(data?.errors)
          ? data.errors.map((x: any) => x.message).join('; ')
          : '';
        setFeedback({
          type: 'err',
          text: detail || data?.message || `Failed to update program offering (${res.status}).`,
        });
        return;
      }
      setEditingOfferingId(null);
      setFeedback({
        type: 'ok',
        text: `Updated details, fees, and ${schPayload.length} scholarship rule${schPayload.length === 1 ? '' : 's'} for "${data?.program?.name || 'program'}".`,
      });
      await loadDashboard();
    } catch {
      setFeedback({ type: 'err', text: 'Network error updating program offering details.' });
    } finally {
      setSavingOffering(false);
    }
  };

  const handleStatusChange = async (
    application: SubmittedApplicationItem,
    status: 'UNDER_REVIEW' | 'ACCEPTED' | 'REJECTED',
    award?: AdmissionAward,
    rejectionRemarks?: string,
  ) => {
    if (status === 'ACCEPTED' && !window.confirm(
      `Approve ${application.fullName} for ${application.offering.program.name} (${application.preferredIntake}) and notify them in EduPool?` +
        (award ? ` Program fee payable: ${award.currency} ${award.payable.toLocaleString('en-NP')}.` : ''),
    )) return;
    if (status === 'REJECTED' && !window.confirm(
      `Reject ${application.fullName} for ${application.offering.program.name} (${application.preferredIntake})?`,
    )) return;
    const appId = application.id;
    setUpdatingId(appId);
    setFeedback(null);
    try {
      const trimmedRemarks = rejectionRemarks?.trim() || undefined;
      const res = await updateApplicationStatusLocal(
        appId,
        status,
        notesByApp[appId],
        award,
        trimmedRemarks,
      );
      if (!res.ok) {
        setFeedback({ type: 'err', text: res.error || 'Failed to update application status.' });
        return;
      }
      setRejectingAppId((prev) => (prev === appId ? null : prev));
      setInboxApps((rows) =>
        rows.map((row) =>
          row.id === appId
            ? {
                ...row,
                status,
                ...(award && { award }),
                ...(status === 'REJECTED' ? { rejectionRemarks: trimmedRemarks || null } : {}),
              }
            : row,
        ),
      );
      setFeedback({
        type: 'ok',
        text:
          status === 'ACCEPTED'
            ? 'Application approved. The student can see the decision and course details in EduPool.'
            : status === 'REJECTED'
              ? 'Application rejected. The student has been notified of the decision.'
              : 'Application marked under review.',
      });
      await loadDashboard();
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!token || !collegeId) return;
    try {
      const res = await fetch(`${API_BASE_URL}/colleges/${collegeId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          description: desc,
          address,
          contactEmail: contactEmail || undefined,
          contactPhone,
          website,
          facilities: facilitiesText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          hostel: {
            isAvailable: hostelAvail,
            boysAvailable: boysAvail,
            girlsAvailable: girlsAvail,
            capacity: hostelCap ? Number(hostelCap) : null,
            monthlyFee: hostelFee ? Number(hostelFee) : null,
            facilities: hostelFacText
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: 'err', text: data?.message || `Profile update failed (${res.status}).` });
        return;
      }
      setCollege(data);
      setFeedback({ type: 'ok', text: 'College profile & hostel details updated in PostgreSQL.' });
    } catch {
      setFeedback({ type: 'err', text: 'Network error updating college profile.' });
    }
  };

  const handleAddImage = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!token || !collegeId || !imgUrl.trim()) return;
    try {
      const res = await fetch(`${API_BASE_URL}/colleges/${collegeId}/images`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ url: imgUrl.trim(), caption: imgCaption.trim() || undefined }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: 'err', text: data?.message || 'Failed to add gallery image.' });
        return;
      }
      setImgUrl('');
      setImgCaption('');
      setFeedback({ type: 'ok', text: 'Gallery image saved to PostgreSQL.' });
      await loadDashboard();
    } catch {
      setFeedback({ type: 'err', text: 'Network error adding gallery image.' });
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-blue-700 p-8 text-white">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-blue-200">
            College Administration Dashboard
          </span>
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">
            {college?.name || 'College Management Portal'}
          </h1>
          <p className="mt-1 text-xs text-blue-100">
            Affiliated University (Immutable):{' '}
            <strong>{college?.universityName || 'Verified University'}</strong> • Approval:{' '}
            <strong>{college?.approvalStatus || 'APPROVED'}</strong> • Affiliation:{' '}
            <strong>{college?.affiliationStatus || 'APPROVED'}</strong>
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
            onClick={() => void loadDashboard()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-4 py-2 text-xs font-bold text-white hover:bg-white/25"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Data
          </button>
        </div>
      </div>

      {showExportPanel && token && (
        <DataExportPanel
          token={token}
          roleLabel="College"
          datasets={COLLEGE_EXPORT_DATASETS}
          onFeedback={setFeedback}
        />
      )}

      <ChangePasswordCard token={token ?? undefined} />

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {(
          [
            ['offerings', `Program Offerings (${offerings.length})`],
            ['applications', inboxState === 'ready' ? `Applications Inbox (${inboxApps.length})` : 'Applications Inbox'],
            ['engagement', `Q&A (${questions.length})`],
            ['analytics', 'Admissions Analytics'],
            ['profile', 'College Profile, Hostel & Gallery'],
          ] as [CollegeTab, string][]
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

      {tab === 'offerings' && (
        <div className="space-y-8">
          <section className="rounded-xl border border-blue-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-blue-600" />
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Add Program Offering ({college?.universityName || 'Affiliated University'} Only)
                </h2>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                <ShieldAlert className="h-3.5 w-3.5" /> Scoped to {college?.universityName || 'Own University'}
              </span>
            </div>

            <form onSubmit={handleAddOffering} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label htmlFor="col-prog-select" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Eligible University Program
                </label>
                <select
                  id="col-prog-select"
                  value={selectedProgramId}
                  onChange={(e) => setSelectedProgramId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  {eligiblePrograms.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.code} • {p.structureType})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="col-seats" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Seats
                </label>
                <input
                  id="col-seats"
                  type="number"
                  min={1}
                  required
                  value={seats}
                  onChange={(e) => setSeats(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label htmlFor="col-adm-fee" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Admission Fee (NPR)
                </label>
                <input
                  id="col-adm-fee"
                  type="number"
                  min={0}
                  value={admissionFee}
                  onChange={(e) => setAdmissionFee(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label htmlFor="col-term-fee" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Tuition Per Term (NPR)
                </label>
                <input
                  id="col-term-fee"
                  type="number"
                  min={0}
                  value={tuitionPerTerm}
                  onChange={(e) => setTuitionPerTerm(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label htmlFor="col-fee" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Total Estimated Fee (NPR)
                </label>
                <input
                  id="col-fee"
                  type="number"
                  min={0}
                  required
                  value={totalFee}
                  onChange={(e) => setTotalFee(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
                <label className="mt-2 block text-xs">Official fee schedule URL (optional)
                  <input className="filter-input" type="url" pattern="https://.*" value={feeSource} onChange={e => setFeeSource(e.target.value)} />
                </label>
              </div>
              <div>
                <label htmlFor="col-intakes" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Intake Months (comma separated)
                </label>
                <input
                  id="col-intakes"
                  type="text"
                  value={intakeMonths}
                  onChange={(e) => setIntakeMonths(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label htmlFor="col-gpa" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Min GPA (0–4.0)
                </label>
                <input
                  id="col-gpa"
                  type="number"
                  step="0.1"
                  min={0}
                  max={4}
                  value={minGpa}
                  onChange={(e) => setMinGpa(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label htmlFor="col-entrance" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Entrance Exam
                </label>
                <input
                  id="col-entrance"
                  type="text"
                  value={entranceExam}
                  onChange={(e) => setEntranceExam(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="col-elig" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Eligibility Criteria
                </label>
                <input
                  id="col-elig"
                  type="text"
                  value={eligibility}
                  onChange={(e) => setEligibility(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="col-career" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Career Prospects
                </label>
                <input
                  id="col-career"
                  type="text"
                  value={careerProspects}
                  onChange={(e) => setCareerProspects(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div className="sm:col-span-3">
                <CollegeScholarshipEditor
                  tiers={newOfferingTiers}
                  onChange={setNewOfferingTiers}
                  courseSeats={Number(seats || 0)}
                />
              </div>

              <div className="sm:col-span-3 flex items-center justify-between pt-2">
                <span className="text-xs text-slate-500">
                  Server &amp; PostgreSQL trigger enforce strict single-university affiliation.
                </span>
                <button
                  type="submit"
                  className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
                >
                  Save Program Offering
                </button>
              </div>
            </form>
          </section>

          <section className="rounded-xl border border-blue-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Active Offerings at {college?.name} ({filteredOfferings.length})
              </h2>
              <div className="relative min-w-[220px]">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={offeringQ}
                  onChange={(e) => setOfferingQ(e.target.value)}
                  placeholder="Search offerings by course..."
                  aria-label="Search active offerings"
                  className="w-full rounded-xl border border-slate-300 py-1.5 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            {pagedOfferings.length === 0 ? (
              <p className="mt-6 text-center text-xs text-slate-500">
                No program offerings match your search.
              </p>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                {pagedOfferings.map((off) => {
                  const tiers = Array.isArray(off.scholarships) ? off.scholarships : [];
                  const totalSchSeats = tiers.reduce(
                    (sum: number, s: any) => sum + (Number(s.seatsCount) > 0 ? Number(s.seatsCount) : 0),
                    0,
                  );
                  const isEditing = editingOfferingId === off.id;
                  return (
                    <div
                      key={off.id}
                      className={`rounded-xl border border-slate-200 p-4 dark:border-slate-800 ${
                        isEditing ? 'md:col-span-2 bg-slate-50/50 dark:bg-slate-900/50' : ''
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-bold text-slate-900 dark:text-white">
                            {off.program?.name || off.programName}
                          </div>
                          <div className="text-xs text-slate-500">
                            Seats: {off.seats} • Fee:{' '}
                            {formatNpr(
                              off.feeStructure?.totalEstimatedFee ?? off.totalEstimatedFee ?? 0,
                            )}{' '}
                            • {off.status}
                            {off.minGpa != null ? ` • Min GPA ${off.minGpa}` : ''}
                            {totalSchSeats > 0 ? ` • ${totalSchSeats} scholarship seats` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              if (isEditing) {
                                setEditingOfferingId(null);
                              } else {
                                startEditingOffering(off);
                              }
                            }}
                            className="rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-800 dark:text-blue-300"
                          >
                            {isEditing ? 'Close Editor' : `Edit Details & Scholarships (${tiers.length})`}
                          </button>
                          <Link
                            href={`/offerings/${off.id}`}
                            className="rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100"
                          >
                            View Page
                          </Link>
                        </div>
                      </div>

                      {isEditing && (
                        <div className="mt-4 space-y-4 border-t border-slate-200 pt-4 dark:border-slate-800">
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <label className="block text-xs">
                              <span className="font-semibold text-slate-700 dark:text-slate-200">Seats</span>
                              <input
                                type="number"
                                min={1}
                                value={editDraft.seats}
                                onChange={(e) => setEditDraft((d) => ({ ...d, seats: e.target.value }))}
                                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                              />
                            </label>
                            <label className="block text-xs">
                              <span className="font-semibold text-slate-700 dark:text-slate-200">Status</span>
                              <select
                                value={editDraft.status}
                                onChange={(e) =>
                                  setEditDraft((d) => ({
                                    ...d,
                                    status: e.target.value as 'ACTIVE' | 'INACTIVE',
                                  }))
                                }
                                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                              >
                                <option value="ACTIVE">ACTIVE</option>
                                <option value="INACTIVE">INACTIVE</option>
                              </select>
                            </label>
                            <label className="block text-xs">
                              <span className="font-semibold text-slate-700 dark:text-slate-200">Intake Months</span>
                              <input
                                type="text"
                                value={editDraft.intakeMonths}
                                onChange={(e) => setEditDraft((d) => ({ ...d, intakeMonths: e.target.value }))}
                                placeholder="September, February"
                                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                              />
                            </label>
                            <label className="block text-xs">
                              <span className="font-semibold text-slate-700 dark:text-slate-200">Admission Fee (NPR)</span>
                              <input
                                type="number"
                                min={0}
                                value={editDraft.admissionFee}
                                onChange={(e) => setEditDraft((d) => ({ ...d, admissionFee: e.target.value }))}
                                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                              />
                            </label>
                            <label className="block text-xs">
                              <span className="font-semibold text-slate-700 dark:text-slate-200">Tuition Per Term (NPR)</span>
                              <input
                                type="number"
                                min={0}
                                value={editDraft.tuitionPerTerm}
                                onChange={(e) => setEditDraft((d) => ({ ...d, tuitionPerTerm: e.target.value }))}
                                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                              />
                            </label>
                            <label className="block text-xs">
                              <span className="font-semibold text-slate-700 dark:text-slate-200">Total Estimated Fee (NPR)</span>
                              <input
                                type="number"
                                min={0}
                                value={editDraft.totalEstimatedFee}
                                onChange={(e) =>
                                  setEditDraft((d) => ({ ...d, totalEstimatedFee: e.target.value }))
                                }
                                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                              />
                            </label>
                            <label className="block text-xs">
                              <span className="font-semibold text-slate-700 dark:text-slate-200">Other Fees (NPR)</span>
                              <input
                                type="number"
                                min={0}
                                value={editDraft.otherFees}
                                onChange={(e) => setEditDraft((d) => ({ ...d, otherFees: e.target.value }))}
                                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                              />
                            </label>
                            <label className="block text-xs">
                              <span className="font-semibold text-slate-700 dark:text-slate-200">Min GPA (0–4.0)</span>
                              <input
                                type="number"
                                step="0.1"
                                min={0}
                                max={4}
                                value={editDraft.minGpa}
                                onChange={(e) => setEditDraft((d) => ({ ...d, minGpa: e.target.value }))}
                                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                              />
                            </label>
                            <label className="block text-xs">
                              <span className="font-semibold text-slate-700 dark:text-slate-200">Entrance Exam</span>
                              <input
                                type="text"
                                value={editDraft.entranceExam}
                                onChange={(e) => setEditDraft((d) => ({ ...d, entranceExam: e.target.value }))}
                                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                              />
                            </label>
                            <label className="block text-xs sm:col-span-2">
                              <span className="font-semibold text-slate-700 dark:text-slate-200">Eligibility Criteria</span>
                              <textarea
                                rows={2}
                                value={editDraft.eligibility}
                                onChange={(e) => setEditDraft((d) => ({ ...d, eligibility: e.target.value }))}
                                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                              />
                            </label>
                            <label className="block text-xs">
                              <span className="font-semibold text-slate-700 dark:text-slate-200">Duration / Shift Notes</span>
                              <input
                                type="text"
                                value={editDraft.durationNotes}
                                onChange={(e) => setEditDraft((d) => ({ ...d, durationNotes: e.target.value }))}
                                placeholder="Morning / Day Shift"
                                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                              />
                            </label>
                            <label className="block text-xs sm:col-span-2">
                              <span className="font-semibold text-slate-700 dark:text-slate-200">Admission Requirements</span>
                              <input
                                type="text"
                                value={editDraft.admissionRequirements}
                                onChange={(e) =>
                                  setEditDraft((d) => ({ ...d, admissionRequirements: e.target.value }))
                                }
                                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                              />
                            </label>
                            <label className="block text-xs">
                              <span className="font-semibold text-slate-700 dark:text-slate-200">Fee Source URL (optional)</span>
                              <input
                                type="url"
                                value={editDraft.feeSource}
                                onChange={(e) => setEditDraft((d) => ({ ...d, feeSource: e.target.value }))}
                                placeholder="https://..."
                                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                              />
                            </label>
                            <label className="block text-xs sm:col-span-2">
                              <span className="font-semibold text-slate-700 dark:text-slate-200">Career Prospects</span>
                              <input
                                type="text"
                                value={editDraft.careerProspects}
                                onChange={(e) =>
                                  setEditDraft((d) => ({ ...d, careerProspects: e.target.value }))
                                }
                                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                              />
                            </label>
                            <label className="block text-xs">
                              <span className="font-semibold text-slate-700 dark:text-slate-200">Fee Notes (optional)</span>
                              <input
                                type="text"
                                value={editDraft.feeNotes}
                                onChange={(e) => setEditDraft((d) => ({ ...d, feeNotes: e.target.value }))}
                                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                              />
                            </label>
                          </div>

                          <CollegeScholarshipEditor
                            tiers={editingSchTiers}
                            onChange={setEditingSchTiers}
                            courseSeats={Number(editDraft.seats || 0)}
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingOfferingId(null)}
                              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={savingOffering}
                              onClick={() => void handleSaveOfferingEdit(off.id)}
                              className="rounded-xl bg-blue-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-60"
                            >
                              {savingOffering ? 'Saving...' : 'Save Program Changes'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <PaginationBar
              page={offeringPage}
              totalPages={offeringTotalPages}
              total={filteredOfferings.length}
              limit={offeringLimit}
              pageSizeOptions={[8, 16, 32]}
              onPageChange={setOfferingPage}
              onLimitChange={(l) => {
                setOfferingLimit(l);
                setOfferingPage(1);
              }}
            />
          </section>
        </div>
      )}

      {tab === 'analytics' && (
        <section className="space-y-4" aria-labelledby="admission-analytics-heading">
          <h2 id="admission-analytics-heading" className="text-lg font-bold text-slate-900 dark:text-white">
            Admissions Analytics
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[
              { label: 'Shortlists', val: analyticsData?.shortlists ?? '?' },
              { label: 'Applications', val: analyticsData?.applicationsTotal ?? '?' },
              {
                label: 'Conversion Rate',
                val: analyticsData ? `${analyticsData.conversionRatePct}%` : '?',
              },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="text-xs font-semibold text-slate-500">{kpi.label}</div>
                <div className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {kpi.val}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {(tab === 'applications' || tab === 'analytics') && (
        <section className="rounded-xl border border-blue-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {tab === 'analytics' ? 'Application details' : 'Received Student Applications'}{inboxState === 'ready' && ` (${visibleApps.length})`}
              </h2>
              <p className="text-xs text-slate-500">
                Download applicant documents via signed URLs, add internal review notes, and update admission status.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[200px]">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={appQ}
                  onChange={(e) => setAppQ(e.target.value)}
                  placeholder="Search name, program, intake or reference"
                  aria-label="Search applications"
                  className="w-full rounded-xl border border-slate-300 py-1.5 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <select
                aria-label="Filter applications by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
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

          {inboxState !== 'ready' ? (
            <p role="status" className="mt-6 text-sm text-slate-500">
              {inboxState === 'loading' ? 'Loading applications…' : 'Could not load applications. Use Refresh Data to try again.'}
            </p>
          ) : inboxApps.length === 0 ? (
            <p className="mt-6 text-sm text-slate-500">No applications have been submitted to this college yet.</p>
          ) : visibleApps.length === 0 ? (
            <p className="mt-6 text-sm text-slate-500">No applications match the selected filter.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800">
                  <tr>
                    <th className="p-3">Applicant</th>
                    <th className="p-3">Program &amp; Intake</th>
                    <th className="p-3">GPA / School</th>
                    <th className="p-3">Documents</th>
                    <th className="p-3">Internal Notes &amp; Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {pagedApps.map((app) => (
                    <tr key={app.id}>
                      <td className="p-3 align-top">
                        <div className="font-bold text-slate-900 dark:text-white">{app.fullName}</div>
                        <div className="text-xs text-slate-500">
                          {app.email} • {app.phone}
                        </div>
                      </td>
                      <td className="p-3 align-top">
                        <div className="font-semibold">{app.offering.program.name}</div>
                        <div className="text-xs text-slate-500">{app.preferredIntake}</div>
                        <div className="text-xs text-slate-500">Reference #{app.id.slice(0, 8)}</div>
                      </td>
                      <td className="p-3 align-top text-xs">
                        <strong>GPA: {app.gpaOrPercentage}</strong>
                        <div>
                          {app.previousInstitution} ({app.passingYear})
                        </div>
                      </td>
                      <td className="p-3 align-top text-xs">
                        {app.documents && app.documents.length > 0 ? (
                          <div className="flex flex-col gap-1">
                            {app.documents.map((doc) => (
                              <a
                                key={doc.id}
                                href={doc.signedDownloadUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-1 text-blue-700 hover:bg-blue-100"
                              >
                                <FileDown className="h-3 w-3" /> {doc.originalName}
                              </a>
                            ))}
                          </div>
                        ) : (
                          <span className="text-slate-400">None uploaded</span>
                        )}
                      </td>
                      <td className="p-3 align-top space-y-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                              app.status === 'ACCEPTED'
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : app.status === 'REJECTED' || app.status === 'WITHDRAWN'
                                  ? 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                                  : 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                            }`}
                          >
                            {app.status}
                          </span>
                        </div>
                        {app.status === 'REJECTED' && app.rejectionRemarks && (
                          <div className="rounded-lg border border-red-200 bg-red-50/70 px-2.5 py-1.5 text-xs text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200">
                            <strong>Rejection remarks:</strong> {app.rejectionRemarks}
                          </div>
                        )}
                        <input
                          type="text"
                          placeholder="Internal admission notes..."
                          readOnly={updatingId === app.id || !['SUBMITTED', 'UNDER_REVIEW'].includes(app.status)}
                          value={notesByApp[app.id] ?? ''}
                          onChange={(e) =>
                            setNotesByApp((prev) => ({ ...prev, [app.id]: e.target.value }))
                          }
                          className="w-full rounded-lg border border-slate-200 px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
                        />
                        <div className="flex flex-wrap gap-1.5">
                          {app.award && <AwardSummary award={app.award} />}
                          {['SUBMITTED', 'UNDER_REVIEW'].includes(app.status) && (session?.user.role === 'COLLEGE' ? (
                            <CollegeAwardApproval fees={app.offering.feeStructure} disabled={updatingId !== null}
                              onApprove={award => void handleStatusChange(app, 'ACCEPTED', award)} />
                          ) : (
                            <button
                              type="button"
                              disabled={updatingId !== null}
                              onClick={() => void handleStatusChange(app, 'ACCEPTED')}
                              className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                            >
                              Approve &amp; notify student
                            </button>
                          ))}
                          {app.status === 'SUBMITTED' && (
                            <button
                              type="button"
                              disabled={updatingId !== null}
                              onClick={() => void handleStatusChange(app, 'UNDER_REVIEW')}
                              className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50"
                            >
                              Mark under review
                            </button>
                          )}
                          {['SUBMITTED', 'UNDER_REVIEW'].includes(app.status) && rejectingAppId !== app.id && (
                            <button
                              type="button"
                              disabled={updatingId !== null}
                              onClick={() => setRejectingAppId(app.id)}
                              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                            >
                              Reject application
                            </button>
                          )}
                        </div>
                        {['SUBMITTED', 'UNDER_REVIEW'].includes(app.status) && rejectingAppId === app.id && (
                          <div className="space-y-2 rounded-xl border border-red-200 bg-red-50/60 p-3 dark:border-red-900/50 dark:bg-red-950/30">
                            <label
                              htmlFor={`reject-remarks-${app.id}`}
                              className="block text-[11px] font-semibold text-red-800 dark:text-red-300"
                            >
                              Rejection remarks (optional)
                            </label>
                            <textarea
                              id={`reject-remarks-${app.id}`}
                              rows={2}
                              value={rejectionRemarksByApp[app.id] ?? ''}
                              onChange={(e) =>
                                setRejectionRemarksByApp((prev) => ({
                                  ...prev,
                                  [app.id]: e.target.value,
                                }))
                              }
                              placeholder="Optional reason shown to the student (leave blank if not needed)..."
                              className="w-full rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 dark:border-red-900/60 dark:bg-slate-900 dark:text-slate-100"
                            />
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                disabled={updatingId !== null}
                                onClick={() =>
                                  void handleStatusChange(
                                    app,
                                    'REJECTED',
                                    undefined,
                                    rejectionRemarksByApp[app.id],
                                  )
                                }
                                className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
                              >
                                Confirm Reject
                              </button>
                              <button
                                type="button"
                                disabled={updatingId !== null}
                                onClick={() => setRejectingAppId(null)}
                                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <PaginationBar
            page={appPage}
            totalPages={appTotalPages}
            total={inboxState === 'ready' ? visibleApps.length : 0}
            limit={appLimit}
            pageSizeOptions={[10, 20, 50]}
            onPageChange={setAppPage}
            onLimitChange={(l) => {
              setAppLimit(l);
              setAppPage(1);
            }}
          />
        </section>
      )}

      {tab === 'engagement' && (
        <div className="space-y-8">

          <section className="rounded-xl border border-blue-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Student Q&amp;A Queue ({questions.length})
            </h2>
            {questions.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">No student questions posted yet.</p>
            ) : (
              <div className="mt-4 space-y-4">
                {questions.map((q) => (
                  <div key={q.id} className="rounded-xl border border-slate-200 p-4 text-xs dark:border-slate-800">
                    <div className="font-semibold text-slate-500">Asked by {q.authorName}</div>
                    <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">{q.question}</p>
                    {q.answer ? (
                      <p className="mt-2 rounded-lg bg-blue-50 p-3 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        Official Reply: {q.answer}
                      </p>
                    ) : (
                      <div className="mt-3 flex gap-2">
                        <input
                          value={answerDrafts[q.id] || ''}
                          onChange={(e) =>
                            setAnswerDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))
                          }
                          placeholder="Write an official answer..."
                          className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            if (!token || !(answerDrafts[q.id] || '').trim()) return;
                            const res = await fetch(`${API_BASE_URL}/community/questions/${q.id}/answer`, {
                              method: 'PATCH',
                              headers: {
                                'Content-Type': 'application/json',
                                Authorization: `Bearer ${token}`,
                              },
                              body: JSON.stringify({ answer: answerDrafts[q.id] }),
                            });
                            if (res.ok) {
                              setFeedback({ type: 'ok', text: 'Official Q&A answer published.' });
                              await loadDashboard();
                            }
                          }}
                          className="rounded-lg bg-blue-700 px-3.5 py-1.5 font-semibold text-white hover:bg-blue-600"
                        >
                          Publish Answer
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

        </div>
      )}

      {tab === 'profile' && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          <form
            onSubmit={handleSaveProfile}
            className="space-y-4 rounded-xl border border-blue-100 bg-white p-6 shadow-sm lg:col-span-2 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
              <HomeIcon className="h-5 w-5 text-blue-600" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Edit Profile &amp; Hostel Facilities
              </h2>
            </div>

            <div>
              <label htmlFor="prof-desc" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                College Description
              </label>
              <textarea
                id="prof-desc"
                rows={3}
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="prof-addr" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Address
                </label>
                <input
                  id="prof-addr"
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label htmlFor="prof-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Admissions Email
                </label>
                <input
                  id="prof-email"
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label htmlFor="prof-phone" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Contact Phone
                </label>
                <input
                  id="prof-phone"
                  type="text"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label htmlFor="prof-web" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Website URL
                </label>
                <input
                  id="prof-web"
                  type="url"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            <div>
              <label htmlFor="prof-fac" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Campus Facilities (comma separated)
              </label>
              <input
                id="prof-fac"
                type="text"
                value={facilitiesText}
                onChange={(e) => setFacilitiesText(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div className="rounded-xl bg-slate-50 p-4 space-y-3 dark:bg-slate-800/60">
              <div className="flex flex-wrap gap-4 text-xs font-semibold">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={hostelAvail}
                    onChange={(e) => setHostelAvail(e.target.checked)}
                    className="h-4 w-4 accent-blue-600"
                  />
                  Hostel Available
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={boysAvail}
                    onChange={(e) => setBoysAvail(e.target.checked)}
                    className="h-4 w-4 accent-blue-600"
                  />
                  Boys Hostel
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={girlsAvail}
                    onChange={(e) => setGirlsAvail(e.target.checked)}
                    className="h-4 w-4 accent-blue-600"
                  />
                  Girls Hostel
                </label>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="hostel-cap" className="block text-xs font-semibold">
                    Capacity
                  </label>
                  <input
                    id="hostel-cap"
                    type="number"
                    value={hostelCap}
                    onChange={(e) => setHostelCap(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label htmlFor="hostel-fee" className="block text-xs font-semibold">
                    Monthly Fee (NPR)
                  </label>
                  <input
                    id="hostel-fee"
                    type="number"
                    value={hostelFee}
                    onChange={(e) => setHostelFee(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label htmlFor="hostel-fac" className="block text-xs font-semibold">
                    Hostel Facilities
                  </label>
                  <input
                    id="hostel-fac"
                    type="text"
                    value={hostelFacText}
                    onChange={(e) => setHostelFacText(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
            >
              Save College Profile
            </button>
          </form>

          <form
            onSubmit={handleAddImage}
            className="space-y-4 rounded-xl border border-blue-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
              <ImagePlus className="h-5 w-5 text-blue-600" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Add Campus Gallery Photo
              </h2>
            </div>

            <div>
              <label htmlFor="img-url" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Image URL
              </label>
              <input
                id="img-url"
                type="url"
                required
                placeholder="https://images.unsplash.com/..."
                value={imgUrl}
                onChange={(e) => setImgUrl(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label htmlFor="img-cap" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Photo Caption
              </label>
              <input
                id="img-cap"
                type="text"
                placeholder="Main Academic Wing"
                value={imgCaption}
                onChange={(e) => setImgCaption(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-blue-600 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
            >
              Add to Gallery
            </button>

            {Array.isArray(college?.images) && college.images.length > 0 && (
              <div className="pt-2 text-xs text-slate-500">
                Current Gallery Photos: <strong>{college.images.length}</strong>
              </div>
            )}
          </form>
        </div>
      )}
    </div>
  );
}
