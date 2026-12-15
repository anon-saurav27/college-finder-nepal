'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Award, Scale, Trash2, ArrowRight, Share2, Check, Printer } from 'lucide-react';
import {
  API_BASE_URL,
  FALLBACK_OFFERINGS,
  OfferingItem,
  formatNpr,
  normalizeOffering,
} from '@/lib/api-data';
import { useApp } from '@/components/AppProvider';

interface CompareAnalysis {
  bestValueId: string | null;
  lowestFeeId: string | null;
  lowestNetFeeId: string | null;
  highestScholarshipId: string | null;
  mostSeatsId: string | null;
  highestCreditsId: string | null;
  verdictSummary: string;
  itemMetrics: Record<
    string,
    {
      maxScholarshipPct: number;
      bestNetFeeNpr: number;
      valueScore: number;
      badges: string[];
    }
  >;
}

function ComparePageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { compareIds, toggleCompare, clearCompare } = useApp();
  const [copied, setCopied] = useState(false);

  const urlIds = useMemo(() => {
    const raw = searchParams.get('ids') || '';
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 3);
  }, [searchParams]);

  const effectiveIds = useMemo(
    () => (compareIds.length > 0 ? compareIds.slice(0, 3) : urlIds),
    [compareIds, urlIds],
  );

  const [items, setItems] = useState<OfferingItem[]>(() =>
    FALLBACK_OFFERINGS.filter((o) => effectiveIds.includes(o.id)).slice(0, 3),
  );
  const [analysis, setAnalysis] = useState<CompareAnalysis | null>(null);

  useEffect(() => {
    if (effectiveIds.length === 0) {
      setItems([]);
      setAnalysis(null);
      return;
    }

    setItems(FALLBACK_OFFERINGS.filter((o) => effectiveIds.includes(o.id)));

    let active = true;
    fetch(`${API_BASE_URL}/search/compare?ids=${encodeURIComponent(effectiveIds.join(','))}`, {
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !Array.isArray(data?.items)) return;
        setItems(data.items.map(normalizeOffering));
        setAnalysis(data.analysis ?? null);
      })
      .catch(() => {
        // Keep fallback items when API is unreachable
      });

    return () => {
      active = false;
    };
  }, [effectiveIds]);

  const handleCopyShareLink = async () => {
    if (effectiveIds.length === 0 || typeof window === 'undefined') return;
    const shareUrl = `${window.location.origin}/compare?ids=${encodeURIComponent(effectiveIds.join(','))}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback: ignore if clipboard blocked
    }
  };

  const handleRemoveItem = (id: string) => {
    if (compareIds.includes(id)) {
      toggleCompare(id);
      return;
    }
    const remaining = urlIds.filter((x) => x !== id);
    router.replace(remaining.length > 0 ? `/compare?ids=${encodeURIComponent(remaining.join(','))}` : '/compare');
  };

  const handleClearAll = () => {
    clearCompare();
    if (urlIds.length > 0) router.replace('/compare');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
            Side-by-Side Comparison (Max 3)
          </span>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
            Compare College Programs in Nepal
          </h1>
        </div>
        {items.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Printer className="h-4 w-4" /> Print Comparison
            </button>
            <button
              type="button"
              onClick={() => void handleCopyShareLink()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 dark:border-slate-700 dark:bg-slate-800 dark:text-blue-300"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Share2 className="h-4 w-4" />}
              {copied ? 'Link Copied!' : 'Copy Share Link'}
            </button>
            <button
              type="button"
              onClick={handleClearAll}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-red-50 hover:text-red-600 dark:border-slate-700 dark:text-slate-300"
            >
              <Trash2 className="h-4 w-4" /> Clear All
            </button>
          </div>
        )}
      </div>

      {items.length >= 2 && analysis && (
        <div className="mt-6 rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50/90 via-white to-blue-50/80 p-4 shadow-sm dark:border-emerald-900/50 dark:from-emerald-950/30 dark:via-slate-900 dark:to-slate-900">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-emerald-600 p-2 text-white">
              <Award className="h-4 w-4" />
            </div>
            <div className="space-y-1">
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                Smart Comparison Verdict
              </div>
              <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                {analysis.verdictSummary}
              </p>
            </div>
          </div>
        </div>
      )}

      {items.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-blue-100 bg-blue-50/40 p-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <Scale className="mx-auto h-10 w-10 text-blue-600" />
          <h2 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">
            No Programs Selected for Comparison
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Select up to 3 college programs from the Search page to compare fees, syllabuses, scholarships, and hostels side by side.
          </p>
          <Link
            href="/search"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
          >
            Browse Programs <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="mt-8 overflow-x-auto rounded-2xl border border-blue-100 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-blue-50/60 dark:border-slate-800 dark:bg-slate-800">
                <th className="w-48 p-4 font-bold text-slate-700 dark:text-slate-200">
                  Comparison Criteria
                </th>
                {items.map((item) => {
                  const m = analysis?.itemMetrics?.[item.id];
                  const isBestValue = analysis?.bestValueId === item.id;
                  return (
                    <th key={item.id} className="p-4 align-top">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          {m && (
                            <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${
                                  isBestValue
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                                }`}
                              >
                                {isBestValue ? `Best Value • ${m.valueScore}/100` : `Value ${m.valueScore}/100`}
                              </span>
                            </div>
                          )}
                          <span className="text-xs font-semibold text-blue-600">
                            {item.university.name}
                          </span>
                          <div className="text-base font-bold text-slate-900 dark:text-white">
                            {item.program.name}
                          </div>
                          <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
                            {item.college.name}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item.id)}
                          className="text-xs text-red-600 hover:underline print:hidden"
                        >
                          Remove
                        </button>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              <tr>
                <td className="p-4 font-semibold text-slate-700">Level &amp; Structure</td>
                {items.map((item) => (
                  <td key={item.id} className="p-4">
                    {item.program.levelName} • {item.program.structureType} (
                    {item.program.durationUnits}{' '}
                    {item.program.structureType === 'YEARLY' ? 'Years' : 'Semesters'})
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-700">Total Credit Hours</td>
                {items.map((item) => (
                  <td key={item.id} className="p-4 font-semibold text-blue-700">
                    {item.program.totalCreditHours} Credit Hours
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-700 dark:text-slate-200">Total Estimated Fee</td>
                {items.map((item) => (
                  <td key={item.id} className="p-4 font-bold text-slate-900 dark:text-white">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span>{formatNpr(item.feeStructure.totalEstimatedFee)}</span>
                      {analysis?.lowestFeeId === item.id && items.length >= 2 && (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800">
                          Lowest Tuition
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-normal text-slate-500">
                      Admission: {formatNpr(item.feeStructure.admissionFee)} | Per Term:{' '}
                      {formatNpr(item.feeStructure.tuitionPerTerm)}
                    </div>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-700 dark:text-slate-200">Est. Net Fee (With Max Merit)</td>
                {items.map((item) => {
                  const m = analysis?.itemMetrics?.[item.id];
                  const net = m ? m.bestNetFeeNpr : item.feeStructure.totalEstimatedFee;
                  return (
                    <td key={item.id} className="p-4 font-bold text-blue-700 dark:text-blue-400">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span>{net > 0 ? formatNpr(net) : 'Contact Campus'}</span>
                        {analysis?.lowestNetFeeId === item.id && items.length >= 2 && (
                          <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-bold text-blue-800">
                            Lowest Net Cost
                          </span>
                        )}
                      </div>
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-700 dark:text-slate-200">Scholarships</td>
                {items.map((item) => (
                  <td key={item.id} className="p-4">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span>
                        {item.scholarships.length > 0
                          ? `${item.scholarships[0].title} (Up to ${item.scholarships[0].percentage}%)`
                          : 'None listed'}
                      </span>
                      {analysis?.highestScholarshipId === item.id && items.length >= 2 && (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800">
                          Top Scholarship
                        </span>
                      )}
                    </div>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-700 dark:text-slate-200">Seats &amp; Intake</td>
                {items.map((item) => (
                  <td key={item.id} className="p-4">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold">{item.seats || 0} seats</span>
                      {analysis?.mostSeatsId === item.id && items.length >= 2 && (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
                          Most Seats
                        </span>
                      )}
                    </div>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-700">Hostel Facility</td>
                {items.map((item) => (
                  <td key={item.id} className="p-4">
                    {item.college.hostel?.isAvailable
                      ? `Available (NPR ${item.college.hostel.monthlyFee}/month)`
                      : 'Not available on campus'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-700">Entrance &amp; Min GPA</td>
                {items.map((item) => (
                  <td key={item.id} className="p-4">
                    {item.entranceExam} (Min GPA: {item.minGpa})
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-700">Action</td>
                {items.map((item) => (
                  <td key={item.id} className="p-4">
                    <Link
                      href={`/offerings/${item.id}`}
                      className="inline-flex rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
                    >
                      Details &amp; Apply Here
                    </Link>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function ComparePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-slate-500">
          Loading comparison...
        </div>
      }
    >
      <ComparePageContent />
    </Suspense>
  );
}

