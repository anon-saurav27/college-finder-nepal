import { z } from 'zod';

export const admissionAwardInputSchema = z.object({
  scholarshipPct: z.number().int().min(0).max(100),
  feeWaiver: z.number().int().nonnegative().safe(),
});

export type AdmissionAwardInput = z.infer<typeof admissionAwardInputSchema>;

interface ProgramFees {
  totalEstimatedFee: number;
  admissionFee: number;
  otherFees: number;
  currency: string;
}

export function calculateAdmissionAward(fees: ProgramFees, input: AdmissionAwardInput) {
  const gross = Math.round(fees.totalEstimatedFee * 100);
  const fixed = Math.round((fees.admissionFee + fees.otherFees) * 100);
  const tuition = gross - fixed;
  if (!Number.isSafeInteger(gross) || !Number.isSafeInteger(fixed) || gross <= 0 || fixed < 0 || tuition < 0) {
    throw new Error('Publish a program fee total that covers admission and other fixed fees before assigning an award.');
  }
  const scholarship = Math.round(tuition * input.scholarshipPct / 100);
  const balance = gross - scholarship;
  if (input.feeWaiver * 100 > balance) {
    throw new Error('The additional fee waiver exceeds the remaining program fee.');
  }
  return {
    ...input, currency: fees.currency, programFee: gross / 100, eligibleTuition: tuition / 100,
    scholarshipAmount: scholarship / 100, payable: (balance - input.feeWaiver * 100) / 100,
  };
}

export type AdmissionAward = ReturnType<typeof calculateAdmissionAward>;
