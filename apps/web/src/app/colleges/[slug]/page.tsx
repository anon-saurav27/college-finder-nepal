import type { Metadata } from 'next';
import React from 'react';
import {
  MapPin,
  Mail,
  Phone,
  Globe,
  Home as HomeIcon,
  ShieldCheck,
} from 'lucide-react';
import {
  API_BASE_URL,
  OfferingItem,
  formatNpr,
  normalizeOffering,
} from '@/lib/api-data';
import { CampusGallery } from '@/components/CampusGallery';
import { AccreditationBadges } from '@/components/AccreditationBadges';
import { CollegeEngagementHub } from '@/components/CollegeEngagementHub';
import { CollegeActions } from '@/components/CollegeLibrary';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { CampusViewTracker } from '@/components/CampusViewTracker';
import { CollegeOfferingsPaginated } from '@/components/CollegeOfferingsPaginated';

export const dynamic = 'force-dynamic';

const loadCollege = cache(async (slug: string) => {
  const res = await fetch(API_BASE_URL + '/colleges/' + encodeURIComponent(slug) + '?includeSyllabus=false', {cache:'no-store',signal:AbortSignal.timeout(8000)});
  if (res.status === 404) notFound();
  if (!res.ok) throw new Error('College directory unavailable');
  return res.json();
});
type Props = { params: Promise<{slug:string}> };
export async function generateMetadata({params}: Props): Promise<Metadata> {
  const col = await loadCollege((await params).slug);
  const title = col.name + ' | EduPool';
  const url = '/colleges/' + encodeURIComponent(col.slug);
  return { title, description: col.description || ('Courses and admissions at ' + col.name), alternates:{canonical:url}, openGraph:{title,url} };
}
export default async function CollegeDetailPage({params}: Props) {
  const col = await loadCollege((await params).slug);
  const collegeOfferings: OfferingItem[] = (col.offerings || []).map(normalizeOffering);
  const uni = {name: col.universityName, slug: col.universitySlug};
  const lat = typeof col.latitude === 'number' ? col.latitude : null;
  const lng = typeof col.longitude === 'number' ? col.longitude : null;
  const similar = await fetch(API_BASE_URL + '/colleges?' + new URLSearchParams({ universityId: col.universityId, limit:'4' }), {cache:'no-store',signal:AbortSignal.timeout(3500)})
    .then(r => r.ok ? r.json() : null).then(v => (v?.data || []).filter((c: {id:string}) => c.id !== col.id).slice(0,3)).catch(() => []);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollegeOrUniversity',
    name: col.name,
    url: col.website || undefined,
    address: {
      '@type': 'PostalAddress',
      streetAddress: col.address,
      addressRegion: col.provinceName,
      addressCountry: 'NP',
    },
    telephone: col.contactPhone || undefined,
  };

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-8 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <CampusViewTracker collegeId={col.id} />
      {/* Cinematic Cover Photo Hero */}
      <div
        data-testid="cover-banner"
        className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200/80 dark:bg-slate-900 dark:ring-slate-800"
      >
        <div className="relative h-64 bg-blue-900 sm:h-80">
          {col.bannerUrl && <img
            src={col.bannerUrl}
            alt={`${col.name} campus cover banner`}
            fetchPriority="high"
            width={1400}
            height={520}
            className="h-full w-full object-cover"
          />}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />

          <div className="absolute bottom-6 left-6 right-6 flex items-end gap-4 sm:bottom-8 sm:left-8 sm:right-8">
            {col.logoUrl && <img
              src={col.logoUrl}
              alt={`${col.name} logo`}
              width={84}
              height={84}
              className="h-16 w-16 shrink-0 rounded-2xl border-2 border-white bg-white object-cover shadow-lg sm:h-20 sm:w-20"
            />}
            <div className="text-white">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-3 py-1 backdrop-blur-sm">
                  <ShieldCheck className="h-3.5 w-3.5" /> Affiliated to {uni.name}
                </span>
                <span className="rounded-full bg-white/15 px-3 py-1 backdrop-blur-sm">
                  {col.establishedYear ? 'Est. ' + col.establishedYear : col.institutionType}
                </span>
              </div>
              <h1 className="mt-2 font-serif text-2xl font-semibold tracking-tight drop-shadow sm:text-4xl">
                {col.name}
              </h1>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-6 py-4 text-xs text-slate-600 sm:px-8 dark:text-slate-300">
          <span className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-blue-600" />{' '}
            {col.address}
            {col.provinceName &&
            !String(col.address || '').toLowerCase().includes(String(col.provinceName).toLowerCase())
              ? `, ${col.provinceName}`
              : ''}
          </span>
          <span className="flex items-center gap-1.5">
            <Mail className="h-3.5 w-3.5 text-blue-600" /> {col.contactEmail}
          </span>
          <span className="flex items-center gap-1.5">
            <Phone className="h-3.5 w-3.5 text-blue-600" /> {col.contactPhone}
          </span>
          {/^https?:\/\//i.test(col.website || '') && <a
            href={col.website}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 font-semibold text-blue-600 hover:underline"
          >
            <Globe className="h-3.5 w-3.5" /> Website
          </a>}
          <a
            href={`/api/v1/hub/pdf/college/${encodeURIComponent(col.slug)}`}
            target="_blank"
            rel="noreferrer"
            className="ml-auto rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-blue-50 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Download Brochure PDF
          </a>
        </div>
        <div className="border-t border-slate-100 px-6 py-3 sm:px-8 dark:border-slate-800">
          <AccreditationBadges accreditations={col.accreditations} max={4} />
        </div>
      </div>

      <CollegeActions college={{id:col.id,name:col.name,slug:col.slug}} profile />
      {col.description && <section className="panel"><h2 className="font-serif text-2xl">About {col.name}</h2><p className="mt-3 whitespace-pre-line">{col.description}</p></section>}
      {/* Campus & Facilities Photo Gallery */}
      <CampusGallery institutionName={col.name} images={col.galleryImages} />

      {/* Paginated Offered University Programs */}
      <CollegeOfferingsPaginated offerings={collegeOfferings} />

      {/* Clean Hostel & Campus Facilities Summary */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200/80 dark:bg-slate-900 dark:ring-slate-800">
          <div className="flex items-center gap-2">
            <HomeIcon className="h-5 w-5 text-blue-600" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Hostel</h2>
          </div>
          {col.hostel?.isAvailable ? (
            <div className="mt-3 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
              <p>
                Boys: {col.hostel.boysAvailable ? 'Available' : 'No'} • Girls:{' '}
                {col.hostel.girlsAvailable ? 'Available' : 'No'}
              </p>
              <p>
                Capacity: {col.hostel.capacity} • {formatNpr(col.hostel.monthlyFee)}/month
              </p>
            </div>
          ) : (
            <p className="mt-3 text-sm text-slate-500">
              On-campus hostel is not listed for this college.
            </p>
          )}
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200/80 dark:bg-slate-900 dark:ring-slate-800">
          <h2 className="font-serif text-lg font-semibold text-slate-900 dark:text-white">
            Facilities
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {(col.facilities || []).map((fac: string) => (
              <span
                key={fac}
                className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                {fac}
              </span>
            ))}
          </div>
        </section>
      </div>

      {/* Campus Map & Directions */}
      {lat !== null && lng !== null && (
        <section className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/80 dark:bg-slate-900 dark:ring-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4 dark:border-slate-800">
            <div>
              <h2 className="font-serif text-lg font-semibold text-slate-900 dark:text-white">
                Campus Location
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {col.address}, {col.provinceName}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/map?college=${encodeURIComponent(col.slug)}`}
                className="rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-blue-600"
              >
                View on Campus Map
              </Link>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`}
                target="_blank"
                rel="noreferrer"
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-50 dark:border-slate-700 dark:text-blue-400 dark:hover:bg-slate-800"
              >
                Open in Google Maps
              </a>
            </div>
          </div>
          <iframe
            title={`${col.name} location map`}
            src={`https://www.openstreetmap.org/export/embed.html?bbox=${lng - 0.01},${lat - 0.01},${lng + 0.01},${lat + 0.01}&layer=mapnik&marker=${lat},${lng}`}
            loading="lazy"
            className="h-64 w-full border-0"
          />
        </section>
      )}

      {!!col.faqs?.length && <section className="panel"><h2 className="font-serif text-2xl">Frequently asked questions</h2>{col.faqs.map((f:{id:string;question:string;answer:string}) => <details key={f.id} className="border-b py-3"><summary className="cursor-pointer font-semibold">{f.question}</summary><p className="py-2">{f.answer}</p></details>)}</section>}
      {!!similar.length && <section><h2 className="mb-3 font-serif text-2xl">Other colleges affiliated to {uni.name}</h2><div className="grid gap-3 sm:grid-cols-3">{similar.map((c:{id:string;name:string;slug:string}) => <Link key={c.id} className="panel font-semibold" href={'/colleges/'+c.slug}>{c.name}</Link>)}</div></section>}
      {/* Student Reviews & Q&A */}
      <CollegeEngagementHub
        collegeId={col.id}
        collegeName={col.name}
        offerings={collegeOfferings}
      />
    </div>
  );
}
