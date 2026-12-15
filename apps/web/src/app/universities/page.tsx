'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { MapPin, Search, X } from 'lucide-react';
import {
  API_BASE_URL,
  FALLBACK_UNIVERSITIES,
  UniversityItem,
  normalizeUniversity,
} from '@/lib/api-data';
import { PaginationBar } from '@/components/PaginationBar';
import { useDebouncedValue } from '@/lib/useDebouncedValue';

function UniversitiesDirectoryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [city, setCity] = useState(searchParams.get('city') || '');
  const [sortOption, setSortOption] = useState(searchParams.get('sort') || 'colleges_desc');
  const [page, setPage] = useState(Math.max(1, Number(searchParams.get('page') || 1)));
  const [limit, setLimit] = useState(Math.min(36, Math.max(12, Number(searchParams.get('limit') || 12))));
  const debouncedQ = useDebouncedValue(q, 200);

  const [items, setItems] = useState<UniversityItem[]>([]);
  const [meta, setMeta] = useState({
    page: 1,
    limit: 12,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setLoading(true);

    const qs = new URLSearchParams();
    qs.set('page', String(page));
    qs.set('limit', String(limit));
    if (debouncedQ.trim()) qs.set('q', debouncedQ.trim());
    if (city) qs.set('city', city);

    if (sortOption === 'colleges_desc') {
      qs.set('sortBy', 'collegeCount');
      qs.set('sortOrder', 'desc');
    } else if (sortOption === 'programs_desc') {
      qs.set('sortBy', 'programCount');
      qs.set('sortOrder', 'desc');
    } else if (sortOption === 'established_asc') {
      qs.set('sortBy', 'establishedYear');
      qs.set('sortOrder', 'asc');
    } else {
      qs.set('sortBy', 'name');
      qs.set('sortOrder', 'asc');
    }

    fetch(`${API_BASE_URL}/universities?${qs.toString()}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!active || !json?.data) return;
        setItems(json.data.map(normalizeUniversity));
        if (json.meta) setMeta(json.meta);
      })
      .catch(() => {
        // Offline or aborted
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [debouncedQ, city, sortOption, page, limit]);

  const syncUrl = (nextPage = 1, nextLimit = limit) => {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (city) params.set('city', city);
    if (sortOption !== 'colleges_desc') params.set('sort', sortOption);
    if (nextPage > 1) params.set('page', String(nextPage));
    if (nextLimit !== 12) params.set('limit', String(nextLimit));
    const suffix = params.toString();
    router.replace(suffix ? `/universities?${suffix}` : '/universities', { scroll: false });
  };

  const resetAll = () => {
    setQ('');
    setCity('');
    setSortOption('colleges_desc');
    setPage(1);
    router.replace('/universities', { scroll: false });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-slate-200 pb-6 dark:border-slate-800">
        <span className="text-xs font-semibold tabular-nums text-blue-700 dark:text-blue-400">
          {meta.total} Universities &amp; International Affiliations
        </span>
        <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
          Universities in Nepal
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
          Search, filter, and browse national universities, medical academies, and international partner boards with courses and affiliated colleges.
        </p>

        {/* Search, Filter & Sort Controls */}
        <div className="mt-6 grid grid-cols-1 gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
          <div className="relative lg:col-span-5">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search university name (Tribhuvan, Pokhara, Coventry...)"
              className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <select
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
              setPage(1);
              syncUrl(1);
            }}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 lg:col-span-3"
          >
            <option value="">All Locations / Cities</option>
            <option value="Kathmandu">Kathmandu / Valley</option>
            <option value="Pokhara">Pokhara (Gandaki)</option>
            <option value="Dhulikhel">Dhulikhel (Kavre)</option>
            <option value="Biratnagar">Biratnagar (Koshi)</option>
            <option value="Bharatpur">Bharatpur / Chitwan</option>
            <option value="Dharan">Dharan (Sunsari)</option>
            <option value="Lumbini">Lumbini / Rupandehi</option>
            <option value="Janakpur">Janakpur (Madhesh)</option>
            <option value="Surkhet">Surkhet / Birendranagar</option>
            <option value="Mahendranagar">Mahendranagar / Far-West</option>
          </select>

          <select
            value={sortOption}
            onChange={(e) => {
              setSortOption(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 lg:col-span-3"
          >
            <option value="colleges_desc">Sort: Most Colleges</option>
            <option value="programs_desc">Sort: Most Courses</option>
            <option value="name_asc">Sort: Name (A–Z)</option>
            <option value="established_asc">Sort: Oldest Established</option>
          </select>

          <button
            type="button"
            onClick={resetAll}
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 lg:col-span-1"
          >
            <X className="h-3.5 w-3.5" /> Clear
          </button>
        </div>
      </div>

      {loading && items.length === 0 ? (
        <p className="mt-8 text-sm text-slate-500">Loading universities...</p>
      ) : items.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          No universities match your current search or location filter.
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {items.map((uni) => (
            <Link key={uni.id} href={`/universities/${uni.slug}`} className="group block">
              <article className="flex h-full flex-col justify-between overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/80 transition hover:-translate-y-0.5 hover:shadow-md dark:bg-slate-900 dark:ring-slate-800">
                <div className="relative overflow-hidden">
                  <img
                    src={uni.bannerUrl}
                    alt={`${uni.name} campus cover`}
                    loading="lazy"
                    width={640}
                    height={400}
                    className="aspect-[16/10] w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent" />
                  <span className="absolute bottom-3 left-3 rounded-full bg-white/95 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-slate-900 backdrop-blur-sm">
                    Est. {uni.establishedYear}
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-center gap-3">
                      <img
                        src={uni.logoUrl}
                        alt=""
                        loading="lazy"
                        width={40}
                        height={40}
                        className="h-10 w-10 shrink-0 rounded-xl object-cover ring-1 ring-slate-200 dark:ring-slate-700"
                      />
                      <div className="min-w-0">
                        <h2 className="truncate text-base font-bold text-slate-900 group-hover:text-blue-700 dark:text-white dark:group-hover:text-blue-400">
                          {uni.name}
                        </h2>
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                          <span className="truncate">{uni.address}</span>
                        </p>
                      </div>
                    </div>
                    <p className="mt-3 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
                      {uni.description}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-semibold dark:border-slate-800">
                    <span className="tabular-nums text-slate-600 dark:text-slate-400">
                      {uni.programCount} Courses • {uni.collegeCount} Colleges
                    </span>
                    <span className="text-blue-700 underline-offset-4 group-hover:underline dark:text-blue-400">
                      Explore
                    </span>
                  </div>
                </div>
              </article>
            </Link>
          ))}
        </div>
      )}

      <PaginationBar
        page={meta.page}
        totalPages={meta.totalPages}
        total={meta.total}
        limit={limit}
        onPageChange={(next) => {
          setPage(next);
          syncUrl(next);
        }}
        onLimitChange={(nextLim) => {
          setLimit(nextLim);
          setPage(1);
          syncUrl(1, nextLim);
        }}
      />
    </div>
  );
}

export default function UniversitiesDirectoryPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-slate-500">
          Loading universities directory...
        </div>
      }
    >
      <UniversitiesDirectoryContent />
    </Suspense>
  );
}
