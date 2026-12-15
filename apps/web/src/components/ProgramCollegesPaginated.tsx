'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { MapPin, Search } from 'lucide-react';
import { API_BASE_URL, formatNpr } from '@/lib/api-data';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { PaginationBar } from '@/components/PaginationBar';

export interface ProgramCollegeCardItem {
  offeringId: string | null;
  collegeId: string;
  collegeName: string;
  collegeSlug: string;
  cityName: string;
  provinceName: string;
  address: string;
  bannerUrl: string | null;
  seats?: number | null;
  totalEstimatedFee?: number | null;
  hasScholarship?: boolean;
}

export function ProgramCollegesPaginated({
  programSlug,
  programName,
  programCode,
  universityName,
  initialOfferingColleges,
  initialAffiliatedColleges,
}: {
  programSlug: string;
  programName: string;
  programCode: string;
  universityName: string;
  initialOfferingColleges: ProgramCollegeCardItem[];
  initialAffiliatedColleges: ProgramCollegeCardItem[];
}) {
  const initialMode: 'direct' | 'affiliated' =
    initialOfferingColleges.length > 0 ? 'direct' : 'affiliated';
  const initialSource =
    initialMode === 'direct' ? initialOfferingColleges : initialAffiliatedColleges;

  const [mode, setMode] = useState<'direct' | 'affiliated'>(initialMode);
  const [items, setItems] = useState<ProgramCollegeCardItem[]>(initialSource.slice(0, 6));
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(6);
  const [q, setQ] = useState('');
  const [sortOption, setSortOption] = useState('name_asc');
  const [meta, setMeta] = useState({
    page: 1,
    limit: 6,
    total: initialSource.length,
    totalPages: Math.max(1, Math.ceil(initialSource.length / 6)),
  });
  const [loading, setLoading] = useState(false);

  const debouncedQ = useDebouncedValue(q, 200);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setLoading(true);

    const qs = new URLSearchParams();
    qs.set('page', String(page));
    qs.set('limit', String(limit));
    if (debouncedQ.trim()) qs.set('q', debouncedQ.trim());

    if (sortOption === 'fee_asc') {
      qs.set('sortBy', 'fee');
      qs.set('sortOrder', 'asc');
    } else if (sortOption === 'seats_desc') {
      qs.set('sortBy', 'seats');
      qs.set('sortOrder', 'desc');
    } else {
      qs.set('sortBy', 'name');
      qs.set('sortOrder', 'asc');
    }

    fetch(
      `${API_BASE_URL}/programs/${encodeURIComponent(programSlug)}/colleges?${qs.toString()}`,
      { signal: controller.signal },
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!active || !json?.data) return;
        if (json.mode === 'direct' || json.mode === 'affiliated') {
          setMode(json.mode);
        }
        setItems(json.data);
        if (json.meta) setMeta(json.meta);
      })
      .catch(() => {
        // Offline client-side pagination fallback over initialSource
        if (!active || controller.signal.aborted) return;
        const needle = debouncedQ.trim().toLowerCase();
        const filtered = needle
          ? initialSource.filter((c) =>
              `${c.collegeName} ${c.cityName} ${c.address}`.toLowerCase().includes(needle),
            )
          : initialSource;
        const total = filtered.length;
        const totalPages = Math.max(1, Math.ceil(total / limit));
        const safePage = Math.min(page, totalPages);
        setItems(filtered.slice((safePage - 1) * limit, safePage * limit));
        setMeta({ page: safePage, limit, total, totalPages });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [programSlug, page, limit, debouncedQ, sortOption, initialSource]);

  const scrollToSection = () => {
    if (typeof document !== 'undefined') {
      document.getElementById('available-colleges')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <section id="available-colleges" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-slate-900 dark:text-white">
            {mode === 'direct'
              ? `Colleges Teaching ${programName} (${meta.total})`
              : `Affiliated Colleges Under ${universityName} (${meta.total})`}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {mode === 'direct'
              ? 'Verified Nepali campuses offering this degree with seat intake and estimated fees'
              : `Contact affiliated campuses to confirm ${programCode} intake seats and admissions schedule`}
          </p>
        </div>
        <Link
          href={`/search?q=${encodeURIComponent(programCode || programName)}`}
          className="text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
        >
          Filter all campuses →
        </Link>
      </div>

      {/* Inline Search & Sort Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Search college name or city (e.g. Kathmandu, Pokhara)..."
            aria-label="Filter offering colleges"
            className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
        <select
          value={sortOption}
          onChange={(e) => {
            setSortOption(e.target.value);
            setPage(1);
          }}
          aria-label="Sort offering colleges"
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="name_asc">Sort: College Name (A–Z)</option>
          {mode === 'direct' && <option value="fee_asc">Sort: Lowest Fee First</option>}
          {mode === 'direct' && <option value="seats_desc">Sort: Most Seats</option>}
        </select>
      </div>

      {loading && items.length === 0 ? (
        <p className="py-6 text-sm text-slate-500">Loading colleges...</p>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          No colleges matched your filter for {programName}.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((col) => (
            <div
              key={col.offeringId || col.collegeId}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <img
                  src={
                    col.bannerUrl ||
                    'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=400&q=80'
                  }
                  alt={col.collegeName}
                  loading="lazy"
                  decoding="async"
                  width={96}
                  height={72}
                  className="h-16 w-24 shrink-0 rounded-xl object-cover"
                />
                <div className="min-w-0">
                  <Link
                    href={`/colleges/${col.collegeSlug}`}
                    className="block truncate font-bold text-slate-900 hover:text-blue-700 dark:text-white dark:hover:text-blue-400"
                  >
                    {col.collegeName}
                  </Link>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                    <MapPin className="h-3 w-3 shrink-0 text-blue-600" />
                    <span className="truncate">{col.address}</span>
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                    {mode === 'direct' ? (
                      <>
                        <span className="font-semibold tabular-nums text-blue-700 dark:text-blue-400">
                          {col.totalEstimatedFee && col.totalEstimatedFee > 0
                            ? formatNpr(col.totalEstimatedFee)
                            : 'Contact Campus for Fee'}
                        </span>
                        {typeof col.seats === 'number' && col.seats > 0 && (
                          <span className="tabular-nums text-slate-500">• {col.seats} Seats</span>
                        )}
                        {col.hasScholarship && (
                          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                            Scholarship
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="text-slate-500">Affiliated Campus ({col.cityName})</span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Link
                  href={`/colleges/${col.collegeSlug}`}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  Campus
                </Link>
                {col.offeringId && (
                  <Link
                    href={`/offerings/${col.offeringId}`}
                    className="rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-600"
                  >
                    View &amp; Apply
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <PaginationBar
        page={meta.page}
        totalPages={meta.totalPages}
        total={meta.total}
        limit={limit}
        pageSizeOptions={[6, 12, 24]}
        onPageChange={(next) => {
          setPage(next);
          scrollToSection();
        }}
        onLimitChange={(nextLim) => {
          setLimit(nextLim);
          setPage(1);
          scrollToSection();
        }}
      />
    </section>
  );
}
