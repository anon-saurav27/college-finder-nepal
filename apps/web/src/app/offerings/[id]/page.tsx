import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import React from 'react';
import Link from 'next/link';
import {
  Award,
  CheckCircle2,
  FileText,
  GraduationCap,
  MapPin,
  Briefcase,
} from 'lucide-react';
import {
  API_BASE_URL,
  FALLBACK_OFFERINGS,
  OfferingItem,
  formatNpr,
  normalizeOffering,
} from '@/lib/api-data';
import { SyllabusViewer } from '@/components/SyllabusViewer';
import { ApplyModal } from '@/components/ApplyModal';
import { SaveOfferingButton } from '@/components/SaveOfferingButton';
import { CampusGallery } from '@/components/CampusGallery';
import { AccreditationBadges } from '@/components/AccreditationBadges';
import { ScholarshipCalculator } from '@/components/ScholarshipCalculator';
import { PlacementOutcomes } from '@/components/PlacementOutcomes';
import { CampusViewTracker } from '@/components/CampusViewTracker';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  try {
    const res = await fetch(`${API_BASE_URL}/colleges/offerings/${encodeURIComponent(id)}`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const data = await res.json();
      const off = normalizeOffering(data);
      return {
        title: `${off.program.name} at ${off.college.name} — Fees, Syllabus & Apply | EduPool`,
        description: `Total estimated fee ${formatNpr(off.feeStructure.totalEstimatedFee)} at ${off.college.name} (${off.university.name}). Check scholarships, syllabus, and apply online.`,
      };
    }
  } catch {
    // Fallback
  }
  return { title: 'Course & Admission Detail | EduPool' };
}

