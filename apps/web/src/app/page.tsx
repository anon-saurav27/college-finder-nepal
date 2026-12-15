import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowRight, ArrowUpRight, BookOpen, Building2, Clock3, GraduationCap, MapPin, Search } from 'lucide-react';
import { API_BASE_URL } from '@/lib/api-data';

export const dynamic = 'force-dynamic';

interface College {
  slug: string;
  name: string;
  cityName: string | null;
  universityName: string | null;
  bannerUrl: string | null;
  offeringCount: number;
}
interface University {
  slug: string;
  name: string;
  cityName: string | null;
  collegeCount: number;
  programCount: number;
}
interface Course {
  slug: string;
  name: string;
  levelName: string;
  durationYears: number;
}
interface HomeData {
  stats: { collegesCount: number; universitiesCount: number; programsCount: number };
  featuredColleges: College[];
  featuredUniversities: University[];
  popularOfferings: { program: Course; university: { name: string } }[];
}

const campusPhotos: Record<string, string> = {
  'himalayan-whitehouse-international-college': '/featured/whitehouse.webp',
  'kantipur-city-college': '/featured/kantipur.webp',
  'deerwalk-institute-of-technology': '/featured/deerwalk.webp',
};
const universityCrests: Record<string, string> = {
  'tribhuvan-university': '/featured/tu.webp',
  'purbanchal-university': '/featured/pu.webp',
  'kathmandu-university': '/featured/ku.webp',
};

