'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { BookOpen, Clock, MapPin, Search, X } from 'lucide-react';
import { API_BASE_URL, FALLBACK_PROGRAMS, formatNpr } from '@/lib/api-data';
import { AccreditationBadges } from '@/components/AccreditationBadges';
import { PaginationBar } from '@/components/PaginationBar';
import { useDebouncedValue } from '@/lib/useDebouncedValue';

function ProgramsDirectoryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [universityId, setUniversityId] = useState(searchParams.get('universityId') || '');
  const [level, setLevel] = useState(searchParams.get('level') || '');
  const [structureType, setStructureType] = useState(searchParams.get('structureType') || '');
  const [stream, setStream] = useState(searchParams.get('stream') || '');
  const [accreditation, setAccreditation] = useState(searchParams.get('accreditation') || '');
  const [sortOption, setSortOption] = useState(searchParams.get('sort') || 'college_desc');
  const [page, setPage] = useState(Math.max(1, Number(searchParams.get('page') || 1)));
  const [limit, setLimit] = useState(Math.min(36, Math.max(12, Number(searchParams.get('limit') || 12))));
  const debouncedQ = useDebouncedValue(q, 200);

  const [universities, setUniversities] = useState<any[]>([]);
  const [programs, setPrograms] = useState<any[]>([]);
  const [meta, setMeta] = useState({ page: 1, limit: 12, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch(`${API_BASE_URL}/universities?limit=100&sortBy=programCount&sortOrder=desc`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (Array.isArray(json?.data)) setUniversities(json.data);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setLoading(true);

    const qs = new URLSearchParams();
    qs.set('page', String(page));
    qs.set('limit', String(limit));
    if (debouncedQ.trim()) qs.set('q', debouncedQ.trim());
    if (universityId) qs.set('universityId', universityId);
    if (level) qs.set('level', level);
    if (structureType) qs.set('structureType', structureType);
    if (stream) qs.set('stream', stream);
    if (accreditation) qs.set('accreditation', accreditation);

    if (sortOption === 'college_desc') {
      qs.set('sortBy', 'collegeCount');
      qs.set('sortOrder', 'desc');
    } else if (sortOption === 'duration_asc') {
      qs.set('sortBy', 'durationYears');
      qs.set('sortOrder', 'asc');
    } else if (sortOption === 'credits_desc') {
      qs.set('sortBy', 'totalCreditHours');
      qs.set('sortOrder', 'desc');
    } else {
      qs.set('sortBy', 'name');
      qs.set('sortOrder', 'asc');
    }

    fetch(`${API_BASE_URL}/programs?${qs.toString()}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!active || !json?.data) return;
        setPrograms(json.data);
        if (json.meta) setMeta(json.meta);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [debouncedQ, universityId, level, structureType, stream, accreditation, sortOption, page, limit]);

  const clearAll = () => {
    setQ('');
    setUniversityId('');
    setLevel('');
    setStructureType('');
    setStream('');
    setAccreditation('');
    setSortOption('college_desc');
    setPage(1);
    router.replace('/programs', { scroll: false });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-slate-200 pb-6 dark:border-slate-800">
        <span className="text-xs font-semibold tabular-nums text-blue-700 dark:text-blue-400">
          {meta.total} Accredited Courses &amp; Curricula
        </span>
        <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
          Courses &amp; Degrees in Nepal
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
          Explore national degree programs across all Nepali universities by academic level, +2 stream eligibility, semester/yearly system, and accrediting council.
        </p>

        {/* Filter & Sort Panel */}
        <div className="mt-6 space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder="Search BSc CSIT, MBBS, BBA, BE Civil, BCA..."
                className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <select
              value={universityId}
              onChange={(e) => {
                setUniversityId(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">All Universities</option>
              {universities.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.programCount})
                </option>
              ))}
            </select>

            <select
              value={level}
              onChange={(e) => {
                setLevel(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">All Levels</option>
              <option value="Bachelor">Bachelor</option>
              <option value="Master">Master</option>
              <option value="Diploma">Diploma / PCL</option>
              <option value="MPhil">MPhil</option>
              <option value="PhD">PhD</option>
              <option value="Certificate">Certificate / +2</option>
            </select>

            <select
              value={stream}
              onChange={(e) => {
                setStream(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">All +2 Streams</option>
              <option value="Science">Science</option>
              <option value="Management">Management</option>
              <option value="Humanities">Humanities</option>
              <option value="Education">Education</option>
              <option value="Diploma">Diploma / SEE</option>
            </select>

            <select
              value={accreditation}
              onChange={(e) => {
                setAccreditation(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">All Councils</option>
              <option value="UGC Nepal">UGC Nepal</option>
              <option value="NEC">NEC (Engineering)</option>
              <option value="NMC">NMC (Medical)</option>
              <option value="Nepal Nursing Council">Nepal Nursing Council</option>
              <option value="Nepal Bar Council">Nepal Bar Council</option>
              <option value="CTEVT">CTEVT</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={structureType}
                onChange={(e) => {
                  setStructureType(e.target.value);
                  setPage(1);
                }}
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="">Yearly &amp; Semester Systems</option>
                <option value="SEMESTER">Semester System</option>
                <option value="YEARLY">Yearly System</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={sortOption}
                onChange={(e) => {
                  setSortOption(e.target.value);
                  setPage(1);
                }}
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="college_desc">Sort: Most Offering Colleges</option>
                <option value="name_asc">Sort: Course Name (A–Z)</option>
                <option value="duration_asc">Sort: Duration (Shortest First)</option>
                <option value="credits_desc">Sort: Credit Hours</option>
              </select>
              <button
                type="button"
                onClick={clearAll}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                <X className="h-3.5 w-3.5" /> Reset
              </button>
            </div>
          </div>
        </div>
      </div>

      {loading && programs.length === 0 ? (
        <p className="mt-8 text-sm text-slate-500">Loading courses...</p>
      ) : programs.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          No courses match these filters. Try adjusting level, stream, or university.
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {programs.map((prog: any) => (
            <article
              key={prog.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-semibold text-blue-700 dark:bg-slate-800 dark:text-blue-300">
                    {prog.levelName} • {prog.structureType}
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium tabular-nums text-slate-500">
                    <Clock className="h-3.5 w-3.5" />
                    {prog.durationYears} Yrs
                  </span>
                </div>

                <Link href={`/programs/${prog.slug}`} className="mt-2.5 block">
                  <h2 className="text-base font-bold text-slate-900 hover:text-blue-700 dark:text-white dark:group-hover:text-blue-400">
                    {prog.name} ({prog.code})
                  </h2>
                </Link>
                <p className="mt-1 text-xs font-medium text-slate-500">
                  {prog.universityName}
                </p>
                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {prog.description}
                </p>

                <div className="mt-3">
                  <AccreditationBadges accreditationBody={prog.accreditationBody} max={2} />
                </div>

                {Array.isArray(prog.sampleColleges) && prog.sampleColleges.length > 0 && (
                  <div className="mt-3.5 rounded-xl border border-slate-100 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        {prog.sampleColleges[0]?.isDirectOffering
                          ? 'Colleges Teaching This Course'
                          : 'Affiliated Campuses'}
                      </span>
                      {prog.collegeCount > 3 && (
                        <Link
                          href={`/programs/${prog.slug}#available-colleges`}
                          className="text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
                        >
                          +{prog.collegeCount - 3} more
                        </Link>
                      )}
                    </div>
                    <ul className="mt-2 space-y-1.5">
                      {prog.sampleColleges.slice(0, 3).map((col: any) => (
                        <li key={col.collegeId}>
                          <Link
                            href={col.offeringId ? `/offerings/${col.offeringId}` : `/colleges/${col.collegeSlug}`}
                            className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 text-xs shadow-sm ring-1 ring-slate-200/70 transition hover:ring-blue-300 dark:bg-slate-900 dark:ring-slate-700"
                          >
                            <span className="flex min-w-0 items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                              <MapPin className="h-3 w-3 shrink-0 text-blue-600" />
                              <span className="truncate">{col.collegeName}</span>
                            </span>
                            <span className="shrink-0 text-xs font-medium tabular-nums text-slate-500">
                              {col.totalEstimatedFee && col.totalEstimatedFee > 0
                                ? formatNpr(col.totalEstimatedFee)
                                : col.cityName}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs dark:border-slate-800">
                <Link
                  href={`/programs/${prog.slug}`}
                  className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-blue-700 dark:text-slate-300"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>Details &amp; Syllabus</span>
                </Link>
                <Link
                  href={`/search?q=${encodeURIComponent(prog.code || prog.name)}`}
                  className="font-semibold tabular-nums text-blue-700 underline-offset-4 hover:underline dark:text-blue-400"
                >
                  {prog.collegeCount > 0 ? `${prog.collegeCount} Colleges` : 'Find Colleges'}
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}

      <PaginationBar
        page={meta.page}
        totalPages={meta.totalPages}
        total={meta.total}
        limit={limit}
        onPageChange={(next) => setPage(next)}
        onLimitChange={(nextLim) => {
          setLimit(nextLim);
          setPage(1);
        }}
      />
    </div>
  );
}

export default function ProgramsDirectoryPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-slate-500">
          Loading courses directory...
        </div>
      }
    >
      <ProgramsDirectoryContent />
    </Suspense>
  );
}
