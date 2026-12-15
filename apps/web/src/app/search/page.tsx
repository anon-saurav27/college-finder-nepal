'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Filter,
  Heart,
  Scale,
  Search,
} from 'lucide-react';
import { getDistrictsForProvince } from '@collegenepal/shared';
import {
  API_BASE_URL,
  FALLBACK_OFFERINGS,
  FALLBACK_UNIVERSITIES,
  OfferingItem,
  UniversityItem,
  formatNpr,
  normalizeOffering,
  normalizeUniversity,
} from '@/lib/api-data';
import { useApp } from '@/components/AppProvider';
import { AccreditationBadges } from '@/components/AccreditationBadges';
import { DistrictSelect } from '@/components/DistrictSelect';
import { PaginationBar } from '@/components/PaginationBar';
import { useDebouncedValue } from '@/lib/useDebouncedValue';

function SearchPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { favorites, toggleFavorite, compareIds, toggleCompare } = useApp();

  const [error,setError] = useState('');
  const [results, setResults] = useState<OfferingItem[]>([]);
  const [meta, setMeta] = useState({
    page: 1,
    limit: 12,
    total: 0,
    totalPages: 1,
  });
  const [universities, setUniversities] = useState<UniversityItem[]>([]);
  const [loading, setLoading] = useState(false);

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [level, setLevel] = useState(searchParams.get('level') || '');
  const [universityId, setUniversityId] = useState(searchParams.get('universityId') || '');
  const [province, setProvince] = useState(searchParams.get('province') || '');
  const [district, setDistrict] = useState(
    searchParams.get('district') || searchParams.get('city') || '',
  );
  const [structureType, setStructureType] = useState(searchParams.get('structureType') || '');
  const [accreditation, setAccreditation] = useState(searchParams.get('accreditation') || '');
  const [minFee, setMinFee] = useState(searchParams.get('minFee') || '');
  const [maxFee, setMaxFee] = useState(searchParams.get('maxFee') || '');
  const [scholarshipOnly, setScholarshipOnly] = useState(
    searchParams.get('scholarshipAvailable') === 'true',
  );
  const [hostelOnly, setHostelOnly] = useState(
    searchParams.get('hostelAvailable') === 'true',
  );
  const [sortBy, setSortBy] = useState(searchParams.get('sortBy') || 'relevance');
  const [page, setPage] = useState(Math.max(1, Number(searchParams.get('page') || 1)));
  const [limit, setLimit] = useState(
    Math.min(36, Math.max(12, Number(searchParams.get('limit') || 12))),
  );
  const debouncedQ = useDebouncedValue(q, 200);
  const debouncedMinFee = useDebouncedValue(minFee, 200);
  const debouncedMaxFee = useDebouncedValue(maxFee, 200);

  useEffect(() => {
    fetch(`${API_BASE_URL}/universities?limit=100&sortBy=collegeCount&sortOrder=desc`)
      .then((r) => (r.ok ? r.json() : null))
      .then((uniData) => {
        if (Array.isArray(uniData?.data) && uniData.data.length > 0) {
          setUniversities(uniData.data.map(normalizeUniversity));
        }
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setLoading(true); setError('');

    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('limit', String(limit));
    if (debouncedQ.trim()) params.set('q', debouncedQ.trim());
    if (level) params.set('level', level);
    if (universityId) params.set('universityId', universityId);
    if (province) params.set('province', province);
    if (district) params.set('district', district);
    if (structureType) params.set('structureType', structureType);
    if (accreditation) params.set('accreditation', accreditation);
    if (debouncedMinFee) params.set('minFee', debouncedMinFee);
    if (debouncedMaxFee) params.set('maxFee', debouncedMaxFee);
    if (scholarshipOnly) params.set('scholarshipAvailable', 'true');
    if (hostelOnly) params.set('hostelAvailable', 'true');

    if (sortBy === 'fee_asc') {
      params.set('sortBy', 'fee');
      params.set('sortOrder', 'asc');
    } else if (sortBy === 'fee_desc') {
      params.set('sortBy', 'fee');
      params.set('sortOrder', 'desc');
    } else if (sortBy === 'name_asc') {
      params.set('sortBy', 'name');
      params.set('sortOrder', 'asc');
    }

    fetch(`${API_BASE_URL}/search/offerings?${params.toString()}`, {
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((offData) => {
        if (!active) return;
        if (!offData) throw Error();
        if (Array.isArray(offData.data)) {
          setResults(offData.data.map(normalizeOffering));
        }
        if (offData.meta) {
          setMeta(offData.meta);
        }
      })
      .catch(() => {
        if (!active || controller.signal.aborted) return;
        setResults([]);
        setError('Course search is unavailable. Try again shortly.');
        setMeta({page:1,limit,total:0,totalPages:1});
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [
    debouncedQ,
    level,
    universityId,
    province,
    district,
    structureType,
    accreditation,
    debouncedMinFee,
    debouncedMaxFee,
    scholarshipOnly,
    hostelOnly,
    sortBy,
    page,
    limit,
  ]);

  const syncUrl = (nextPage = 1, nextLimit = limit) => {
    setPage(nextPage);
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (level) params.set('level', level);
    if (universityId) params.set('universityId', universityId);
    if (province) params.set('province', province);
    if (district) params.set('district', district);
    if (structureType) params.set('structureType', structureType);
    if (accreditation) params.set('accreditation', accreditation);
    if (minFee) params.set('minFee', minFee);
    if (maxFee) params.set('maxFee', maxFee);
    if (scholarshipOnly) params.set('scholarshipAvailable', 'true');
    if (hostelOnly) params.set('hostelAvailable', 'true');
    if (sortBy !== 'relevance') params.set('sortBy', sortBy);
    if (nextPage > 1) params.set('page', String(nextPage));
    if (nextLimit !== 12) params.set('limit', String(nextLimit));
    const qs = params.toString();
    router.replace(qs ? `/search?${qs}` : '/search', { scroll: false });
  };

  const resetFilters = () => {
    setQ('');
    setLevel('');
    setUniversityId('');
    setProvince('');
    setDistrict('');
    setStructureType('');
    setAccreditation('');
    setMinFee('');
    setMaxFee('');
    setScholarshipOnly(false);
    setHostelOnly(false);
    setSortBy('relevance');
    setPage(1);
    router.replace('/search', { scroll: false });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-slate-200 pb-6 dark:border-slate-800">
        <span className="text-xs font-semibold tabular-nums text-blue-700 dark:text-blue-400">
          {meta.total} Accredited Course Offerings Indexed
        </span>
        {error && <p role="alert">{error}</p>}
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
          Explore Courses &amp; Colleges
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Server-side search across Nepali universities, colleges, NPR fee structures, and council accreditations.
        </p>

        <form
          action="/search"
          method="GET"
          onSubmit={(e) => {
            e.preventDefault();
            syncUrl(1);
          }}
          className="mt-5 flex flex-col gap-3 sm:flex-row"
        >
          <div className="relative flex-1">
            <label htmlFor="search-keyword" className="sr-only">
              Keyword search
            </label>
            <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
            <input
              id="search-keyword"
              name="q"
              type="search"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search BIT, BBA, BBS, CSIT, MBBS, St. Xavier, Kathmandu..."
              className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm text-slate-900 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-blue-700 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-600"
          >
            Search
          </button>
        </form>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-4">
        {/* Multi-Facet Filter Sidebar */}
        <aside className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm lg:col-span-1 lg:self-start dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
            <span className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Filter className="h-4 w-4 text-blue-700" /> Filters
            </span>
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
            >
              Reset All
            </button>
          </div>

          <div>
            <label htmlFor="filter-level" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Degree Level
            </label>
            <select
              id="filter-level"
              value={level}
              onChange={(e) => {
                setLevel(e.target.value);
                setPage(1);
              }}
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">All Levels</option>
              <option value="Bachelor">Bachelor</option>
              <option value="Master">Master</option>
              <option value="Diploma">Diploma / PCL</option>
              <option value="MPhil">MPhil</option>
              <option value="PhD">PhD</option>
              <option value="Certificate">Certificate</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-uni" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Affiliated University
            </label>
            <select
              id="filter-uni"
              value={universityId}
              onChange={(e) => {
                setUniversityId(e.target.value);
                setPage(1);
              }}
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">All Universities</option>
              {universities.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.collegeCount})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-province" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Province
            </label>
            <select
              id="filter-province"
              value={province}
              onChange={(e) => {
                const nextProv = e.target.value;
                setProvince(nextProv);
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
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">All Provinces</option>
              <option value="Bagmati">Bagmati Province</option>
              <option value="Gandaki">Gandaki Province</option>
              <option value="Koshi">Koshi Province</option>
              <option value="Lumbini">Lumbini Province</option>
              <option value="Madhesh">Madhesh Province</option>
              <option value="Karnali">Karnali Province</option>
              <option value="Sudurpashchim">Sudurpashchim Province</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-district" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              District
            </label>
            <DistrictSelect
              id="filter-district"
              province={province}
              value={district}
              onChange={(nextDist) => {
                setDistrict(nextDist);
                setPage(1);
              }}
              className="mt-1.5"
            />
          </div>

          <div>
            <label htmlFor="filter-structure" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Syllabus Structure
            </label>
            <select
              id="filter-structure"
              value={structureType}
              onChange={(e) => {
                setStructureType(e.target.value);
                setPage(1);
              }}
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">Yearly &amp; Semester</option>
              <option value="SEMESTER">Semester System</option>
              <option value="YEARLY">Yearly System</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-fee" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Budget (NPR)
            </label>
            <select
              id="filter-fee"
              value={['', '350000', '600000', '900000', '1200000', '1500000'].includes(maxFee) ? maxFee : ''}
              onChange={(e) => {
                setMaxFee(e.target.value);
                setPage(1);
              }}
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">Any Budget</option>
              <option value="350000">Under NPR 3,50,000</option>
              <option value="600000">Under NPR 6,00,000</option>
              <option value="900000">Under NPR 9,00,000</option>
              <option value="1200000">Under NPR 12,00,000</option>
              <option value="1500000">Under NPR 15,00,000</option>
            </select>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <input
                type="number"
                min={0}
                value={minFee}
                onChange={(e) => {
                  setMinFee(e.target.value);
                  setPage(1);
                }}
                aria-label="Minimum budget in NPR"
                placeholder="Min (NPR)"
                className="w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="number"
                min={0}
                value={maxFee}
                onChange={(e) => {
                  setMaxFee(e.target.value);
                  setPage(1);
                }}
                aria-label="Maximum budget in NPR"
                placeholder="Max (NPR)"
                className="w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div>
            <label htmlFor="filter-accreditation" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Council Accreditation
            </label>
            <select
              id="filter-accreditation"
              value={accreditation}
              onChange={(e) => {
                setAccreditation(e.target.value);
                setPage(1);
              }}
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">All Councils</option>
              <option value="UGC Nepal">UGC Nepal</option>
              <option value="NEC">NEC (Engineering)</option>
              <option value="NMC">NMC (Medical)</option>
              <option value="Nepal Nursing Council">Nepal Nursing Council</option>
              <option value="CTEVT">CTEVT</option>
              <option value="TU Constituent">TU Constituent</option>
            </select>
          </div>

          <div className="space-y-2.5 pt-2">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={scholarshipOnly}
                onChange={(e) => {
                  setScholarshipOnly(e.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 accent-blue-700"
              />
              <span>Scholarship Available</span>
            </label>

            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={hostelOnly}
                onChange={(e) => {
                  setHostelOnly(e.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 accent-blue-700"
              />
              <span>Hostel Available</span>
            </label>
          </div>
        </aside>

        {/* Results + Server-Side Pagination */}
        <div className="space-y-5 lg:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-100 bg-blue-50/50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-200">
              {loading ? 'Updating results...' : (
                <>
                  Showing <span className="text-blue-700 dark:text-blue-400">{results.length}</span> of{' '}
                  <span className="text-blue-700 dark:text-blue-400">{meta.total}</span> matching offerings (Page {meta.page} of {meta.totalPages})
                </>
              )}
            </p>
            <div className="flex items-center gap-2">
              <label htmlFor="sort-select" className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Sort by:
              </label>
              <select
                id="sort-select"
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="relevance">Relevance</option>
                <option value="fee_asc">Fee: Low to High</option>
                <option value="fee_desc">Fee: High to Low</option>
                <option value="name_asc">Program Name (A–Z)</option>
              </select>
            </div>
          </div>

          {results.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900">
              <p className="text-base font-bold text-slate-800 dark:text-slate-200">
                No matching college programs found
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Try clearing some filters or searching a broader keyword.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {results.map((item) => {
                const isFav = favorites.includes(item.id);
                const isComp = compareIds.includes(item.id);
                return (
                  <article
                    key={item.id}
                    data-testid="search-offering-card"
                    className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/80 transition hover:shadow-md dark:bg-slate-900 dark:ring-slate-800"
                  >
                    <div className="flex flex-col sm:flex-row">
                      <img
                        src={item.college.bannerUrl}
                        alt={`${item.college.name} campus`}
                        loading="lazy"
                        width={360}
                        height={240}
                        className="aspect-[16/10] w-full object-cover sm:w-60"
                      />
                      <div className="flex flex-1 flex-col justify-between p-5">
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div>
                            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-blue-700 dark:text-blue-400">
                              <span>
                                {item.program.levelName} • {item.program.structureType} (
                                {item.program.durationYears} Yrs)
                              </span>
                              {item.scholarships.length > 0 && (
                                <span className="text-emerald-600">• Scholarship</span>
                              )}
                              {item.college.hostel?.isAvailable && (
                                <span className="text-indigo-600">• Hostel</span>
                              )}
                            </div>

                            <Link href={`/offerings/${item.id}`} className="mt-1.5 block">
                              <h2 className="text-lg font-bold text-slate-900 hover:text-blue-700 dark:text-white dark:hover:text-blue-400">
                                {item.program.name}
                              </h2>
                            </Link>
                            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                              <Link href={`/colleges/${item.college.slug}`} className="font-semibold hover:underline">
                                {item.college.name}
                              </Link>{' '}
                              • {item.university.name} • {item.college.address || item.college.cityName}
                            </p>
                            <div className="mt-2">
                              <AccreditationBadges
                                accreditations={item.college.accreditations}
                                accreditationBody={item.program.accreditationBody}
                                max={2}
                              />
                            </div>
                          </div>

                          <div className="text-right">
                            <div className="text-xs text-slate-500">Total Fee</div>
                            <div className="text-base font-extrabold tabular-nums text-slate-900 dark:text-white">
                              {formatNpr(item.feeStructure.totalEstimatedFee)}
                            </div>
                          </div>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5 dark:border-slate-800">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => toggleCompare(item.id)}
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                                isComp
                                  ? 'bg-blue-700 text-white'
                                  : 'bg-slate-100 text-slate-700 hover:bg-blue-50'
                              }`}
                            >
                              <Scale className="h-3.5 w-3.5" />
                              {isComp ? 'Comparing' : 'Compare'}
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleFavorite(item.id)}
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                                isFav
                                  ? 'bg-blue-50 text-blue-700'
                                  : 'bg-slate-100 text-slate-700 hover:bg-blue-50'
                              }`}
                            >
                              <Heart className="h-3.5 w-3.5" />
                              {isFav ? 'Saved' : 'Save'}
                            </button>
                          </div>

                          <div className="flex items-center gap-3">
                            <Link
                              href={`/programs/${item.program.slug}`}
                              className="text-xs font-semibold text-slate-500 hover:text-blue-700"
                            >
                              Syllabus
                            </Link>
                            <Link
                              href={`/offerings/${item.id}`}
                              className="rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white hover:bg-blue-600"
                            >
                              View &amp; Apply
                            </Link>
                          </div>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <PaginationBar
            page={meta.page}
            totalPages={meta.totalPages}
            total={meta.total}
            limit={limit}
            onPageChange={(next) => syncUrl(next)}
            onLimitChange={(nextLim) => {
              setLimit(nextLim);
              syncUrl(1, nextLim);
            }}
          />
        </div>
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm">Loading search...</div>}>
      <SearchPageContent />
    </Suspense>
  );
}