export default async function OfferingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const res = await fetch(API_BASE_URL+'/colleges/offerings/'+encodeURIComponent(id), { cache:'no-store' });
  if (res.status === 404) notFound();
  if (!res.ok) throw new Error('Offering unavailable');
  const offering = normalizeOffering(await res.json());

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: `${offering.program.name} at ${offering.college.name}`,
    description: offering.program.description || offering.eligibility,
    provider: {
      '@type': 'CollegeOrUniversity',
      name: offering.college.name,
    },
  };

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <CampusViewTracker collegeId={offering.college.id} offeringId={offering.id} />
      {/* Cover Photo Banner + Offering Header with Apply Here CTA */}
      <div
        data-testid="cover-banner"
        className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200/80 dark:bg-slate-900 dark:ring-slate-800"
      >
        <div className="relative h-64 sm:h-80">
          <img
            src={offering.college.bannerUrl}
            alt={`${offering.college.name} campus cover banner`}
            fetchPriority="high"
            width={1400}
            height={520}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-transparent" />

          <div className="absolute bottom-5 left-5 right-5 flex items-end gap-4 sm:bottom-7 sm:left-8 sm:right-8">
            <img
              src={offering.college.logoUrl}
              alt={`${offering.college.name} logo`}
              width={76}
              height={76}
              className="h-16 w-16 shrink-0 rounded-2xl border-2 border-white bg-white object-cover shadow-lg sm:h-20 sm:w-20"
            />
            <div className="text-white">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span className="rounded-full bg-white/20 px-3 py-1 backdrop-blur-sm">
                  {offering.program.levelName} • {offering.program.structureType}
                </span>
                <span className="rounded-full bg-white/15 px-3 py-1 backdrop-blur-sm">
                  {offering.university.name}
                </span>
              </div>
              <h1 className="mt-1.5 font-serif text-2xl font-semibold tracking-tight drop-shadow sm:text-3xl">
                {offering.program.name}
              </h1>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-6 p-6 sm:p-8 lg:flex-row lg:items-center">
          <div>
            <p className="flex flex-wrap items-center gap-1.5 text-base font-bold text-slate-900 dark:text-white">
              <GraduationCap className="h-5 w-5 text-blue-600" />
              <Link
                href={`/colleges/${offering.college.slug}`}
                className="hover:text-blue-600 hover:underline"
              >
                {offering.college.name}
              </Link>
              <span className="text-slate-400">•</span>
              <MapPin className="h-4 w-4 text-blue-600" />
              <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
                {offering.college.address}
              </span>
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Seats: {offering.seats} • Intake: {offering.intakeMonths.join(', ')}
            </p>
            <div className="mt-2.5">
              <AccreditationBadges
                accreditations={offering.college.accreditations}
                accreditationBody={offering.program.accreditationBody}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-slate-50 p-4 text-slate-900 dark:bg-slate-800/60 dark:text-white">
            <div className="mr-2">
              <div className="text-xs text-slate-500">Estimated Total Fee</div>
              <div className="text-xl font-extrabold tabular-nums text-blue-700 dark:text-blue-400">
                {formatNpr(offering.feeStructure.totalEstimatedFee)}
              </div>
            </div>
            <ApplyModal offering={offering} />
            <SaveOfferingButton offeringId={offering.id} />
            <a
              href={`${API_BASE_URL}/hub/pdf/offering/${offering.id}`}
              target="_blank"
              rel="noreferrer"
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              Download Fee &amp; Syllabus PDF
            </a>
          </div>
        </div>
      </div>

      {/* Fee Breakdown, Scholarships, Eligibility & Career Prospects */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-blue-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-serif text-lg font-semibold text-slate-900 dark:text-white">
            Fee Structure (NPR)
          </h2>
          <dl className="mt-4 space-y-2.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">Admission Fee:</dt>
              <dd className="font-semibold tabular-nums">
                {formatNpr(offering.feeStructure.admissionFee)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">
                Tuition per {offering.program.structureType === 'YEARLY' ? 'Year' : 'Semester'}:
              </dt>
              <dd className="font-semibold tabular-nums">
                {formatNpr(offering.feeStructure.tuitionPerTerm)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Other / Lab Fees:</dt>
              <dd className="font-semibold">{formatNpr(offering.feeStructure.otherFees)}</dd>
            </div>
            <div className="flex justify-between border-t border-slate-100 pt-2.5 font-bold text-blue-700">
              <dt>Total Estimated Fee:</dt>
              <dd>{formatNpr(offering.feeStructure.totalEstimatedFee)}</dd>
            </div>
          </dl>
        </div>

        <div className="rounded-xl border border-blue-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5 text-blue-600" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Scholarships &amp; Financial Aid
              </h2>
            </div>
            {(() => {
              const totalSchSeats = (offering.scholarships || []).reduce(
                (sum, s) => sum + (Number(s.seatsCount) > 0 ? Number(s.seatsCount) : 0),
                0,
              );
              return totalSchSeats > 0 ? (
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  {totalSchSeats} of {offering.seats} seats
                </span>
              ) : null;
            })()}
          </div>
          {offering.scholarships.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
              No scholarship tiers published by this college yet.
            </p>
          ) : (
            offering.scholarships.map((sch) => {
              const meritLabel =
                sch.meritTier === 'top10'
                  ? 'Top 10% Entrance'
                  : sch.meritTier === 'top25'
                    ? 'Top 25% Merit'
                    : null;
              return (
                <div key={sch.id} className="mt-4 rounded-xl bg-blue-50/70 p-4 text-xs dark:bg-slate-800">
                  <div className="flex items-center justify-between gap-2 font-bold text-blue-800 dark:text-blue-300">
                    <span>{sch.title}</span>
                    <span className="shrink-0 tabular-nums">Up to {sch.percentage}% Waiver</span>
                  </div>
                  {(sch.seatsCount != null || sch.minGpa != null || meritLabel) && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {sch.seatsCount != null && Number(sch.seatsCount) > 0 && (
                        <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold tabular-nums text-slate-700 ring-1 ring-slate-200/80 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700">
                          {sch.seatsCount} Students
                        </span>
                      )}
                      {sch.minGpa != null && (
                        <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold tabular-nums text-slate-700 ring-1 ring-slate-200/80 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700">
                          +2 GPA ≥ {Number(sch.minGpa).toFixed(2)}
                        </span>
                      )}
                      {meritLabel && (
                        <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-blue-700 ring-1 ring-blue-200 dark:bg-slate-900 dark:text-blue-300 dark:ring-slate-700">
                          {meritLabel}
                        </span>
                      )}
                    </div>
                  )}
                  <p className="mt-2 text-slate-600 dark:text-slate-300">{sch.criteria}</p>
                </div>
              );
            })
          )}
        </div>

        <div className="rounded-xl border border-blue-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-blue-600" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Eligibility &amp; Required Documents
            </h2>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            <strong>Eligibility:</strong> {offering.eligibility} (Min GPA: {offering.minGpa}, Entrance: {offering.entranceExam})
          </p>
          <ul className="mt-3 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
            {offering.requiredDocuments.map((doc) => (
              <li key={doc} className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-blue-600" />
                <span>{doc}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-600">
            <Briefcase className="inline h-3.5 w-3.5 mr-1 text-blue-600" />
            <strong>Career Prospects:</strong> {offering.careerProspects}
          </div>
        </div>
      </div>

      {/* Interactive Scholarship Estimator & Net Fee Calculator */}
      <ScholarshipCalculator offering={offering} />

      {/* Career & Placement Outcomes */}


      {/* Syllabus Section */}
      <SyllabusViewer
        structureType={offering.program.structureType}
        durationUnits={offering.program.durationUnits}
        totalCreditHours={offering.program.totalCreditHours}
        syllabus={offering.program.syllabus}
      />

      {/* Campus Photo Gallery */}
      <CampusGallery
        institutionName={offering.college.name}
        images={offering.college.galleryImages}
      />
    </div>
  );
}
