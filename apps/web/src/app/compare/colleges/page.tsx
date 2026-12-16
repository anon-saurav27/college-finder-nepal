'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  Building2,
  Check,
  Plus,
  Printer,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import { useCollegeLibrary } from '@/components/CollegeLibrary';
import { useApp } from '@/components/AppProvider';
import { API_BASE_URL, formatNpr } from '@/lib/api-data';

type Offering = {
  name: string;
  duration: number;
  fee: number | null;
  estimatedFee?: number | null;
  seats?: number;
  source: string | null;
  admission: string | null;
  scholarships: string[];
};

type ComparedCollege = {
  id?: string;
  slug: string;
  name: string;
  location?: string;
  districtName?: string;
  provinceName?: string;
  university?: string;
  institutionType?: string;
  establishedYear?: number | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
  website?: string | null;
  accreditations?: string[];
  facilities: string[];
  hostel?: {
    isAvailable: boolean;
    boysAvailable?: boolean;
    girlsAvailable?: boolean;
    monthlyFee?: number | null;
    capacity?: number | null;
  } | null;
  offeringCount?: number;
  totalSeats?: number;
  minEstimatedFee?: number | null;
  maxEstimatedFee?: number | null;
  maxScholarshipPct?: number;
  ratingAverage?: number;
  reviewCount?: number;
  offerings: Offering[];
};

function CompareCollegesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { compareIds: selectedCourseIds } = useApp();
  const { selected, select, clearSelected } = useCollegeLibrary();

  const urlSlugs = useMemo(() => {
    const raw = searchParams.get('slugs') || '';
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 4);
  }, [searchParams]);

  const effectiveSlugs = useMemo(
    () => (selected.length > 0 ? selected.slice(0, 4) : urlSlugs),
    [selected, urlSlugs],
  );

  const [data, setData] = useState<ComparedCollege[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [attempt, retry] = useState(0);

  const [pickerQ, setPickerQ] = useState('');
  const [pickerResults, setPickerResults] = useState<
    { id: string; slug: string; name: string; districtName?: string; universityName?: string }[]
  >([]);

  useEffect(() => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      const qs = new URLSearchParams({ limit: '8', page: '1' });
      if (pickerQ.trim()) qs.set('q', pickerQ.trim());
      fetch(`${API_BASE_URL}/colleges?${qs.toString()}`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (!ctrl.signal.aborted && Array.isArray(json?.data)) {
            setPickerResults(json.data);
          }
        })
        .catch(() => undefined);
    }, 200);
    return () => {
      ctrl.abort();
      clearTimeout(timer);
    };
  }, [pickerQ]);

  useEffect(() => {
    const controller = new AbortController();
    setData([]);
    setError('');
    if (effectiveSlugs.length < 2) {
      setLoading(false);
      return;
    }
    setLoading(true);
    fetch(
      `${API_BASE_URL}/colleges/compare?${new URLSearchParams({ slugs: effectiveSlugs.join(',') })}`,
      { signal: controller.signal, cache: 'no-store' },
    )
      .then(async (r) => {
        if (!r.ok) throw new Error();
        return (await r.json()) as ComparedCollege[];
      })
      .then((rows) => {
        if (!controller.signal.aborted) {
          setData(Array.isArray(rows) ? rows : []);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError('One or more selected college profiles could not be loaded.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [effectiveSlugs, attempt]);

  const highlights = useMemo(() => {
    if (data.length < 2) return null;
    const positiveFees = data
      .map((c) => Number(c.minEstimatedFee || 0))
      .filter((n) => n > 0);
    const maxFee = Math.max(1, ...positiveFees);
    const maxPrograms = Math.max(
      1,
      ...data.map((c) => Number(c.offeringCount ?? c.offerings.length ?? 0)),
    );

    const collegeScores: Record<string, number> = {};
    for (const c of data) {
      const minFee = Number(c.minEstimatedFee || 0);
      const affordScore =
        minFee > 0 ? Math.round(35 * (1 - minFee / (maxFee * 1.2))) : 18;
      const schScore = Math.round(
        (Math.min(100, Number(c.maxScholarshipPct || 0)) / 100) * 20,
      );
      const progCount = Number(c.offeringCount ?? c.offerings.length ?? 0);
      const progScore = Math.round((progCount / maxPrograms) * 15);
      const hostelScore = c.hostel?.isAvailable ? 10 : 0;
      const facScore = Math.min(
        10,
        (Array.isArray(c.facilities) ? c.facilities.length : 0) * 2,
      );
      const ratingScore =
        Number(c.ratingAverage || 0) > 0
          ? Math.round((Number(c.ratingAverage) / 5) * 10)
          : 4;
      collegeScores[c.slug] = Math.min(
        99,
        Math.max(20, affordScore + schScore + progScore + hostelScore + facScore + ratingScore),
      );
    }

    const bestValueSlug =
      [...data].sort((a, b) => collegeScores[b.slug] - collegeScores[a.slug])[0]?.slug || null;

    const byPrograms = [...data].sort(
      (a, b) => (b.offeringCount ?? b.offerings.length) - (a.offeringCount ?? a.offerings.length),
    );
    const withMinFee = data.filter(
      (c) => typeof c.minEstimatedFee === 'number' && c.minEstimatedFee > 0,
    );
    const byFee = [...withMinFee].sort(
      (a, b) => Number(a.minEstimatedFee) - Number(b.minEstimatedFee),
    );
    const withSch = data.filter((c) => (c.maxScholarshipPct ?? 0) > 0);
    const bySch = [...withSch].sort(
      (a, b) => (b.maxScholarshipPct ?? 0) - (a.maxScholarshipPct ?? 0),
    );
    const withRating = data.filter((c) => (c.ratingAverage ?? 0) > 0);
    const byRating = [...withRating].sort(
      (a, b) => (b.ratingAverage ?? 0) - (a.ratingAverage ?? 0),
    );

    const mostProgramsSlug =
      (byPrograms[0]?.offeringCount ?? byPrograms[0]?.offerings.length ?? 0) > 0
        ? byPrograms[0].slug
        : null;
    const lowestFeeSlug = byFee[0]?.slug || null;
    const topScholarshipSlug = bySch[0]?.slug || null;
    const highestRatedSlug = byRating[0]?.slug || null;

    const parts: string[] = [];
    if (bestValueSlug) {
      const winner = data.find((c) => c.slug === bestValueSlug);
      if (winner) {
        parts.push(
          `${winner.name} ranks highest overall (${collegeScores[bestValueSlug]}/100 Value Score)`,
        );
      }
    }
    if (lowestFeeSlug) {
      parts.push(`${byFee[0].name} starts lowest at ${formatNpr(byFee[0].minEstimatedFee || 0)}`);
    }
    if (topScholarshipSlug) {
      parts.push(`${bySch[0].name} offers up to ${bySch[0].maxScholarshipPct}% scholarships`);
    }

    return {
      collegeScores,
      bestValueSlug,
      mostProgramsSlug,
      lowestFeeSlug,
      topScholarshipSlug,
      highestRatedSlug,
      summary: parts.join(' • ') || 'Side-by-side comparison ready across all selected campuses.',
    };
  }, [data]);

  const handleCopyShareLink = async () => {
    if (effectiveSlugs.length === 0 || typeof window === 'undefined') return;
    const shareUrl = `${window.location.origin}/compare/colleges?slugs=${encodeURIComponent(effectiveSlugs.join(','))}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {}
  };

  const handleRemoveSlug = (slug: string) => {
    if (selected.includes(slug)) {
      select(slug);
      return;
    }
    const next = urlSlugs.filter((s) => s !== slug);
    router.replace(
      next.length > 0
        ? `/compare/colleges?slugs=${encodeURIComponent(next.join(','))}`
        : '/compare/colleges',
    );
  };

  const handleClearAll = () => {
    clearSelected();
    if (urlSlugs.length > 0) router.replace('/compare/colleges');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
            Side-by-Side Comparison (2 to 4 Campuses)
          </span>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
            Compare Colleges in Nepal
          </h1>
        </div>
        {effectiveSlugs.length > 0 && (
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

      {/* Unified Compare Switcher */}
      <div className="mt-5 flex flex-wrap gap-2 print:hidden">
        <Link
          href="/compare"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          Compare Courses {selectedCourseIds.length > 0 ? `(${selectedCourseIds.length}/3)` : ''}
        </Link>
        <Link
          href="/compare/colleges"
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm"
        >
          Compare Colleges {effectiveSlugs.length > 0 ? `(${effectiveSlugs.length}/4)` : ''}
        </Link>
      </div>

      {/* Quick College Selector Bar */}
      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm print:hidden dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
            Selected Colleges ({effectiveSlugs.length}/4) — Pick 2 to 4 colleges to compare:
          </div>
          <input
            type="search"
            value={pickerQ}
            onChange={(e) => setPickerQ(e.target.value)}
            placeholder="Search colleges to add (e.g. WhiteHouse, Xavier, KCC)..."
            className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs sm:w-72 dark:border-slate-700 dark:bg-slate-800"
          />
        </div>

        {effectiveSlugs.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {effectiveSlugs.map((slug) => {
              const name = data.find((c) => c.slug === slug)?.name || slug;
              return (
                <button
                  key={slug}
                  type="button"
                  onClick={() => handleRemoveSlug(slug)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700 hover:bg-red-50 hover:text-red-600"
                >
                  <span>{name}</span>
                  <X className="h-3.5 w-3.5" />
                </button>
              );
            })}
          </div>
        )}

        {pickerResults.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
            {pickerResults
              .filter((c) => !selected.includes(c.slug))
              .slice(0, 6)
              .map((c) => (
                <button
                  key={c.slug}
                  type="button"
                  onClick={() => select(c.slug)}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50 dark:border-slate-700 dark:text-slate-300"
                >
                  <Plus className="h-3 w-3 text-blue-600" />
                  {c.name}
                </button>
              ))}
          </div>
        )}
      </div>

      {error && (
        <div role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-700">
          {error}{' '}
          <button type="button" className="underline" onClick={() => retry((n) => n + 1)}>
            Retry
          </button>
        </div>
      )}

      {loading && (
        <div className="mt-8 text-sm text-slate-500" role="status">
          Loading college comparison...
        </div>
      )}

      {!loading && effectiveSlugs.length < 2 && (
        <div className="mt-8 rounded-2xl border border-blue-100 bg-blue-50/40 p-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <Building2 className="mx-auto h-10 w-10 text-blue-600" />
          <h2 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">
            Select 2 to 4 Colleges to Compare
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Use the quick search bar above or visit the College Directory to pick 2 to 4 campuses and compare affiliation, location, capacity, fee range, scholarships, hostel, and facilities side by side.
          </p>
          <Link
            href="/colleges"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
          >
            Browse College Directory <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}

      {data.length >= 2 && (
        <div
          tabIndex={0}
          role="region"
          aria-label="College comparison table"
          className="mt-8 overflow-x-auto rounded-2xl border border-blue-100 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-blue-50/60 dark:border-slate-800 dark:bg-slate-800">
                <th className="w-48 p-4 font-bold text-slate-700 dark:text-slate-200">
                  Comparison Criteria
                </th>
                {data.map((c) => {
                  const score = highlights?.collegeScores?.[c.slug];
                  const isBestValue = highlights?.bestValueSlug === c.slug;
                  return (
                    <th key={c.slug} className="min-w-56 p-4 align-top">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          {score !== undefined && (
                            <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${
                                  isBestValue
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                                }`}
                              >
                                {isBestValue ? `Best Value • ${score}/100` : `Value ${score}/100`}
                              </span>
                            </div>
                          )}
                          <span className="text-xs font-semibold text-blue-600">
                            {c.university || 'Affiliated University'}
                          </span>
                          <div className="text-base font-bold text-slate-900 dark:text-white">
                            <Link href={`/colleges/${c.slug}`} className="hover:text-blue-600">
                              {c.name}
                            </Link>
                          </div>
                          <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
                            {[c.districtName, c.provinceName].filter(Boolean).join(', ') ||
                              c.location ||
                              'Nepal'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveSlug(c.slug)}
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
                <td className="p-4 font-semibold text-slate-700 dark:text-slate-200">
                  University Affiliation
                </td>
                {data.map((c) => (
                  <td key={c.slug} className="p-4">
                    {c.university || 'Not listed'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-700 dark:text-slate-200">Location</td>
                {data.map((c) => (
                  <td key={c.slug} className="p-4">
                    <div>{c.location || 'Nepal'}</div>
                    {(c.districtName || c.provinceName) && (
                      <div className="text-xs text-slate-500">
                        {[c.districtName, c.provinceName].filter(Boolean).join(' • ')}
                      </div>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-700 dark:text-slate-200">
                  Institution Type &amp; Est.
                </td>
                {data.map((c) => (
                  <td key={c.slug} className="p-4">
                    {c.institutionType || 'Affiliated'}
                    {c.establishedYear ? ` • Est. ${c.establishedYear}` : ''}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-700 dark:text-slate-200">
                  Programs &amp; Intake Capacity
                </td>
                {data.map((c) => (
                  <td key={c.slug} className="p-4 align-top">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {c.offeringCount ?? c.offerings.length} Programs • {c.totalSeats ?? 0} Total Seats
                      </span>
                      {highlights?.mostProgramsSlug === c.slug && (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800">
                          Most Programs
                        </span>
                      )}
                    </div>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-700 dark:text-slate-200">
                  Estimated Fee Range (NPR)
                </td>
                {data.map((c) => (
                  <td key={c.slug} className="p-4 align-top">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-blue-700 dark:text-blue-400">
                        {c.minEstimatedFee != null
                          ? c.maxEstimatedFee && c.maxEstimatedFee !== c.minEstimatedFee
                            ? `${formatNpr(c.minEstimatedFee)} - ${formatNpr(c.maxEstimatedFee)}`
                            : formatNpr(c.minEstimatedFee)
                          : 'Contact Campus'}
                      </span>
                      {highlights?.lowestFeeSlug === c.slug && (
                        <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-bold text-blue-800">
                          Most Affordable
                        </span>
                      )}
                    </div>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-700 dark:text-slate-200">Scholarships</td>
                {data.map((c) => (
                  <td key={c.slug} className="p-4 align-top">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold">
                        {(c.maxScholarshipPct ?? 0) > 0
                          ? `Up to ${c.maxScholarshipPct}% Merit Waiver`
                          : 'None listed'}
                      </span>
                      {highlights?.topScholarshipSlug === c.slug && (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800">
                          Top Scholarship
                        </span>
                      )}
                    </div>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-700 dark:text-slate-200">
                  Hostel Facility
                </td>
                {data.map((c) => (
                  <td key={c.slug} className="p-4">
                    {c.hostel?.isAvailable
                      ? `Available${c.hostel.boysAvailable ? ' (Boys' + (c.hostel.girlsAvailable ? ' & Girls)' : ')') : c.hostel.girlsAvailable ? ' (Girls)' : ''}${c.hostel.monthlyFee != null ? ` • NPR ${Number(c.hostel.monthlyFee).toLocaleString('en-IN')}/mo` : ''}`
                      : 'Not available on campus'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-700 dark:text-slate-200">
                  Accreditations &amp; Rating
                </td>
                {data.map((c) => (
                  <td key={c.slug} className="p-4">
                    <div className="flex flex-wrap items-center gap-1.5 font-semibold">
                      <span>
                        {(c.reviewCount ?? 0) > 0
                          ? `${c.ratingAverage}/5 (${c.reviewCount} reviews)`
                          : 'No reviews yet'}
                      </span>
                      {highlights?.highestRatedSlug === c.slug && (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800">
                          Highest Rated
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                      {c.accreditations?.length ? c.accreditations.join(', ') : 'University Recognized'}
                    </div>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-700 dark:text-slate-200">
                  Campus Facilities
                </td>
                {data.map((c) => (
                  <td key={c.slug} className="p-4 text-xs text-slate-700 dark:text-slate-300">
                    {c.facilities.length > 0 ? c.facilities.join(', ') : 'Not listed'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-700 dark:text-slate-200">
                  Contact &amp; Action
                </td>
                {data.map((c) => (
                  <td key={c.slug} className="p-4 space-y-2">
                    {c.contactPhone && (
                      <div className="text-xs text-slate-600 dark:text-slate-300">
                        {c.contactPhone}
                      </div>
                    )}
                    {c.contactEmail && (
                      <div className="text-xs text-slate-500">{c.contactEmail}</div>
                    )}
                    {c.website && (
                      <a
                        href={/^https?:\/\//i.test(c.website) ? c.website : `https://${c.website}`}
                        target="_blank"
                        rel="noreferrer"
                        className="block text-xs text-blue-600 hover:underline"
                      >
                        Official Website
                      </a>
                    )}
                    <Link
                      href={`/colleges/${c.slug}`}
                      className="inline-flex rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
                    >
                      View College Profile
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

export default function CompareCollegesPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-slate-500">
          Loading college comparison...
        </div>
      }
    >
      <CompareCollegesContent />
    </Suspense>
  );
}
