'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { LocateFixed } from 'lucide-react';
import type { LatLngTuple } from 'leaflet';
import type { CampusPin } from '@/components/InteractiveNepalMap';
import { AccreditationBadges } from '@/components/AccreditationBadges';
import { PaginationBar } from '@/components/PaginationBar';
import { API_BASE_URL } from '@/lib/api-data';
import { useDebouncedValue } from '@/lib/useDebouncedValue';

const CampusMap = dynamic(
  () => import('@/components/InteractiveNepalMap').then((m) => m.InteractiveNepalMap),
  {
    ssr: false,
    loading: () => <p className="panel">Loading map…</p>,
  },
);

function distanceKm([lat, lng]: LatLngTuple, campus: CampusPin) {
  const rad = Math.PI / 180;
  const a =
    Math.sin(((campus.latitude - lat) * rad) / 2) ** 2 +
    Math.cos(lat * rad) *
      Math.cos(campus.latitude * rad) *
      Math.sin(((campus.longitude - lng) * rad) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(a)));
}

function InteractiveMapContent() {
  const searchParams = useSearchParams();
  const initialCollegeSlug = (searchParams.get('college') || '').trim();
  const initialQ = searchParams.get('q') || '';

  const [campuses, setCampuses] = useState<CampusPin[]>([]);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState(initialQ);
  const [province, setProvince] = useState('');
  const [accreditation, setAccreditation] = useState('');
  const [hostelOnly, setHostelOnly] = useState(false);
  const [location, setLocation] = useState<LatLngTuple | null>(null);
  const [locationMessage, setLocationMessage] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [appliedCollegeDeepLink, setAppliedCollegeDeepLink] = useState('');

  const debouncedQuery = useDebouncedValue(query, 200);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoadState('loading');
      try {
        const qs = new URLSearchParams();
        const activeQ =
          debouncedQuery.trim() ||
          (initialCollegeSlug && appliedCollegeDeepLink !== initialCollegeSlug
            ? initialCollegeSlug.replace(/-/g, ' ')
            : '');
        if (activeQ) qs.set('q', activeQ);

        const url =
          API_BASE_URL + '/colleges/map' + (qs.toString() ? `?${qs.toString()}` : '');
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) throw new Error();
        const result = await response.json();
        if (!Array.isArray(result.data)) throw new Error();
        if (!controller.signal.aborted) {
          setCampuses(result.data);
          setLoadState('ready');
        }
      } catch {
        if (!controller.signal.aborted) setLoadState('failed');
      }
    }
    void load();
    return () => controller.abort();
  }, [attempt, debouncedQuery, initialCollegeSlug, appliedCollegeDeepLink]);

  const provinces = useMemo(
    () => [...new Set(campuses.map((c) => c.provinceName).filter(Boolean))].sort(),
    [campuses],
  );
  const accreditations = useMemo(
    () => [...new Set(campuses.flatMap((c) => c.accreditations))].sort(),
    [campuses],
  );
  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return campuses
      .filter(
        (c) =>
          (!province || c.provinceName === province) &&
          (!accreditation || c.accreditations.includes(accreditation)) &&
          (!hostelOnly || c.hasHostel) &&
          [c.name, c.address, c.cityName, c.universityName].some((value) =>
            value?.toLowerCase().includes(term),
          ),
      )
      .map((c) => ({ ...c, distanceKm: location ? distanceKm(location, c) : undefined }))
      .sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0) || a.name.localeCompare(b.name));
  }, [campuses, query, province, accreditation, hostelOnly, location]);

  useEffect(() => {
    if (!initialCollegeSlug || appliedCollegeDeepLink === initialCollegeSlug || campuses.length === 0) {
      return;
    }
    const matchIdx = filtered.findIndex(
      (c) => c.slug === initialCollegeSlug || c.id === initialCollegeSlug,
    );
    if (matchIdx >= 0) {
      setSelectedId(filtered[matchIdx].id);
      setPage(Math.floor(matchIdx / limit) + 1);
      setAppliedCollegeDeepLink(initialCollegeSlug);
    }
  }, [initialCollegeSlug, appliedCollegeDeepLink, campuses, filtered, limit]);

  const selectCampus = useCallback(
    (id: string) => {
      const index = filtered.findIndex((c) => c.id === id);
      if (index >= 0) {
        setSelectedId(id);
        setPage(Math.floor(index / limit) + 1);
      }
    },
    [filtered, limit],
  );

  function resetSelection() {
    setPage(1);
    setSelectedId(null);
  }

  function useLocation() {
    if (!navigator.geolocation) {
      setLocationMessage('Location is unavailable in this browser. Search for a city instead.');
      return;
    }
    setLocationMessage('Finding your location…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        resetSelection();
        setLocation([coords.latitude, coords.longitude]);
        setLocationMessage('Showing campuses nearest to you first.');
      },
      () =>
        setLocationMessage(
          'Could not access your location. You can still search by city or move the map.',
        ),
      { timeout: 10000 },
    );
  }

  const start = (page - 1) * limit;
  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-8 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl">Colleges near me — Map view</h1>
          <p className="mt-2 text-slate-600 dark:text-slate-300">
            Select a campus pin for its address, affiliation and courses.
          </p>
        </div>
        <button
          className="inline-flex items-center gap-2 rounded-xl bg-blue-800 px-4 py-2.5 font-semibold text-white hover:bg-blue-900"
          onClick={useLocation}
        >
          <LocateFixed size={18} /> Use my location
        </button>
      </div>
      {locationMessage && <p role="status">{locationMessage}</p>}
      <div className="panel grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto]">
        <label>
          Search campuses
          <input
            type="search"
            className="filter-input"
            placeholder="Campus, city or university"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              resetSelection();
            }}
          />
        </label>
        <label>
          Province
          <select
            className="filter-input"
            value={province}
            onChange={(e) => {
              setProvince(e.target.value);
              resetSelection();
            }}
          >
            <option value="">All provinces</option>
            {provinces.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
        <label>
          Accreditation
          <select
            className="filter-input"
            value={accreditation}
            onChange={(e) => {
              setAccreditation(e.target.value);
              resetSelection();
            }}
          >
            <option value="">All accreditations</option>
            {accreditations.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
        <label className="flex min-h-11 items-center gap-2">
          <input
            type="checkbox"
            checked={hostelOnly}
            onChange={(e) => {
              setHostelOnly(e.target.checked);
              resetSelection();
            }}
          />{' '}
          With hostel
        </label>
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="min-w-0 lg:col-start-2 lg:row-start-1">
          <CampusMap
            campuses={filtered}
            selectedId={selectedId}
            location={location}
            onSelect={selectCampus}
          />
        </div>
        <div
          className="space-y-3 lg:col-start-1 lg:row-start-1 lg:max-h-[540px] lg:overflow-y-auto lg:pr-2"
          aria-label="Mapped campuses"
        >
          {loadState === 'failed' ? (
            <p role="alert">
              Could not load campus locations.{' '}
              <button className="underline" onClick={() => setAttempt(attempt + 1)}>
                Retry
              </button>
            </p>
          ) : (
            <p role="status">
              {loadState === 'loading'
                ? 'Loading campuses…'
                : filtered.length
                  ? `${filtered.length} mapped campuses`
                  : 'No campuses match these filters.'}
            </p>
          )}
          {filtered.slice(start, start + limit).map((c) => (
            <article
              key={c.id}
              className={`panel space-y-2 ${selectedId === c.id ? 'ring-2 ring-blue-600' : ''}`}
            >
              <h2>
                <button
                  type="button"
                  aria-pressed={selectedId === c.id}
                  className="text-left text-lg font-semibold hover:underline"
                  onClick={() => selectCampus(c.id)}
                >
                  {c.name}
                </button>
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {[c.address, c.universityName].filter(Boolean).join(' · ')}
              </p>
              {c.distanceKm !== undefined && (
                <p className="text-sm font-semibold">{c.distanceKm.toFixed(1)} km away</p>
              )}
              <AccreditationBadges accreditations={c.accreditations} max={2} />
              <div className="flex flex-wrap justify-between gap-2 text-sm">
                <span>{c.offeringCount} courses</span>
                <Link
                  className="font-semibold text-blue-700 hover:underline dark:text-blue-300"
                  href={'/colleges/' + c.slug}
                >
                  Open campus
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
      <PaginationBar
        page={page}
        totalPages={Math.ceil(filtered.length / limit)}
        total={filtered.length}
        limit={limit}
        pageSizeOptions={[10, 20, 40]}
        onPageChange={setPage}
        onLimitChange={(size) => {
          setLimit(size);
          resetSelection();
        }}
      />
    </div>
  );
}

export default function InteractiveMapPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-slate-500">
          Loading campus map…
        </div>
      }
    >
      <InteractiveMapContent />
    </Suspense>
  );
}
