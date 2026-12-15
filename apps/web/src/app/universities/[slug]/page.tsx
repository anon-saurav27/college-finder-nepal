import type { Metadata } from 'next';
import React from 'react';
import { MapPin, Globe, Mail, Phone } from 'lucide-react';
import { fetchRealtimeUniversityDetail } from '@/lib/api-data';
import { CampusGallery } from '@/components/CampusGallery';
import { UniversityCatalogPaginated } from '@/components/UniversityCatalogPaginated';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { university: uni } = await fetchRealtimeUniversityDetail(slug);
  return {
    alternates:{canonical:"/universities/"+encodeURIComponent(uni.slug)},
    title: `${uni.name} — Courses, Syllabuses & Affiliated Colleges | EduPool`,
    description: `${uni.name} (${uni.address}). Browse all degree programs, syllabuses, and affiliated colleges across Nepal.`,
  };
}

export default async function UniversityDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { university: uni, programs: uniPrograms, affiliatedColleges } =
    await fetchRealtimeUniversityDetail(slug);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollegeOrUniversity',
    name: uni.name,
    url: uni.website || undefined,
    address: {
      '@type': 'PostalAddress',
      streetAddress: uni.address,
      addressCountry: 'NP',
    },
  };

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-8 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
        }}
      />
      {/* Cinematic Cover Photo Banner */}
      <div
        data-testid="cover-banner"
        className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200/80 dark:bg-slate-900 dark:ring-slate-800"
      >
        <div className="relative h-72 sm:h-96">
          <img
            src={uni.bannerUrl}
            alt={`${uni.name} campus cover banner`}
            fetchPriority="high"
            width={1400}
            height={520}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />

          <div className="absolute bottom-6 left-6 right-6 flex items-end gap-4 sm:bottom-8 sm:left-8 sm:right-8">
            <img
              src={uni.logoUrl}
              alt={`${uni.name} emblem`}
              width={84}
              height={84}
              className="h-16 w-16 shrink-0 rounded-2xl border-2 border-white bg-white object-cover shadow-lg sm:h-20 sm:w-20"
            />
            <div className="text-white">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span className="rounded-full bg-white/20 px-3 py-1 backdrop-blur-sm">
                  Est. {uni.establishedYear}
                </span>
                <span className="rounded-full bg-white/15 px-3 py-1 backdrop-blur-sm">
                  {uni.programCount} Programs • {uni.collegeCount} Affiliated Colleges
                </span>
              </div>
              <h1 className="mt-2 font-serif text-2xl font-semibold tracking-tight drop-shadow sm:text-4xl">
                {uni.name}
              </h1>
            </div>
          </div>
        </div>

        <div className="space-y-3 px-6 py-5 sm:px-8">
          <p className="max-w-4xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {uni.description}
          </p>
          <div className="flex flex-wrap gap-6 text-xs text-slate-500">
            <span className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-blue-600" /> {uni.address}
            </span>
            <span className="flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5 text-blue-600" /> {uni.contactEmail}
            </span>
            <span className="flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5 text-blue-600" /> {uni.contactPhone}
            </span>
            <a
              href={uni.website}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 font-semibold text-blue-600 hover:underline"
            >
              <Globe className="h-3.5 w-3.5" /> Website
            </a>
          </div>
        </div>
      </div>

      {/* Campus Photo Gallery */}
      <CampusGallery institutionName={uni.name} images={uni.galleryImages} />

      {/* Paginated Programs & Affiliated Colleges */}
      <UniversityCatalogPaginated
        universityId={uni.id}
        universityName={uni.name}
        initialPrograms={uniPrograms.slice(0, 6).map((p) => ({
          id: p.id,
          name: p.name,
          code: p.code,
          slug: p.slug,
          levelName: p.levelName,
          structureType: p.structureType,
          durationUnits: p.durationUnits,
          totalCreditHours: p.totalCreditHours,
        }))}
        totalPrograms={uni.programCount || uniPrograms.length}
        initialColleges={affiliatedColleges.slice(0, 6).map((c) => ({
          id: c.id,
          name: c.name,
          slug: c.slug,
          logoUrl: c.logoUrl,
          bannerUrl: c.bannerUrl,
          address: c.address,
          offeringCount: c.offeringCount,
        }))}
        totalColleges={uni.collegeCount || affiliatedColleges.length}
      />
    </div>
  );
}
