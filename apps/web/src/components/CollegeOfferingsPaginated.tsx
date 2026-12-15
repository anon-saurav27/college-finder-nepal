'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Search } from 'lucide-react';
import { OfferingItem, formatNpr } from '@/lib/api-data';
import { PaginationBar } from '@/components/PaginationBar';

export function CollegeOfferingsPaginated({ offerings }: { offerings: OfferingItem[] }) {
  const [q, setQ] = useState('');
  const [level, setLevel] = useState('');
  const [sortOption, setSortOption] = useState('name_asc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(6);

  const levels = useMemo(
    () => Array.from(new Set(offerings.map((o) => o.program.levelName).filter(Boolean))).sort(),
    [offerings],
  );

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let list = offerings.filter((o) => {
      if (level && o.program.levelName !== level) return false;
      if (needle) {
        const hay = `${o.program.name} ${o.program.code} ${o.program.levelName}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });

    list = list.slice().sort((a, b) => {
      if (sortOption === 'fee_asc') {
        const feeA =
          a.feeStructure.totalEstimatedFee > 0
            ? a.feeStructure.totalEstimatedFee
            : Number.MAX_SAFE_INTEGER;
        const feeB =
          b.feeStructure.totalEstimatedFee > 0
            ? b.feeStructure.totalEstimatedFee
            : Number.MAX_SAFE_INTEGER;
        if (feeA !== feeB) return feeA - feeB;
      } else if (sortOption === 'seats_desc') {
        const diff = (b.seats || 0) - (a.seats || 0);
        if (diff !== 0) return diff;
      }
      return a.program.name.localeCompare(b.program.name);
    });

    return list;
  }, [offerings, q, level, sortOption]);

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * limit, safePage * limit);

  return (
    <section id="college-courses" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
          Courses Offered ({total})
        </h2>
      </div>

      {offerings.length > 4 && (
        <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search course name or code..."
              aria-label="Filter courses offered"
              className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <select
            value={level}
            onChange={(e) => {
              setLevel(e.target.value);
              setPage(1);
            }}
            aria-label="Filter courses by level"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="">All Levels</option>
            {levels.map((lvl) => (
              <option key={lvl} value={lvl}>
                {lvl}
              </option>
            ))}
          </select>
          <select
            value={sortOption}
            onChange={(e) => {
              setSortOption(e.target.value);
              setPage(1);
            }}
            aria-label="Sort courses offered"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="name_asc">Sort: Course Name (A–Z)</option>
            <option value="fee_asc">Sort: Lowest Fee First</option>
            <option value="seats_desc">Sort: Most Seats</option>
          </select>
        </div>
      )}

      {pageItems.length === 0 ? (
        <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          No courses matched your filter.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {pageItems.map((off) => (
            <article
              key={off.id}
              className="flex flex-col justify-between rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200/80 transition hover:shadow-md dark:bg-slate-900 dark:ring-slate-800"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-blue-700 dark:text-blue-400">
                    {off.program.levelName} • {off.program.structureType}
                  </span>
                  <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                    {off.feeStructure.totalEstimatedFee > 0
                      ? formatNpr(off.feeStructure.totalEstimatedFee)
                      : 'Contact Campus'}
                  </span>
                </div>
                <h3 className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">
                  {off.program.name}
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  {off.program.durationYears} years ? {off.seats} Seats • Intake: {off.intakeMonths.join(', ')}
                </p>
                {off.eligibility && <p className="mt-3 text-sm">Eligibility: {off.eligibility}</p>}
                {off.admissionRequirements && <p className="mt-1 text-sm">Admission: {off.admissionRequirements}</p>}
                {!!off.scholarships.length && <p className="mt-1 text-sm">Scholarships: {off.scholarships.map(s => s.title).join(', ')}</p>}
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5 dark:border-slate-800">
                <Link
                  href={`/programs/${off.program.slug}`}
                  className="text-xs font-semibold text-slate-600 hover:text-blue-600 dark:text-slate-400"
                >
                  View Syllabus
                </Link>
                <Link
                  href={`/offerings/${off.id}`}
                  className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
                >
                  <span>Details &amp; Apply Here</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}

      {(total > limit || safePage > 1) && (
        <PaginationBar
          page={safePage}
          totalPages={totalPages}
          total={total}
          limit={limit}
          pageSizeOptions={[6, 12, 24]}
          onPageChange={(next) => {
            setPage(next);
            if (typeof document !== 'undefined') {
              document.getElementById('college-courses')?.scrollIntoView({ behavior: 'smooth' });
            }
          }}
          onLimitChange={(nextLim) => {
            setLimit(nextLim);
            setPage(1);
          }}
        />
      )}
    </section>
  );
}
