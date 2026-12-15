'use client';

import { useState } from 'react';
import { admissionAwardInputSchema, calculateAdmissionAward, type AdmissionAward } from '@collegenepal/shared';
import type { OfferingItem } from '@/lib/api-data';

export function AwardSummary({ award }: { award: AdmissionAward }) {
  const amount = (value: number) => `${award.currency} ${value.toLocaleString('en-NP')}`;
  return (
    <dl className="my-2 space-y-1 text-sm tabular-nums">
      {[
        ['Program fee', amount(award.programFee)],
        [`Tuition scholarship (${award.scholarshipPct}%)`, amount(award.scholarshipAmount)],
        ['Additional fee waiver', amount(award.feeWaiver)],
        ['Program fee payable', amount(award.payable)],
      ].map(([label, value]) => (
        <div key={label} className="flex justify-between gap-4 last:border-t last:pt-1 last:font-bold">
          <dt>{label}</dt><dd className="whitespace-nowrap">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function CollegeAwardApproval({ fees, disabled, onApprove }: {
  fees: OfferingItem['feeStructure'];
  disabled: boolean;
  onApprove: (award?: AdmissionAward) => void;
}) {
  const [percent, setPercent] = useState('0');
  const [waiver, setWaiver] = useState('0');
  const hasFees = fees.totalEstimatedFee > 0 && fees.totalEstimatedFee >= fees.admissionFee + fees.otherFees;
  let award: AdmissionAward | undefined;
  let error = '';
  if (hasFees) {
    const input = admissionAwardInputSchema.safeParse({ scholarshipPct: Number(percent), feeWaiver: Number(waiver) });
    if (!input.success) error = 'Enter a whole scholarship percentage (0–100) and a nonnegative whole fee waiver.';
    else {
      try { award = calculateAdmissionAward(fees, input.data); }
      catch (err) { error = (err as Error).message; }
    }
  }
  const inputClass = 'mt-1 w-full rounded-lg border border-slate-300 px-2 py-1 dark:border-slate-700 dark:bg-slate-800';
  return (
    <fieldset disabled={disabled} className="min-w-56 space-y-2 text-xs">
      <legend className="font-semibold">Admission award</legend>
      {hasFees ? <>
        <label className="block">Tuition scholarship (%)
          <input className={inputClass} type="number" min="0" max="100" step="1" value={percent} onChange={e => setPercent(e.target.value)} />
        </label>
        <label className="block">Additional fee waiver ({fees.currency})
          <input className={inputClass} type="number" min="0" step="1" value={waiver} onChange={e => setWaiver(e.target.value)} />
        </label>
        <p className="text-slate-500">The scholarship applies to tuition. The waiver reduces the remaining program fee.</p>
        {award && <AwardSummary award={award} />}
        {error && <p role="alert" className="text-red-700">{error}</p>}
      </> : <p>Publish a complete program fee to offer a scholarship or waiver. You can still approve admission.</p>}
      <button type="button" disabled={Boolean(error)} onClick={() => onApprove(award)}
        className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">
        Approve &amp; notify student
      </button>
    </fieldset>
  );
}
