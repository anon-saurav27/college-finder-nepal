'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, Building2, Search } from 'lucide-react';
import { API_BASE_URL } from '@/lib/api-data';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { PaginationBar } from '@/components/PaginationBar';

export interface UniProgramCardItem {
  id: string;
  name: string;
  code: string;
  slug: string;
  levelName: string;
  structureType: string;
  durationUnits: number;
  totalCreditHours: number;
  collegeCount?: number;
}

export interface UniCollegeCardItem {
  id: string;
  name: string;
  slug: string;
  logoUrl: string;
  bannerUrl: string;
  address: string;
  offeringCount: number;
}

const DEFAULT_LOGO =
  'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=300&q=80';
const DEFAULT_BANNER =
  'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=1400&q=80';

export function UniversityCatalogPaginated({
  universityId,
  universityName,
  initialPrograms,
  totalPrograms,
  initialColleges,
  totalColleges,
}: {
  universityId: string;
  universityName: string;
  initialPrograms: UniProgramCardItem[];
  totalPrograms: number;
  initialColleges: UniCollegeCardItem[];
  totalColleges: number;
}) {
  // Section 1: Programs & Syllabuses
  const [programs, setPrograms] = useState<UniProgramCardItem[]>(initialPrograms.slice(0, 6));
  const [progQ, setProgQ] = useState('');
  const [progLevel, setProgLevel] = useState('');
  const [progSort, setProgSort] = useState('college_desc');
  const [progPage, setProgPage] = useState(1);
  const [progLimit, setProgLimit] = useState(6);
  const [progMeta, setProgMeta] = useState({
    page: 1,
    limit: 6,
    total: totalPrograms,
    totalPages: Math.max(1, Math.ceil(totalPrograms / 6)),
  });
  const [progLoading, setProgLoading] = useState(false);

  const debouncedProgQ = useDebouncedValue(progQ, 200);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setProgLoading(true);

    const qs = new URLSearchParams();
    qs.set('universityId', universityId);
    qs.set('page', String(progPage));
    qs.set('limit', String(progLimit));
    if (debouncedProgQ.trim()) qs.set('q', debouncedProgQ.trim());
    if (progLevel) qs.set('level', progLevel);

    if (progSort === 'college_desc') {
      qs.set('sortBy', 'collegeCount');
      qs.set('sortOrder', 'desc');
    } else if (progSort === 'duration_asc') {
      qs.set('sortBy', 'durationYears');
      qs.set('sortOrder', 'asc');
    } else {
      qs.set('sortBy', 'name');
      qs.set('sortOrder', 'asc');
    }

    fetch(`${API_BASE_URL}/programs?${qs.toString()}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!active || !json?.data) return;
        setPrograms(
          json.data.map((p: any) => ({
            id: p.id,
            name: p.name,
            code: p.code,
            slug: p.slug,
            levelName: p.levelName || 'Bachelor',
            structureType: p.structureType || 'SEMESTER',
            durationUnits: p.durationUnits || 8,
            totalCreditHours: p.totalCreditHours || 120,
            collegeCount: typeof p.collegeCount === 'number' ? p.collegeCount : 0,
          })),
        );
        if (json.meta) setProgMeta(json.meta);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setProgLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [universityId, progPage, progLimit, debouncedProgQ, progLevel, progSort]);

  // Section 2: Affiliated Colleges
  const [colleges, setColleges] = useState<UniCollegeCardItem[]>(initialColleges.slice(0, 6));
  const [colQ, setColQ] = useState('');
  const [colCity, setColCity] = useState('');
  const [colSort, setColSort] = useState('offering_desc');
  const [colPage, setColPage] = useState(1);
  const [colLimit, setColLimit] = useState(6);
  const [colMeta, setColMeta] = useState({
    page: 1,
    limit: 6,
    total: totalColleges,
    totalPages: Math.max(1, Math.ceil(totalColleges / 6)),
  });
  const [colLoading, setColLoading] = useState(false);

  const debouncedColQ = useDebouncedValue(colQ, 200);
  const debouncedColCity = useDebouncedValue(colCity, 200);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setColLoading(true);

    const qs = new URLSearchParams();
    qs.set('universityId', universityId);
    qs.set('page', String(colPage));
    qs.set('limit', String(colLimit));
    if (debouncedColQ.trim()) qs.set('q', debouncedColQ.trim());
    if (debouncedColCity.trim()) qs.set('city', debouncedColCity.trim());

    if (colSort === 'offering_desc') {
      qs.set('sortBy', 'offeringCount');
      qs.set('sortOrder', 'desc');
    } else if (colSort === 'established_asc') {
      qs.set('sortBy', 'establishedYear');
      qs.set('sortOrder', 'asc');
    } else {
      qs.set('sortBy', 'name');
      qs.set('sortOrder', 'asc');
    }

    fetch(`${API_BASE_URL}/colleges?${qs.toString()}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!active || !json?.data) return;
        setColleges(
          json.data.map((c: any) => ({
            id: c.id,
            name: c.name,
            slug: c.slug,
            logoUrl: c.logoUrl || DEFAULT_LOGO,
            bannerUrl: c.bannerUrl || DEFAULT_BANNER,
            address: c.address || c.cityName || 'Nepal',
            offeringCount: typeof c.offeringCount === 'number' ? c.offeringCount : 0,
          })),
        );
        if (json.meta) setColMeta(json.meta);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setColLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [universityId, colPage, colLimit, debouncedColQ, debouncedColCity, colSort]);

  const scrollToEl = (id: string) => {
    if (typeof document !== 'undefined') {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="space-y-12">
      {/* University Owned Programs */}
      <section id="uni-programs" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-blue-600" />
            <h2 className="font-serif text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              Programs &amp; Syllabuses ({progMeta.total})
            </h2>
          </div>
          <Link
            href={`/programs?universityId=${encodeURIComponent(universityId)}`}
            className="text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
          >
            Open in Course Directory →
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="search"
              value={progQ}
              onChange={(e) => {
                setProgQ(e.target.value);
                setProgPage(1);
              }}
              placeholder="Search program name or code..."
              aria-label="Filter university programs"
              className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <select
            value={progLevel}
            onChange={(e) => {
              setProgLevel(e.target.value);
              setProgPage(1);
            }}
            aria-label="Filter by degree level"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="">All Levels</option>
            <option value="Bachelor">Bachelor</option>
            <option value="Master">Master</option>
            <option value="Diploma">Diploma</option>
            <option value="Certificate">Certificate</option>
          </select>
          <select
            value={progSort}
            onChange={(e) => {
              setProgSort(e.target.value);
              setProgPage(1);
            }}
            aria-label="Sort university programs"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="college_desc">Sort: Most Offering Colleges</option>
            <option value="name_asc">Sort: Name (A–Z)</option>
            <option value="duration_asc">Sort: Shortest Duration</option>
          </select>
        </div>

        {progLoading && programs.length === 0 ? (
          <p className="text-sm text-slate-500">Loading programs...</p>
        ) : programs.length === 0 ? (
          <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
            No programs matched your filter for {universityName}.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {programs.map((prog) => (
              <article
                key={prog.id}
                className="flex flex-col justify-between rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/80 transition hover:shadow-md dark:bg-slate-900 dark:ring-slate-800"
              >
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-blue-600">
                      {prog.levelName} • {prog.structureType}
                    </span>
                    <span className="tabular-nums text-slate-500">
                      {prog.durationUnits}{' '}
                      {prog.structureType === 'YEARLY' ? 'Years' : 'Semesters'} •{' '}
                      {prog.totalCreditHours} Cr
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-base font-bold text-slate-900 dark:text-white">
                    {prog.name} ({prog.code})
                  </h3>
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <span className="text-xs font-medium tabular-nums text-slate-500">
                    {typeof prog.collegeCount === 'number' && prog.collegeCount > 0
                      ? `${prog.collegeCount} Colleges Teaching`
                      : 'Official University Syllabus'}
                  </span>
                  <Link
                    href={`/programs/${prog.slug}`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline"
                  >
                    View Syllabus <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}

        <PaginationBar
          page={progMeta.page}
          totalPages={progMeta.totalPages}
          total={progMeta.total}
          limit={progLimit}
          pageSizeOptions={[6, 12, 24]}
          onPageChange={(next) => {
            setProgPage(next);
            scrollToEl('uni-programs');
          }}
          onLimitChange={(nextLim) => {
            setProgLimit(nextLim);
            setProgPage(1);
            scrollToEl('uni-programs');
          }}
        />
      </section>

      {/* Photo-Led Affiliated Colleges */}
      <section id="uni-colleges" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-blue-600" />
            <h2 className="font-serif text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              Colleges Affiliated to {universityName} ({colMeta.total})
            </h2>
          </div>
          <Link
            href={`/colleges?universityId=${encodeURIComponent(universityId)}`}
            className="text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
          >
            Open in College Directory →
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="search"
              value={colQ}
              onChange={(e) => {
                setColQ(e.target.value);
                setColPage(1);
              }}
              placeholder="Search affiliated college name..."
              aria-label="Filter affiliated colleges"
              className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <input
            type="search"
            value={colCity}
            onChange={(e) => {
              setColCity(e.target.value);
              setColPage(1);
            }}
            placeholder="City (e.g. Kathmandu, Pokhara)"
            aria-label="Filter affiliated colleges by city"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800"
          />
          <select
            value={colSort}
            onChange={(e) => {
              setColSort(e.target.value);
              setColPage(1);
            }}
            aria-label="Sort affiliated colleges"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="offering_desc">Sort: Most Courses</option>
            <option value="name_asc">Sort: Name (A–Z)</option>
            <option value="established_asc">Sort: Oldest Established</option>
          </select>
        </div>

        {colLoading && colleges.length === 0 ? (
          <p className="text-sm text-slate-500">Loading affiliated colleges...</p>
        ) : colleges.length === 0 ? (
          <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
            No affiliated colleges matched your filter.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {colleges.map((col) => (
              <Link key={col.id} href={`/colleges/${col.slug}`} className="group block">
                <article className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/80 transition hover:-translate-y-0.5 hover:shadow-md dark:bg-slate-900 dark:ring-slate-800">
                  <img
                    src={col.bannerUrl}
                    alt={`${col.name} campus`}
                    loading="lazy"
                    decoding="async"
                    width={640}
                    height={400}
                    className="aspect-[16/10] w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div className="flex items-center justify-between gap-3 p-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <img
                        src={col.logoUrl}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        width={36}
                        height={36}
                        className="h-9 w-9 shrink-0 rounded-xl object-cover ring-1 ring-slate-200"
                      />
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-bold text-slate-900 group-hover:text-blue-600 dark:text-white">
                          {col.name}
                        </h3>
                        <p className="truncate text-xs text-slate-500">{col.address}</p>
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-semibold tabular-nums text-blue-600">
                      {col.offeringCount} Courses
                    </span>
                  </div>
                </article>
              </Link>
            ))}
          </div>
        )}

        <PaginationBar
          page={colMeta.page}
          totalPages={colMeta.totalPages}
          total={colMeta.total}
          limit={colLimit}
          pageSizeOptions={[6, 12, 24]}
          onPageChange={(next) => {
            setColPage(next);
            scrollToEl('uni-colleges');
          }}
          onLimitChange={(nextLim) => {
            setColLimit(nextLim);
            setColPage(1);
            scrollToEl('uni-colleges');
          }}
        />
      </section>
    </div>
  );
}
