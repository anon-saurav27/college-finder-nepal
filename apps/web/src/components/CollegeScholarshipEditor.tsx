'use client';

import React from 'react';
import { Award, Plus, Sparkles, Trash2 } from 'lucide-react';
import type { ScholarshipMeritTier } from '@collegenepal/shared';

export interface ScholarshipTierDraft {
  title: string;
  type: string;
  percentage: string;
  seatsCount: string;
  minGpa: string;
  meritTier: ScholarshipMeritTier;
  criteria: string;
}

export function createEmptyScholarshipTier(): ScholarshipTierDraft {
  return {
    title: '',
    type: 'Merit (+2 Result)',
    percentage: '25',
    seatsCount: '5',
    minGpa: '3.2',
    meritTier: 'any',
    criteria: '+2 GPA merit waiver set by college',
  };
}

export function createMeritPresetTiers(): ScholarshipTierDraft[] {
  return [
    {
      title: 'Entrance Top 10% Full Merit',
      type: 'Entrance Merit',
      percentage: '50',
      seatsCount: '3',
      minGpa: '3.6',
      meritTier: 'top10',
      criteria: 'Awarded to Top 10% entrance rank holders with +2 GPA 3.60 or above.',
    },
    {
      title: '+2 Distinction Result Merit',
      type: 'Merit (+2 Result)',
      percentage: '30',
      seatsCount: '5',
      minGpa: '3.6',
      meritTier: 'any',
      criteria: 'Awarded based on +2 Distinction result (3.60+ GPA) on limited seats.',
    },
    {
      title: 'Provincial / Inclusive Quota',
      type: 'Inclusive / Need Quota',
      percentage: '25',
      seatsCount: '2',
      minGpa: '2.8',
      meritTier: 'any',
      criteria: 'Reserved for provincial, marginalized, and financial-need applicants.',
    },
  ];
}

export function mapApiScholarshipsToDrafts(rows: any[] | undefined): ScholarshipTierDraft[] {
  if (!Array.isArray(rows) || rows.length === 0) return [];
  return rows.map((s) => ({
    title: String(s.title || ''),
    type: String(s.type || 'Merit & Entrance'),
    percentage: s.percentage != null ? String(s.percentage) : '25',
    seatsCount: s.seatsCount != null ? String(s.seatsCount) : '',
    minGpa: s.minGpa != null ? String(s.minGpa) : '',
    meritTier: (['any', 'pass', 'top25', 'top10'].includes(String(s.meritTier || ''))
      ? String(s.meritTier)
      : 'any') as ScholarshipMeritTier,
    criteria: String(s.criteria || ''),
  }));
}

export function toScholarshipPayload(tiers: ScholarshipTierDraft[]) {
  return tiers
    .filter((t) => t.title.trim().length >= 2)
    .map((t) => ({
      title: t.title.trim(),
      type: t.type.trim() || 'Merit (+2 Result)',
      percentage: Math.min(100, Math.max(0, Number(t.percentage || 0))),
      seatsCount: t.seatsCount.trim() ? Number(t.seatsCount) : null,
      minGpa: t.minGpa.trim() ? Number(t.minGpa) : null,
      meritTier: t.meritTier || 'any',
      criteria:
        t.criteria.trim() ||
        'Awarded per college merit, +2 GPA cutoff, and seat allocation policy.',
    }));
}

interface CollegeScholarshipEditorProps {
  tiers: ScholarshipTierDraft[];
  onChange: (next: ScholarshipTierDraft[]) => void;
  courseSeats?: number;
}

