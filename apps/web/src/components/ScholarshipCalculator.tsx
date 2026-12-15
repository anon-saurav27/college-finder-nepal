'use client';

import React, { useEffect, useState } from 'react';
import { Award, Calculator } from 'lucide-react';
import type { ScholarshipEstimate } from '@collegenepal/shared';
import { API_BASE_URL, OfferingItem, formatNpr } from '@/lib/api-data';

type EntranceTier = 'top10' | 'top25' | 'pass';

export function ScholarshipCalculator({ offering }: { offering: OfferingItem }) {
  const [gpa, setGpa] = useState(3.4);
  const [entranceTier, setEntranceTier] = useState<EntranceTier>('top25');
  const [needQuota, setNeedQuota] = useState(false);
  const [includeHostel, setIncludeHostel] = useState(false);

  const hostelMonthly = offering.college.hostel?.isAvailable
    ? Number(offering.college.hostel.monthlyFee || 0)
    : 0;
  const durationYears = Math.max(1, Number(offering.program.durationYears || 4));

  const [estimate, setEstimate] = useState<ScholarshipEstimate | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    setEstimate(null);
    setError('');
    const query = new URLSearchParams({
      gpa: String(gpa), entranceTier, needQuota: String(needQuota), includeHostel: String(includeHostel),
    });
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/colleges/offerings/${offering.id}/estimate?${query}`, { signal: controller.signal });
        if (!response.ok) throw new Error();
        const result = await response.json();
        if (!controller.signal.aborted) setEstimate(result);
      } catch {
        if (!controller.signal.aborted) setError('The fee estimate is unavailable for this offering.');
      }
    }, 150);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [offering.id, gpa, entranceTier, needQuota, includeHostel]);

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-slate-800 dark:text-blue-400">
            <Calculator className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-serif text-lg font-semibold text-slate-900 dark:text-white">
              Scholarship Estimator &amp; Net Fee Calculator
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Calculate your tuition waiver based on {offering.college.name}&apos;s scholarship policy (+2 GPA, entrance merit rank, seat quotas, and inclusive quota).
            </p>
          </div>
        </div>
        {estimate && (
          <div className="flex flex-wrap items-center gap-2">
            {estimate.totalScholarshipSeats > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold tabular-nums text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                {estimate.totalScholarshipSeats} Scholarship Seats
                {offering.seats > 0 ? ` / ${offering.seats} seats` : ''}
              </span>
            )}
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold tabular-nums text-blue-700 dark:bg-slate-800 dark:text-blue-300">
              <Award className="h-3.5 w-3.5" />
              Max Waiver: {estimate.maxOfferedPct}%
            </span>
          </div>
        )}
      </div>

      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <label htmlFor="sch-gpa-slider">+2 / Equivalent GPA</label>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-bold tabular-nums text-blue-700 dark:bg-slate-800 dark:text-blue-400">
                {gpa.toFixed(2)} GPA
              </span>
            </div>
            <input
              id="sch-gpa-slider"
              type="range"
              min={2.0}
              max={4.0}
              step={0.05}
              value={gpa}
              onChange={(e) => setGpa(Number(e.target.value))}
              className="mt-2 w-full accent-blue-700"
            />
            <div className="flex justify-between text-xs tabular-nums text-slate-400">
              <span>2.0</span>
              <span>3.0</span>
              <span>3.5</span>
              <span>4.0</span>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              University Entrance Merit Tier
            </p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {[
                { key: 'top10', label: 'Top 10% Rank' },
                { key: 'top25', label: 'Top 25% Merit' },
                { key: 'pass', label: 'Standard Pass' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setEntranceTier(opt.key as EntranceTier)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    entranceTier === opt.key
                      ? 'border-blue-700 bg-blue-50 text-blue-800 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
            <input
              type="checkbox"
              checked={needQuota}
              onChange={(e) => setNeedQuota(e.target.checked)}
              className="h-4 w-4 rounded accent-blue-700"
            />
            <span>
              {estimate?.mode === 'college_rules'
                ? 'Eligible for Provincial / Inclusive / Financial-Need Quota (per college rules)'
                : 'Include Provincial / Inclusive / Financial-Need Quota Consideration (+15%)'}
            </span>
          </label>

          {hostelMonthly > 0 && (
            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
              <input
                type="checkbox"
                checked={includeHostel}
                onChange={(e) => setIncludeHostel(e.target.checked)}
                className="h-4 w-4 rounded accent-blue-700"
              />
              <span>
                Include On-Campus Hostel ({formatNpr(hostelMonthly)}/mo × {durationYears} yrs)
              </span>
            </label>
          )}

          {estimate?.mode === 'college_rules' && estimate.evaluatedTiers.length > 0 && (
            <div className="space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                College Scholarship Tiers for This Course
              </div>
              <div className="space-y-1.5">
                {estimate.evaluatedTiers.map((tier) => {
                  const isActive = estimate.matchedScholarship?.id === tier.id;
                  return (
                    <div
                      key={tier.id}
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                        isActive
                          ? 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30'
                          : tier.eligible
                            ? 'border-blue-200 bg-white dark:border-slate-700 dark:bg-slate-900'
                            : 'border-slate-200/80 bg-white/70 text-slate-500 dark:border-slate-800 dark:bg-slate-900/50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {tier.title} • {tier.percentage}% Waiver
                          {tier.seatsCount != null && tier.seatsCount > 0
                            ? ` • ${tier.seatsCount} students`
                            : ''}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {tier.reason}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isActive
                            ? 'bg-emerald-600 text-white'
                            : tier.eligible
                              ? 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                              : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {isActive ? 'Active Match' : tier.eligible ? 'Eligible' : 'Not Met'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {estimate?.mode === 'standard_estimate' && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Using general estimate capped at college&apos;s published waiver. Colleges can configure exact seat quotas, +2 GPA cutoffs, and merit tiers in the College Portal.
            </p>
          )}
        </div>

        {estimate ? <div className="flex flex-col justify-between rounded-2xl border border-blue-100 bg-blue-50/60 p-5 dark:border-slate-800 dark:bg-slate-800/70 lg:col-span-5">
          <div className="space-y-2.5">
            {estimate.matchedScholarship && (
              <div className="mb-1 inline-flex items-center gap-1.5 rounded-lg bg-emerald-100/90 px-2.5 py-1 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                <Award className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Matched: {estimate.matchedScholarship.title}
                  {estimate.matchedScholarship.seatsCount != null &&
                  estimate.matchedScholarship.seatsCount > 0
                    ? ` (${estimate.matchedScholarship.seatsCount} students)`
                    : ''}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
              <span>Standard Total Fee</span>
              <span className="font-semibold tabular-nums line-through">
                {formatNpr(offering.feeStructure.totalEstimatedFee)}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-emerald-700 dark:text-emerald-400">
              <span>Estimated Tuition Waiver</span>
              <span className="font-bold tabular-nums">{estimate.appliedPct}% Waiver</span>
            </div>
            <div className="flex items-center justify-between text-xs text-emerald-700 dark:text-emerald-400">
              <span>Estimated Total Savings</span>
              <span className="font-bold tabular-nums">-{formatNpr(estimate.estimatedSavings)}</span>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
              <span>Net Tuition per Term</span>
              <span className="font-semibold tabular-nums">
                {formatNpr(estimate.netTuitionPerTerm)}
              </span>
            </div>
            {estimate.hostelTotal > 0 && (
              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                <span>On-Campus Hostel ({durationYears} yrs)</span>
                <span className="font-semibold tabular-nums">
                  +{formatNpr(estimate.hostelTotal)}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
              <span>Est. Annual Out-of-Pocket</span>
              <span className="font-semibold tabular-nums">
                {formatNpr(estimate.annualAverage)} / yr
              </span>
            </div>
          </div>

          <div className="mt-4 border-t border-blue-200/70 pt-3 dark:border-slate-700">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {estimate.hostelTotal > 0
                ? 'Estimated All-In Degree Total (Tuition + Hostel)'
                : 'Estimated Net Payable Total'}
            </div>
            <div className="mt-0.5 text-2xl font-bold tabular-nums text-blue-700 dark:text-blue-400">
              {formatNpr(estimate.allInTotal)}
            </div>
          </div>
        </div> : <p role="status" className="text-sm text-slate-600 lg:col-span-5">
          {error || 'Calculating estimate...'}
        </p>}
      </div>
    </section>
  );
}
