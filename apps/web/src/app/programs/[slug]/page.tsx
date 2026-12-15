import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import React from 'react';
import {
  API_BASE_URL,
  FALLBACK_OFFERINGS,
  FALLBACK_PROGRAMS,
  ProgramItem,
} from '@/lib/api-data';
import { SyllabusViewer } from '@/components/SyllabusViewer';
import { ProgramCollegesPaginated } from '@/components/ProgramCollegesPaginated';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const res = await fetch(`${API_BASE_URL}/programs/${encodeURIComponent(slug)}`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const p = await res.json();
      return {
        title: `${p.name} (${p.code}) — Syllabus & Offering Colleges | EduPool`,
        description: `${p.name} (${p.durationYears} Years) under ${p.universityName || 'Accredited University'}. View complete syllabus, eligibility criteria, and offering colleges in Nepal.`,
      };
    }
  } catch {
    // Fallback
  }
  return { title: 'Course & Syllabus | EduPool' };
}

export default async function ProgramDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const res = await fetch(API_BASE_URL+'/programs/'+encodeURIComponent(slug),{cache:'no-store'});
  if (res.status === 404) notFound();
  if (!res.ok) throw new Error('Course directory unavailable');
  const p = await res.json();
  const program: ProgramItem = {...p, syllabus:p.syllabus || []};
  const offeringColleges = p.offeringColleges || [];
  const affiliatedUniversityColleges: any[] = p.affiliatedUniversityColleges || [];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: program.name,
    courseCode: program.code,
    description: program.description,
    provider: {
      '@type': 'CollegeOrUniversity',
      name: program.universityName,
    },
  };

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-10 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <div className="rounded-2xl bg-gradient-to-r from-blue-700 to-blue-800 p-8 text-white">
        <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold">
          {program.universityName} • {program.levelName} • {program.structureType}
        </span>
        <h1 className="mt-3 text-3xl font-extrabold">
          {program.name} ({program.code})
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-blue-100">{program.description}</p>
        <div className="mt-4 flex flex-wrap gap-6 text-xs text-blue-100">
          <span>
            <strong>Duration:</strong> {program.durationUnits}{' '}
            {program.structureType === 'YEARLY' ? 'Years' : 'Semesters'} (
            {program.durationYears} Years)
          </span>
          <span>
            <strong>Total Credits:</strong> {program.totalCreditHours} Credit Hours
          </span>
          <span>
            <strong>Career Prospects:</strong> {program.careerProspects}
          </span>
        </div>
      </div>

      {/* Eligibility Criteria & Future Career Scope */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-blue-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Eligibility Criteria &amp; Entrance Requirement
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {program.baseEligibility}
          </p>
        </div>

        <div className="rounded-xl border border-blue-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Future Scope &amp; Career Prospects
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {program.careerProspects}
          </p>
        </div>
      </div>

      {/* Interactive Tabbed Syllabus Viewer */}
      <SyllabusViewer
        structureType={program.structureType}
        durationUnits={program.durationUnits}
        totalCreditHours={program.totalCreditHours}
        syllabus={program.syllabus}
      />

      {/* Paginated Colleges Offering This Program */}
      <ProgramCollegesPaginated
        programSlug={program.slug}
        programName={program.name}
        programCode={program.code}
        universityName={program.universityName}
        initialOfferingColleges={offeringColleges}
        initialAffiliatedColleges={affiliatedUniversityColleges.map((c) => ({
          ...c,
          offeringId: null,
        }))}
      />
    </div>
  );
}