export function CollegeScholarshipEditor({
  tiers,
  onChange,
  courseSeats = 0,
}: CollegeScholarshipEditorProps) {
  const totalSchSeats = tiers.reduce((sum, t) => {
    const n = Number(t.seatsCount);
    return sum + (Number.isFinite(n) && n > 0 ? n : 0);
  }, 0);
  const exceedsCourseSeats = courseSeats > 0 && totalSchSeats > courseSeats;

  const updateRow = (index: number, patch: Partial<ScholarshipTierDraft>) => {
    onChange(tiers.map((row, idx) => (idx === index ? { ...row, ...patch } : row)));
  };

  const removeRow = (index: number) => {
    onChange(tiers.filter((_, idx) => idx !== index));
  };

  return (
    <div className="space-y-3 rounded-2xl border border-blue-100 bg-blue-50/40 p-4 dark:border-slate-800 dark:bg-slate-800/40">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
            <Award className="h-4 w-4 text-blue-600" />
            Course Scholarship Policy (Seats, +2 GPA &amp; Merit Tiers)
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums ${
              exceedsCourseSeats
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                : 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
            }`}
          >
            Scholarship Seats: {totalSchSeats}
            {courseSeats > 0 ? ` / ${courseSeats} course seats` : ''}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onChange(createMeritPresetTiers())}
            className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-900 dark:text-blue-300"
          >
            <Sparkles className="h-3 w-3" />
            Load Merit &amp; +2 Preset
          </button>
          <button
            type="button"
            onClick={() => onChange([...tiers, createEmptyScholarshipTier()])}
            className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="h-3 w-3" />
            Add Scholarship Tier
          </button>
        </div>
      </div>

      {exceedsCourseSeats && (
        <p className="rounded-lg bg-amber-50 px-3 py-1.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
          Notice: Combined scholarship seats ({totalSchSeats}) exceed total course seats ({courseSeats}). Adjust student quotas if tiers are exclusive.
        </p>
      )}

      {tiers.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          No course-specific scholarship tiers configured yet. Add a tier or load the Merit &amp; +2 preset to specify how many students qualify and their GPA/entrance requirements.
        </p>
      ) : (
        <div className="space-y-3">
          {tiers.map((tier, idx) => (
            <div
              key={idx}
              className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-12 dark:border-slate-700 dark:bg-slate-900"
            >
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Tier Title
                </label>
                <input
                  type="text"
                  value={tier.title}
                  onChange={(e) => updateRow(idx, { title: e.target.value })}
                  placeholder="e.g. +2 Distinction Merit"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Scholarship Basis
                </label>
                <select
                  value={tier.type}
                  onChange={(e) => updateRow(idx, { type: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="Merit (+2 Result)">Merit (+2 Result)</option>
                  <option value="Entrance Merit">Entrance Merit</option>
                  <option value="Merit & Entrance">Merit &amp; Entrance</option>
                  <option value="Inclusive / Need Quota">Inclusive / Need Quota</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Waiver %
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={tier.percentage}
                  onChange={(e) => updateRow(idx, { percentage: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Students / Seats
                </label>
                <input
                  type="number"
                  min={1}
                  max={2000}
                  value={tier.seatsCount}
                  onChange={(e) => updateRow(idx, { seatsCount: e.target.value })}
                  placeholder="e.g. 5"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Min +2 GPA
                </label>
                <input
                  type="number"
                  step="0.05"
                  min={0}
                  max={4}
                  value={tier.minGpa}
                  onChange={(e) => updateRow(idx, { minGpa: e.target.value })}
                  placeholder="3.50"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Entrance Merit Tier
                </label>
                <select
                  value={tier.meritTier}
                  onChange={(e) =>
                    updateRow(idx, { meritTier: e.target.value as ScholarshipMeritTier })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="any">Any / Standard Pass</option>
                  <option value="top25">Top 25% Merit</option>
                  <option value="top10">Top 10% Rank</option>
                </select>
              </div>

              <div className="sm:col-span-6">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Criteria / Notes
                </label>
                <input
                  type="text"
                  value={tier.criteria}
                  onChange={(e) => updateRow(idx, { criteria: e.target.value })}
                  placeholder="Eligibility details shown to applicants..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              <div className="flex items-end justify-end sm:col-span-1">
                <button
                  type="button"
                  onClick={() => removeRow(idx)}
                  aria-label={`Remove scholarship tier ${tier.title || idx + 1}`}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
