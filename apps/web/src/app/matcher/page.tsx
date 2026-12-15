'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Compass,
  Heart,
  Lightbulb,
  MapPin,
  Scale,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { API_BASE_URL, FALLBACK_OFFERINGS, formatNpr, normalizeOffering, OfferingItem } from '@/lib/api-data';
import { useApp } from '@/components/AppProvider';
import { AccreditationBadges } from '@/components/AccreditationBadges';

interface ScoreAxis {
  score: number;
  max: number;
}

interface ScoreBreakdown {
  eligibility: ScoreAxis;
  scholarship: ScoreAxis;
  budget: ScoreAxis;
  interest: ScoreAxis;
  location: ScoreAxis;
  preferences: ScoreAxis;
  diversityAdjustment: number;
}

interface EvaluationMeta {
  evaluationMs: number;
  totalEvaluated: number;
  eligibleCount: number;
  borderlineCount: number;
  stretchCount: number;
  uniqueCollegesInTop: number;
  avgMatchScore: number;
  medianNetFeeNpr: number;
}

interface MatchItem {
  matchScore: number;
  eligibilityStatus: 'ELIGIBLE' | 'BORDERLINE' | 'STRETCH';
  estimatedScholarshipPct: number;
  estimatedNetFeeNpr: number;
  scoreBreakdown?: ScoreBreakdown;
  matchReasons: string[];
  offering: OfferingItem;
}

const LEVELS = ['Bachelor', 'Master', 'Diploma', 'Any'];
const STREAMS = ['Science', 'Management', 'Humanities', 'Education', 'Law', 'Any'];
const INTERESTS = [
  'Any',
  'IT & Computing',
  'Engineering',
  'Business & Management',
  'Health & Medical',
  'Hospitality',
  'Law & Humanities',
];
const PROVINCES = [
  '',
  'Koshi Province',
  'Madhesh Province',
  'Bagmati Province',
  'Gandaki Province',
  'Lumbini Province',
  'Karnali Province',
  'Sudurpashchim Province',
];
const ACCREDITATIONS = ['', 'UGC Nepal', 'NEC', 'NMC', 'CTEVT'];
const BUDGET_PRESETS = [
  { label: 'No Limit', value: '' },
  { label: '≤ 5L', value: '500000' },
  { label: '≤ 8L', value: '800000' },
  { label: '≤ 12L', value: '1200000' },
  { label: '≤ 20L', value: '2000000' },
];

