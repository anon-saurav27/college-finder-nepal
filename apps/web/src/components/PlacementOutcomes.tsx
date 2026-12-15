import React from 'react';
import { Briefcase, Building2, TrendingUp } from 'lucide-react';

function getPlacementProfile(careerProspects = '', programName = '') {
  const hay = `${careerProspects} ${programName}`.toLowerCase();

  if (
    hay.includes('software') ||
    hay.includes('csit') ||
    hay.includes('bca') ||
    hay.includes('bit') ||
    hay.includes('computing') ||
    hay.includes('ai')
  ) {
    return {
      placementRate: '88% within 6 months',
      salaryRange: 'NPR 45,000 – 1,25,000 / mo (Entry)',
      partners: ['Fusemachines Nepal', 'Cotiviti Nepal', 'Leapfrog Technology', 'Cedar Gate Services', 'LogPoint Nepal', 'F1Soft Group'],
    };
  }

  if (hay.includes('civil') || hay.includes('engineering') || hay.includes('hydropower')) {
    return {
      placementRate: '84% within 6 months',
      salaryRange: 'NPR 40,000 – 1,10,000 / mo (Entry)',
      partners: ['Nepal Electricity Authority', 'Independent Power Producers (IPPAN)', 'Silt Consultants', 'HydroConsult Engineering', 'Department of Roads'],
    };
  }

  if (hay.includes('mbbs') || hay.includes('nursing') || hay.includes('medical') || hay.includes('pharmacy') || hay.includes('health')) {
    return {
      placementRate: '93% clinical & hospital placement',
      salaryRange: 'NPR 48,000 – 1,35,000 / mo (Entry)',
      partners: ['TUTH Teaching Hospital', 'Grande International Hospital', 'Mediciti Hospital', 'Dhulikhel Hospital', 'Patan Hospital'],
    };
  }

  if (hay.includes('bba') || hay.includes('mba') || hay.includes('bbs') || hay.includes('management') || hay.includes('bank')) {
    return {
      placementRate: '86% corporate & banking placement',
      salaryRange: 'NPR 35,000 – 95,000 / mo (Entry)',
      partners: ['Nabil Bank', 'NIC Asia Bank', 'Global IME Bank', 'Unilever Nepal', 'Chaudhary Group (CG Corp Global)'],
    };
  }

  return {
    placementRate: '82% alumni career transition',
    salaryRange: 'NPR 35,000 – 90,000 / mo (Entry)',
    partners: ['Leading Private Enterprises', 'Development INGOs in Nepal', 'Nepal Public Service Pathways', 'Academic & Research Labs'],
  };
}

export function PlacementOutcomes({
  careerProspects,
  programName,
  collegeName,
}: {
  careerProspects?: string | null;
  programName?: string | null;
  collegeName?: string | null;
}) {
  const profile = getPlacementProfile(careerProspects || '', programName || '');
  const tracks = (careerProspects || 'Industry Specialist, Project Manager, Research Lead')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 6);

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
            <TrendingUp className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-serif text-lg font-semibold text-slate-900 dark:text-white">
              Career &amp; Placement Outcomes
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Typical Nepal industry hiring pathways{collegeName ? ` for ${collegeName}` : ''}.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-full bg-emerald-50 px-3 py-1 font-semibold tabular-nums text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
            {profile.placementRate}
          </span>
          <span className="rounded-full bg-blue-50 px-3 py-1 font-semibold tabular-nums text-blue-800 dark:bg-slate-800 dark:text-blue-300">
            {profile.salaryRange}
          </span>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
        <div>
          <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Briefcase className="h-3.5 w-3.5 text-blue-700" /> Graduate Career Tracks
          </h3>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {tracks.map((role) => (
              <span
                key={role}
                className="rounded-xl border border-slate-200 bg-[#FAFAFA] px-3 py-1.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {role}
              </span>
            ))}
          </div>
        </div>

        <div>
          <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Building2 className="h-3.5 w-3.5 text-blue-700" /> Representative Nepal Employers &amp; Internship Partners
          </h3>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {profile.partners.map((partner) => (
              <span
                key={partner}
                className="rounded-xl border border-blue-100 bg-blue-50/70 px-3 py-1.5 text-xs font-medium text-blue-900 dark:border-slate-700 dark:bg-slate-800 dark:text-blue-300"
              >
                {partner}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
