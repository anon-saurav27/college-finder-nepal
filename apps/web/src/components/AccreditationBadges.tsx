import React from 'react';
import { ShieldCheck } from 'lucide-react';

export function AccreditationBadges({
  accreditations,
  accreditationBody,
  max = 3,
}: {
  accreditations?: string[] | null;
  accreditationBody?: string | null;
  max?: number;
}) {
  const combined = Array.from(
    new Set(
      [
        ...(Array.isArray(accreditations) ? accreditations : []),
        ...(accreditationBody ? [accreditationBody] : []),
      ]
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  ).slice(0, max);

  if (combined.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-1.5" aria-label="Official Accreditations">
      {combined.map((badge) => (
        <span
          key={badge}
          className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50/90 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/60 dark:text-emerald-300"
        >
          <ShieldCheck className="h-3 w-3 shrink-0" />
          <span>{badge}</span>
        </span>
      ))}
    </div>
  );
}