export default function SmartMatcherPage() {
  const { session, favorites, toggleFavorite, compareIds, toggleCompare } = useApp();

  const [level, setLevel] = useState('Bachelor');
  const [stream, setStream] = useState('Science');
  const [gpa, setGpa] = useState('3.4');
  const [maxBudget, setMaxBudget] = useState('1200000');
  const [interest, setInterest] = useState('IT & Computing');
  const [province, setProvince] = useState('');
  const [accreditation, setAccreditation] = useState('');
  const [needsHostel, setNeedsHostel] = useState(false);
  const [needsScholarship, setNeedsScholarship] = useState(true);

  const [matches, setMatches] = useState<MatchItem[]>([]);
  const [totalEvaluated, setTotalEvaluated] = useState(0);
  const [evaluationMeta, setEvaluationMeta] = useState<EvaluationMeta | null>(null);
  const [improvementTips, setImprovementTips] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [profileStatus, setProfileStatus] = useState<string | null>(null);

  const runMatcher = async (signal?: AbortSignal) => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/search/recommend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal,
        body: JSON.stringify({
          level: level === 'Any' ? undefined : level,
          stream: stream === 'Any' ? undefined : stream,
          gpa: Number(gpa || 3.0),
          maxBudgetNpr: maxBudget ? Number(maxBudget) : undefined,
          interest: interest === 'Any' ? undefined : interest,
          province: province || undefined,
          accreditation: accreditation || undefined,
          needsHostel: needsHostel || undefined,
          needsScholarship: needsScholarship || undefined,
          limit: 12,
        }),
      });
      if (!res.ok) throw new Error('Matcher unavailable');
      const data = await res.json();
      setTotalEvaluated(Number(data?.totalEvaluated ?? 0));
      setEvaluationMeta(data?.evaluationMeta ?? null);
      setImprovementTips(Array.isArray(data?.improvementTips) ? data.improvementTips : []);
      const rows = Array.isArray(data?.matches) ? data.matches : [];
      setMatches(
        rows.map((m: any) => ({
          matchScore: Number(m.matchScore ?? 0),
          eligibilityStatus: m.eligibilityStatus || 'ELIGIBLE',
          estimatedScholarshipPct: Number(m.estimatedScholarshipPct ?? 0),
          estimatedNetFeeNpr: Number(m.estimatedNetFeeNpr ?? 0),
          scoreBreakdown: m.scoreBreakdown,
          matchReasons: Array.isArray(m.matchReasons) ? m.matchReasons : [],
          offering: normalizeOffering(m.offering),
        })),
      );
    } catch {
      if (signal?.aborted) return;
      setEvaluationMeta(null);
      setImprovementTips([]);
      setMatches([]);
      setTotalEvaluated(0);
      setProfileStatus('Recommendations are temporarily unavailable. Please try again.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    void runMatcher(controller.signal);
    return () => controller.abort();
  }, []);

  const handleLoadProfile = async () => {
    if (!session?.accessToken || session.accessToken === 'demo-jwt-token') return;
    setProfileStatus(null);
    try {
      const r = await fetch(`${API_BASE_URL}/hub/student-profile`, {
        headers: { Authorization: `Bearer ${session.accessToken}` },
        cache: 'no-store',
      });
      if (!r.ok) {
        setProfileStatus('Save your Student One-Profile first in Dashboard.');
        return;
      }
      const p = await r.json();
      if (p?.plusTwoGpa != null) setGpa(String(p.plusTwoGpa));
      if (p?.plusTwoStream) setStream(String(p.plusTwoStream));
      setProfileStatus('Filled GPA and stream from your Student Profile.');
    } catch {
      setProfileStatus('Unable to load student profile.');
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-slate-200 pb-6 dark:border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-400">
              <Compass className="h-3.5 w-3.5" />
              Eligibility &amp; Budget Recommendation Engine
            </span>
            <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
              Smart Course &amp; College Matcher
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Enter your GPA, stream, career track, and fee budget to rank matching courses across Nepal with estimated merit scholarships.
            </p>
          </div>
          {session?.accessToken && session.accessToken !== 'demo-jwt-token' && (
            <button
              type="button"
              onClick={() => void handleLoadProfile()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100 dark:border-slate-700 dark:bg-slate-800 dark:text-blue-300"
            >
              <UserCheck className="h-3.5 w-3.5" />
              Fill from My Student Profile
            </button>
          )}
        </div>
        {profileStatus && (
          <p className="mt-2 text-xs font-medium text-blue-700 dark:text-blue-400">
            {profileStatus}
          </p>
        )}
      </div>

      {/* Matcher Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runMatcher();
        }}
        className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="matcher-level" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Target Level
            </label>
            <select
              id="matcher-level"
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              {LEVELS.map((l) => (
                <option key={l} value={l}>
                  {l === 'Any' ? 'All Degree Levels' : l}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="matcher-stream" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              +2 / Previous Stream
            </label>
            <select
              id="matcher-stream"
              value={stream}
              onChange={(e) => setStream(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              {STREAMS.map((s) => (
                <option key={s} value={s}>
                  {s === 'Any' ? 'Any Stream' : s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="matcher-gpa" className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
              <span>Academic GPA (0.00 – 4.00)</span>
              <span className="font-bold tabular-nums text-blue-700 dark:text-blue-400">{gpa}</span>
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <input
                type="range"
                min="1.6"
                max="4.0"
                step="0.05"
                value={Number(gpa || 3.0)}
                onChange={(e) => setGpa(e.target.value)}
                aria-label="GPA slider"
                className="flex-1 accent-blue-700"
              />
              <input
                id="matcher-gpa"
                type="number"
                min="0"
                max="4"
                step="0.01"
                value={gpa}
                onChange={(e) => setGpa(e.target.value)}
                className="w-20 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div>
            <label htmlFor="matcher-budget" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Max Budget (NPR)
            </label>
            <input
              id="matcher-budget"
              type="number"
              min="0"
              step="50000"
              placeholder="No limit"
              value={maxBudget}
              onChange={(e) => setMaxBudget(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-800"
            />
            <div className="mt-1.5 flex flex-wrap gap-1">
              {BUDGET_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setMaxBudget(preset.value)}
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold transition ${
                    maxBudget === preset.value
                      ? 'bg-blue-700 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Career Interest Track
          </span>
          <div className="mt-2 flex flex-wrap gap-2">
            {INTERESTS.map((trk) => (
              <button
                key={trk}
                type="button"
                onClick={() => setInterest(trk)}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  interest === trk
                    ? 'border-blue-700 bg-blue-700 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                {trk}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 items-end gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800">
          <div>
            <label htmlFor="matcher-province" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Preferred Province
            </label>
            <select
              id="matcher-province"
              value={province}
              onChange={(e) => setProvince(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              {PROVINCES.map((p) => (
                <option key={p || 'all'} value={p}>
                  {p || 'All Provinces in Nepal'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="matcher-accreditation" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Council Accreditation
            </label>
            <select
              id="matcher-accreditation"
              value={accreditation}
              onChange={(e) => setAccreditation(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              {ACCREDITATIONS.map((acc) => (
                <option key={acc || 'any'} value={acc}>
                  {acc || 'Any Accredited Council'}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-4 pb-1 text-xs">
            <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={needsHostel}
                onChange={(e) => setNeedsHostel(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-700"
              />
              Needs Hostel
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={needsScholarship}
                onChange={(e) => setNeedsScholarship(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-700"
              />
              Prioritize Scholarships
            </label>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-blue-600 disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4" />
            {loading ? 'Scoring Matches...' : 'Find Best Matches'}
          </button>
        </div>
      </form>

      {/* Evaluation Telemetry & Compare CTA */}
      {evaluationMeta && (
        <div className="space-y-3 rounded-2xl border border-blue-200/70 bg-gradient-to-r from-blue-50/80 via-white to-slate-50 p-4 shadow-sm dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-slate-950">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-blue-700 px-2.5 py-1 font-bold tabular-nums text-white">
                {evaluationMeta.evaluationMs.toFixed(1)} ms
              </span>
              <span className="rounded-full bg-white px-2.5 py-1 font-semibold tabular-nums text-slate-700 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700">
                {evaluationMeta.eligibleCount} Eligible / {evaluationMeta.totalEvaluated} Evaluated
              </span>
              <span className="rounded-full bg-white px-2.5 py-1 font-semibold tabular-nums text-slate-700 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700">
                {evaluationMeta.uniqueCollegesInTop} Unique Colleges
              </span>
              {evaluationMeta.medianNetFeeNpr > 0 && (
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-semibold tabular-nums text-emerald-800 ring-1 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-900">
                  Median Net Fee: {formatNpr(evaluationMeta.medianNetFeeNpr)}
                </span>
              )}
            </div>

            {matches.length >= 2 && (
              <Link
                href={`/compare?ids=${matches
                  .slice(0, 3)
                  .map((m) => m.offering.id)
                  .join(',')}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-slate-800 dark:bg-blue-700 dark:hover:bg-blue-600"
              >
                <Scale className="h-3.5 w-3.5" />
                Compare Top {Math.min(3, matches.length)} Matches
              </Link>
            )}
          </div>

          {improvementTips.length > 0 && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3 py-2 text-xs text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
              <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
              <div className="space-y-0.5">
                {improvementTips.map((tip) => (
                  <p key={tip}>{tip}</p>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Results Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>
          Showing top <strong className="tabular-nums text-slate-900 dark:text-white">{matches.length}</strong> ranked recommendations
          {totalEvaluated > 0 ? ` evaluated across ${totalEvaluated} live offerings` : ''}
        </span>
        <Link href="/search" className="font-semibold text-blue-700 hover:underline dark:text-blue-400">
          Switch to Manual Filters →
        </Link>
      </div>

      {/* Match Cards */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {matches.map((match) => {
          const item = match.offering;
          const isFav = favorites.includes(item.id);
          const isComp = compareIds.includes(item.id);
          const eligBadge =
            match.eligibilityStatus === 'ELIGIBLE'
              ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
              : match.eligibilityStatus === 'BORDERLINE'
                ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                : 'bg-slate-100 text-slate-700 ring-1 ring-slate-200';

          return (
            <article
              key={item.id}
              className="group flex flex-col justify-between overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/80 transition hover:-translate-y-0.5 hover:shadow-md dark:bg-slate-900 dark:ring-slate-800"
            >
              <div>
                <div className="relative overflow-hidden">
                  <Link href={`/offerings/${item.id}`}>
                    <img
                      src={item.college.bannerUrl}
                      alt={`${item.college.name} campus`}
                      loading="lazy"
                      decoding="async"
                      width={640}
                      height={400}
                      className="aspect-[16/10] w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  </Link>
                  <div className="absolute left-3 top-3 flex items-center gap-1.5">
                    <span className="rounded-full bg-blue-700 px-3 py-1 text-xs font-bold tabular-nums text-white shadow">
                      {match.matchScore}% Match
                    </span>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${eligBadge}`}>
                      {match.eligibilityStatus}
                    </span>
                  </div>
                  <div className="absolute right-3 top-3 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleCompare(item.id)}
                      aria-label={`Compare ${item.program.name} at ${item.college.name}`}
                      className={`rounded-full p-2 shadow-sm backdrop-blur-sm transition ${
                        isComp ? 'bg-blue-700 text-white' : 'bg-white/95 text-slate-700 hover:bg-white'
                      }`}
                    >
                      <Scale className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleFavorite(item.id)}
                      aria-label={`Save ${item.program.name} at ${item.college.name}`}
                      className={`rounded-full p-2 shadow-sm backdrop-blur-sm transition ${
                        isFav ? 'bg-blue-700 text-white' : 'bg-white/95 text-slate-700 hover:bg-white'
                      }`}
                    >
                      <Heart className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-3 p-5">
                  <div>
                    <div className="text-xs font-semibold text-blue-700 dark:text-blue-400">
                      {item.university.name} • {item.program.structureType}
                    </div>
                    <h2 className="mt-1 line-clamp-1 font-serif text-lg font-semibold text-slate-900 dark:text-white">
                      {item.program.name}
                    </h2>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-600 dark:text-slate-400">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                      <span className="truncate">
                        {item.college.name} ({item.college.cityName})
                      </span>
                    </p>
                  </div>

                  <AccreditationBadges
                    accreditations={item.college.accreditations}
                    accreditationBody={item.program.accreditationBody}
                    max={2}
                  />

                  <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/50">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-slate-500">Est. Net Fee</span>
                      <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                        {match.estimatedNetFeeNpr > 0
                          ? formatNpr(match.estimatedNetFeeNpr)
                          : 'Contact Campus'}
                      </span>
                    </div>
                    {match.estimatedScholarshipPct > 0 && item.feeStructure.totalEstimatedFee > 0 && (
                      <div className="mt-1 flex items-center justify-between text-xs">
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                          Est. {match.estimatedScholarshipPct}% Merit Scholarship
                        </span>
                        <span className="tabular-nums text-slate-400 line-through">
                          {formatNpr(item.feeStructure.totalEstimatedFee)}
                        </span>
                      </div>
                    )}
                  </div>

                  {match.scoreBreakdown && (
                    <div className="rounded-xl border border-slate-100 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900/60">
                      <div className="mb-1.5 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500">
                        <span>Score Breakdown</span>
                        {match.scoreBreakdown.diversityAdjustment < 0 && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold normal-case tracking-normal text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            Diversity {match.scoreBreakdown.diversityAdjustment}
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                        {[
                          ['Eligibility', match.scoreBreakdown.eligibility],
                          ['Budget Fit', match.scoreBreakdown.budget],
                          ['Scholarship', match.scoreBreakdown.scholarship],
                          ['Career Track', match.scoreBreakdown.interest],
                          ['Location', match.scoreBreakdown.location],
                          ['Preferences', match.scoreBreakdown.preferences],
                        ].map(([label, axis]) => {
                          const ax = axis as ScoreAxis;
                          const pct = Math.min(100, Math.round((ax.score / Math.max(1, ax.max)) * 100));
                          return (
                            <div key={String(label)} className="space-y-0.5">
                              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                                <span>{String(label)}</span>
                                <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                                  {ax.score}/{ax.max}
                                </span>
                              </div>
                              <div className="h-1 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                                <div
                                  className="h-full rounded-full bg-blue-600"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {match.matchReasons.length > 0 && (
                    <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                      {match.matchReasons.map((reason) => (
                        <li key={reason} className="flex items-start gap-1.5">
                          <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-emerald-600" />
                          <span>{reason}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <div className="border-t border-slate-100 p-4 dark:border-slate-800">
                <Link
                  href={`/offerings/${item.id}`}
                  className="block w-full rounded-xl bg-blue-700 py-2 text-center text-xs font-semibold text-white transition hover:bg-blue-600"
                >
                  View Syllabus &amp; Apply
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