async function getHomeData(): Promise<HomeData | null> {
  try {
    const response = await fetch(`${API_BASE_URL}/search/home`, {
      cache: 'no-store', signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

function FeaturedSection({ id, title, href, linkText, children }: {
  id: string; title: string; href: string; linkText: string; children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={id + '-title'} className="scroll-mt-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 sm:mb-6">
        <h2 id={id + '-title'} className="font-serif text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h2>
        <Link href={href} className="inline-flex min-h-10 items-center gap-2 font-semibold text-blue-800 hover:underline dark:text-blue-300">
          {linkText} <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </div>
      {children}
    </section>
  );
}

function countLabel(count: number, label: string) {
  return `${count.toLocaleString('en-US')} ${label}${count === 1 ? '' : 's'}`;
}

export default async function HomePage() {
  const home = await getHomeData();
  const colleges = home?.featuredColleges.slice(0, 3) ?? [];
  const available = home?.featuredUniversities ?? [];
  const preferred = Object.keys(universityCrests).flatMap(slug => available.filter(u => u.slug === slug));
  const universities = [...preferred, ...available.filter(u => !universityCrests[u.slug] && /university/i.test(u.name))].slice(0, 3);
  const offerings = (home?.popularOfferings ?? []).filter(o => o.program?.slug);
  const courses = offerings.filter(({ program }, index) =>
    offerings.findIndex(o => o.program.name === program.name) === index
  ).slice(0, 6);
  const sections = [
    { id: 'colleges', label: 'Colleges', count: home?.stats.collegesCount, icon: Building2 },
    { id: 'universities', label: 'Universities', count: home?.stats.universitiesCount, icon: GraduationCap },
    { id: 'courses', label: 'Courses', count: home?.stats.programsCount, icon: BookOpen },
  ];
  return (
    <div className="mx-auto max-w-7xl px-4 pb-14 pt-4 sm:px-8 sm:pt-6">
      <section className="relative isolate overflow-hidden rounded-2xl bg-[#102449] text-white">
        <img src="/kathmandu-university.webp" width="2000" height="400" alt="" fetchPriority="high"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-[62%_center]" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#0c1c38] via-[#102244]/90 to-[#0e1a32]/30 sm:via-[#102244]/70 sm:to-transparent" />
        <div className="relative px-5 pb-8 pt-9 min-[480px]:px-8 sm:px-10 sm:py-12 lg:px-14 lg:py-14">
          <h1 className="max-w-xl font-serif text-[clamp(2.65rem,5.6vw,4.9rem)] leading-[1.02] tracking-tight">
            Find your college<br /><span className="italic text-[#c4dcff]">in Nepal.</span>
          </h1>
          <p className="mt-4 max-w-md text-lg leading-relaxed text-white">Explore campuses, compare courses and plan where to study.</p>
          <form action="/colleges" role="search" className="mt-6 flex max-w-lg flex-wrap gap-1.5 rounded-xl bg-white p-1.5 text-slate-900 shadow-md">
            <label className="flex min-w-0 flex-[1_1_9rem] items-center gap-2 pl-2">
              <Search size={20} className="shrink-0 text-slate-500" aria-hidden="true" />
              <span className="sr-only">College name or city</span>
              <input type="search" name="q" placeholder="College name or city" className="min-h-11 w-full min-w-0 bg-transparent text-sm" />
            </label>
            <button className="min-h-11 grow rounded-lg bg-blue-800 px-5 font-semibold text-white hover:bg-blue-900 sm:grow-0">Search</button>
          </form>
          <div className="mt-4 flex flex-wrap gap-x-3 gap-y-1 text-sm">
            <span className="text-slate-200">Browse by city</span>
            {['Kathmandu', 'Pokhara', 'Lalitpur'].map(city => (
              <Link key={city} href={`/colleges?city=${city}`} className="underline decoration-white/60 underline-offset-4 hover:decoration-white">{city}</Link>
            ))}
          </div>
        </div>
        {available.some(u => u.slug === 'kathmandu-university') && (
          <Link href="/universities/kathmandu-university" className="mb-4 ml-5 inline-flex items-center gap-1.5 rounded-full bg-slate-950/70 px-3 py-2 text-xs text-white hover:bg-slate-950 sm:ml-10 lg:absolute lg:bottom-5 lg:right-5 lg:m-0">
            <MapPin size={15} aria-hidden="true" /> Kathmandu University, Dhulikhel <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        )}
      </section>

      <nav aria-label="Featured sections" className="mt-3 grid grid-cols-3 divide-x divide-slate-200 rounded-xl border border-slate-200 bg-white py-2 dark:divide-slate-700 dark:border-slate-700 dark:bg-slate-900">
        {sections.map(({ id, label, count, icon: Icon }) => (
          <a key={id} href={'#' + id} className="group flex min-w-0 flex-col items-center justify-center gap-1 px-1 py-2 sm:flex-row sm:gap-3">
            <Icon size={21} className="shrink-0 text-blue-800 dark:text-blue-300" aria-hidden="true" />
            <span className="flex flex-col items-center gap-x-1.5 leading-tight sm:flex-row">
              {count !== undefined && <strong className="tabular-nums">{count.toLocaleString('en-US')}</strong>}
              <span className="text-xs sm:text-sm">{label}</span>
            </span>
            <ArrowDown size={15} className="hidden text-slate-500 group-hover:text-blue-700 sm:block" aria-hidden="true" />
          </a>
        ))}
      </nav>

      <div className="mt-10 space-y-12 sm:mt-12 sm:space-y-14">
        {!home && <p role="status" className="panel">Featured listings could not be loaded. <a href="/" className="font-semibold underline">Try again</a></p>}
        <FeaturedSection id="colleges" title="Featured colleges" href="/colleges" linkText="View all colleges">
          {colleges.length > 0 ? (
            <div className="grid gap-5 md:grid-cols-3">
              {colleges.map(college => {
                const photo = campusPhotos[college.slug] || college.bannerUrl;
                return (
                  <Link key={college.slug} href={`/colleges/${college.slug}`} className="group flex min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white hover:border-blue-300 hover:shadow-md dark:border-slate-700 dark:bg-slate-900">
                    <div className="relative bg-blue-50 dark:bg-slate-800">
                      {photo ? <img src={photo} alt="" width="840" height="420" loading="lazy" className="aspect-[2/1] w-full object-cover" /> :
                        <div className="grid aspect-[2/1] place-items-center text-blue-700 dark:text-blue-300"><Building2 size={36} /></div>}
                      {college.cityName && <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-800 shadow"><MapPin size={14} />{college.cityName}</span>}
                    </div>
                    <div className="flex flex-1 flex-col p-5">
                      <h3 className="text-xl font-semibold leading-snug group-hover:text-blue-800 dark:group-hover:text-blue-300">{college.name}</h3>
                      <p className="mb-4 mt-1 text-sm text-slate-600 dark:text-slate-300">{college.universityName}</p>
                      <span className="mt-auto flex items-center gap-2 border-t border-slate-200 pt-3 text-sm dark:border-slate-700"><BookOpen size={16} />{countLabel(college.offeringCount, 'course')}<ArrowUpRight size={18} className="ml-auto" /></span>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : home && <p>No featured colleges are listed yet.</p>}
        </FeaturedSection>

        <div className="rounded-2xl bg-[#eaf1f9] px-4 py-6 sm:px-7 sm:py-8 dark:bg-slate-900">
          <FeaturedSection id="universities" title="Featured universities" href="/universities" linkText="View all universities">
            {universities.length > 0 ? (
              <div className="grid gap-3 md:grid-cols-3">
                {universities.map(u => (
                  <Link key={u.slug} href={`/universities/${u.slug}`} className="group flex min-w-0 flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 hover:border-blue-300 dark:border-slate-700 dark:bg-slate-950">
                    <div className="flex items-start justify-between">
                      {universityCrests[u.slug] ? <img src={universityCrests[u.slug]} alt="" width="58" height="58" loading="lazy" className="h-14 w-14 rounded-lg bg-white object-contain p-1" /> : <GraduationCap size={42} className="text-blue-700" />}
                      <ArrowUpRight size={19} className="text-slate-500 group-hover:text-blue-700" />
                    </div>
                    <div><h3 className="text-xl font-semibold group-hover:text-blue-800 dark:group-hover:text-blue-300">{u.name}</h3>
                      {u.cityName && <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{u.cityName}</p>}</div>
                    <p className="mt-auto border-t border-slate-200 pt-3 text-sm dark:border-slate-700">{countLabel(u.collegeCount, 'college')} · {countLabel(u.programCount, 'course')}</p>
                  </Link>
                ))}
              </div>
            ) : home && <p>No featured universities are listed yet.</p>}
          </FeaturedSection>
        </div>

        <FeaturedSection id="courses" title="Featured courses" href="/programs" linkText="View all courses">
          {courses.length > 0 ? (
            <div className="grid gap-x-8 gap-y-1 sm:grid-cols-2">
              {courses.map(({ program, university }) => (
                <Link key={program.slug} href={`/programs/${program.slug}`} className="group flex items-start justify-between gap-3 border-t border-slate-300 py-5 hover:border-blue-700 dark:border-slate-700">
                  <div className="min-w-0">
                    <p className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-blue-800 dark:text-blue-300">
                      {program.levelName}{program.durationYears > 0 && <span className="inline-flex items-center gap-1.5 font-normal text-slate-600 dark:text-slate-300"><Clock3 size={14} />{countLabel(program.durationYears, 'year')}</span>}
                    </p>
                    <h3 className="text-xl font-semibold leading-snug group-hover:text-blue-800 dark:group-hover:text-blue-300">{program.name}</h3>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{university.name}</p>
                  </div>
                  <ArrowRight size={18} className="mt-1 shrink-0 text-blue-800 dark:text-blue-300" />
                </Link>
              ))}
            </div>
          ) : home && <p>No featured courses are listed yet.</p>}
        </FeaturedSection>
      </div>
    </div>
  );
}
