'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { MapPin, Search, Star, X } from 'lucide-react';
import { getDistrictsForProvince } from '@collegenepal/shared';
import { API_BASE_URL } from '@/lib/api-data';
import { CollegeActions } from '@/components/CollegeLibrary';
import { AccreditationBadges } from '@/components/AccreditationBadges';
import { DistrictSelect } from '@/components/DistrictSelect';
import { PaginationBar } from '@/components/PaginationBar';
import { useDebouncedValue } from '@/lib/useDebouncedValue';

function CollegesDirectoryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [universityId, setUniversityId] = useState(searchParams.get('universityId') || '');
  const [province, setProvince] = useState(searchParams.get('province') || '');
  const [district, setDistrict] = useState(searchParams.get('district') || '');
  const [city, setCity] = useState(searchParams.get('city') || '');
  const [accreditation, setAccreditation] = useState(searchParams.get('accreditation') || '');
  const [maxBudget, setMaxBudget] = useState(searchParams.get('maxBudget') || '');
  const [hostelOnly, setHostelOnly] = useState(searchParams.get('hostelAvailable') === 'true');
  const [scholarshipOnly, setScholarshipOnly] = useState(
    searchParams.get('scholarshipAvailable') === 'true',
  );
  const [sortOption, setSortOption] = useState(searchParams.get('sort') || 'offering_desc');
  const [page, setPage] = useState(Math.max(1, Number(searchParams.get('page') || 1)));
  const [limit, setLimit] = useState(Math.min(36, Math.max(12, Number(searchParams.get('limit') || 12))));
  const debouncedQ = useDebouncedValue(q, 200);

  const [universities, setUniversities] = useState<any[]>([]);
  const [colleges, setColleges] = useState<any[]>([]);
  const [locations, setLocations] = useState<{name:string;districts:{id:string;name:string;cities:{name:string}[]}[]}[]>([]);
  const [levels, setLevels] = useState<{name:string}[]>([]);
  const [extra, setExtra] = useState(() => Object.fromEntries(['districtId','course','level','institutionType','minFee','maxFee'].map(k => [k, searchParams.get(k) || ''])));
  const [loadError, setLoadError] = useState('');
  const [attempt, retry] = useState(0);
  const updateFilter = (k:string, v:string) => { setExtra(prev => ({...prev,[k]:v})); setPage(1); };
  const districts = locations.filter(p => !province || p.name.includes(province)).flatMap(p => p.districts);
  const cities = [...new Set(districts.filter(d => !extra.districtId || d.id === extra.districtId).flatMap(d => d.cities.map(c => c.name)))].sort();
  useEffect(() => {
    fetch(API_BASE_URL + '/colleges/locations').then(r => r.json()).then(v => Array.isArray(v) && setLocations(v)).catch(() => {});
    fetch(API_BASE_URL + '/programs/levels').then(r => r.json()).then(v => Array.isArray(v) && setLevels(v)).catch(() => {});
  }, []);
  const [meta, setMeta] = useState({ page: 1, limit: 12, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_BASE_URL}/universities?limit=100&sortBy=collegeCount&sortOrder=desc`)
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
    setLoadError('');

    const qs = new URLSearchParams();
    Object.entries(extra).forEach(([k,v]) => { if (v) qs.set(k,v); });
    qs.set('page', String(page));
    qs.set('limit', String(limit));
    if (debouncedQ.trim()) qs.set('q', debouncedQ.trim());
    if (universityId) qs.set('universityId', universityId);
    if (province) qs.set('province', province);
    if (district) qs.set('district', district);
    if (city) qs.set('city', city);
    if (accreditation) qs.set('accreditation', accreditation);
    if (maxBudget) qs.set('maxBudget', maxBudget);
    if (hostelOnly) qs.set('hostelAvailable', 'true');
    if (scholarshipOnly) qs.set('scholarshipAvailable', 'true');

    if (sortOption === 'offering_desc') {
      qs.set('sortBy', 'offeringCount');
      qs.set('sortOrder', 'desc');
    } else if (sortOption === 'established_asc') {
      qs.set('sortBy', 'establishedYear');
      qs.set('sortOrder', 'asc');
    } else {
      qs.set('sortBy', 'name');
      qs.set('sortOrder', 'asc');
    }

    const url = new URLSearchParams(qs);
    url.delete('sortBy'); url.delete('sortOrder');
    if (sortOption !== 'offering_desc') url.set('sort', sortOption);
    window.history.replaceState(null, '', '/colleges?' + url);
    fetch(`${API_BASE_URL}/colleges?${qs.toString()}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!active) return;
        if (!Array.isArray(json?.data)) throw Error();
        setColleges(json.data);
        if (json.meta) setMeta(json.meta);
      })
      .catch(() => { if (active) { setColleges([]); setLoadError('Could not load these colleges. Check your filters or retry.'); } })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [debouncedQ, universityId, province, district, city, accreditation, maxBudget, hostelOnly, scholarshipOnly, sortOption, page, limit, extra, attempt]);

  const clearAll = () => {
    setExtra({districtId:'',course:'',level:'',institutionType:'',minFee:'',maxFee:''});
    setQ('');
    setUniversityId('');
    setProvince('');
    setDistrict('');
    setCity('');
    setAccreditation('');
    setMaxBudget('');
    setHostelOnly(false);
    setScholarshipOnly(false);
    setSortOption('offering_desc');
    setPage(1);
    router.replace('/colleges', { scroll: false });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-slate-200 pb-6 dark:border-slate-800">
        <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
          Colleges in Nepal
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
          Find a campus by location, affiliation or program. Save your shortlist and compare up to four colleges.
        </p>

        {/* Multi-Facet Filter Bar */}
        <div className="mt-6 space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                aria-label="Search colleges" placeholder="College name or city"
                className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <select
              aria-label="University affiliation" value={universityId}
              onChange={(e) => {
                setUniversityId(e.target.value);
                setPage(1);
              }}
              className="min-w-0 rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">All Universities</option>
              {universities.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.collegeCount})
                </option>
              ))}
            </select>

            <select
              aria-label="Province" value={province}
              onChange={(e) => {
                const nextProv = e.target.value;
                setProvince(nextProv);
                setCity('');
                updateFilter('districtId', '');
                if (
                  district &&
                  !getDistrictsForProvince(nextProv).some(
                    (d) => d.district.toLowerCase() === district.toLowerCase(),
                  )
                ) {
                  setDistrict('');
                }
                setPage(1);
              }}
              className="min-w-0 rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">All Provinces</option>
              {locations.map(p => <option key={p.name}>{p.name}</option>)}
            </select>

            <select
              aria-label="Max Budget (NPR)"
              value={maxBudget}
              onChange={(e) => {
                setMaxBudget(e.target.value);
                setPage(1);
              }}
              className="min-w-0 rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">Any Budget (NPR)</option>
              <option value="350000">Under NPR 3,50,000</option>
              <option value="600000">Under NPR 6,00,000</option>
              <option value="900000">Under NPR 9,00,000</option>
              <option value="1200000">Under NPR 12,00,000</option>
              <option value="1500000">Under NPR 15,00,000</option>
            </select>
          </div>

          <details className="text-sm" open={Boolean(district || city || accreditation || hostelOnly || scholarshipOnly || Object.values(extra).some(Boolean)) || undefined}>
            <summary className="cursor-pointer font-semibold text-blue-700 dark:text-blue-300">More filters</summary>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <div>
                <span className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                  District
                </span>
                <DistrictSelect
                  province={province}
                  value={district}
                  onChange={(d) => {
                    setDistrict(d);
                    updateFilter('districtId', '');
                    setCity('');
                    setPage(1);
                  }}
                  className="mt-1"
                />
              </div>
              <label>
                City
                <select className="filter-input" value={city} onChange={event => {
                  setCity(event.target.value);
                  setDistrict('');
                  setPage(1);
                }}>
                  <option value="">All cities</option>
                  {cities.map(name => <option key={name}>{name}</option>)}
                </select>
              </label>
              <label>Course<input className="filter-input" value={extra.course} onChange={e => updateFilter('course',e.target.value)} placeholder="Name or code"/></label>
              <label>Degree level<select className="filter-input" value={extra.level} onChange={e => updateFilter('level',e.target.value)}><option value="">All levels</option>{levels.map(l => <option key={l.name}>{l.name}</option>)}</select></label>
              <label>Institution type<select className="filter-input" value={extra.institutionType} onChange={e => updateFilter('institutionType',e.target.value)}><option value="">All types</option>{['Public','Private','Community'].map(t => <option key={t}>{t}</option>)}</select></label>
              {(['minFee','maxFee'] as const).map(k => <label key={k}>{k === 'minFee' ? 'Minimum' : 'Maximum'} sourced fee (NPR)<input className="filter-input" type="number" min="0" value={extra[k]} onChange={e => updateFilter(k,e.target.value)}/></label>)}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
              <select
                aria-label="Accreditation" value={accreditation}
                onChange={(e) => {
                  setAccreditation(e.target.value);
                  setPage(1);
                }}
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="">All Accreditations</option>
                <option value="UGC Nepal">UGC Nepal</option>
                <option value="NEC">NEC (Engineering)</option>
                <option value="NMC">NMC (Medical)</option>
                <option value="Nepal Nursing Council">Nepal Nursing Council</option>
                <option value="CTEVT">CTEVT</option>
                <option value="TU Constituent">TU Constituent</option>
              </select>

              <label className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={hostelOnly}
                  onChange={(e) => {
                    setHostelOnly(e.target.checked);
                    setPage(1);
                  }}
                  className="rounded accent-blue-700"
                />
                <span>Hostel Available</span>
              </label>

              <label className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={scholarshipOnly}
                  onChange={(e) => {
                    setScholarshipOnly(e.target.checked);
                    setPage(1);
                  }}
                  className="rounded accent-blue-700"
                />
                <span>Scholarships</span>
              </label>
            </div>

          </details>
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-sm dark:border-slate-800">
              <select
                aria-label="Sort colleges" value={sortOption}
                onChange={(e) => {
                  setSortOption(e.target.value);
                  setPage(1);
                }}
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="offering_desc">Sort: Most Courses</option>
                <option value="name_asc">Sort: Name (A–Z)</option>
                <option value="established_asc">Sort: Oldest Established</option>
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

      {loadError ? <p className="panel mt-8" role="alert">{loadError} <button className="action-chip" onClick={() => retry(attempt+1)}>Retry</button></p> : loading && colleges.length === 0 ? (
        <p className="mt-8 text-sm text-slate-500">Loading colleges...</p>
      ) : colleges.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          No colleges match your search. Try another name or reset the filters.
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {colleges.map((col: any) => (
            <div key={col.id} className="group flex flex-col">
              <article className="flex flex-1 flex-col justify-between overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/80 transition hover:-translate-y-0.5 hover:shadow-md dark:bg-slate-900 dark:ring-slate-800">
                <div className="relative overflow-hidden">
                  {col.bannerUrl ? <img src={col.bannerUrl} alt="" loading="lazy" width={640} height={400} className="aspect-[16/10] w-full object-cover"/> :
                    <div aria-hidden="true" className="grid aspect-[16/10] place-items-center bg-gradient-to-br from-blue-900 to-blue-600 text-5xl font-bold text-white/70">{col.name.charAt(0)}</div>}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent" />
                  <span className="absolute bottom-3 left-3 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-slate-900 backdrop-blur-sm">
                    {col.universityName || col.university?.name || 'Affiliated University'}
                  </span>
                  {col.reviewSummary?.count > 0 && (
                    <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-xs font-bold tabular-nums text-amber-700">
                      <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                      {Number(col.reviewSummary.averageOverall).toFixed(1)}
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-start gap-3">
                      {col.logoUrl && <img src={col.logoUrl} alt="" loading="lazy" width={40} height={40} className="h-10 w-10 rounded-lg object-contain"/>}
                      <div className="min-w-0">
                        <h2 className="text-base font-bold text-slate-900 group-hover:text-blue-700 dark:text-white dark:group-hover:text-blue-400">
                          <Link prefetch={false} href={`/colleges/${col.slug}`}>{col.name}</Link>
                        </h2>
                        <p className="mt-1 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                          <span className="truncate">{col.address}</span>
                        </p>
                      </div>
                    </div>

                    <p className="mt-3 text-sm">{col.offerings?.slice(0,3).map((o: {programName:string}) => o.programName).filter(Boolean).join(' · ')}</p>
                    <p className="my-2 text-xs font-semibold">{[col.institutionType, col.affiliationStatus === 'APPROVED' ? 'Affiliation approved' : null].filter(Boolean).join(' · ')}</p>
                    <div className="mt-3">
                      <AccreditationBadges accreditations={col.accreditations} max={2} />
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-semibold dark:border-slate-800">
                    <span className="tabular-nums text-slate-600 dark:text-slate-400">
                      {col.offeringCount ?? col.offeringsCount ?? 0} Courses
                    </span>
                    <a href={`/colleges/${encodeURIComponent(col.slug)}`} className="text-blue-700 underline-offset-4 group-hover:underline dark:text-blue-400">
                      View details
                    </a>
                  </div>
                </div>
                <div className="px-5 pb-4"><CollegeActions college={col}/></div>
              </article>
            </div>
          ))}
        </div>
      )}

      {!loading && !loadError && <PaginationBar
        page={meta.page}
        totalPages={meta.totalPages}
        total={meta.total}
        limit={limit}
        onPageChange={(next) => {
          setPage(next);
        }}
        onLimitChange={(nextLim) => {
          setLimit(nextLim);
          setPage(1);
        }}
      />}
    </div>
  );
}

export default function CollegesDirectoryPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-slate-500">
          Loading colleges directory...
        </div>
      }
    >
      <CollegesDirectoryContent />
    </Suspense>
  );
}
