import type { Claim, CostCategory } from '../types';
import { addDays, daysBetween, isIsoDate, todayIso } from './dates';
import { computeWorksheet, type Worksheet } from './lostIncome';

export const PROOF_OF_LOSS_DAYS = 30;

export interface ClaimTotals {
  costsByCategory: Record<CostCategory, number>;
  confirmedCostsCents: number;
  unconfirmedCount: number;
  worksheet: Worksheet;
  lostIncomeCents: number;
  totalClaimedCents: number;
  paidCents: number;
  heldBackCents: number;
  outstandingCents: number;
  proofOfLossDue: string | null;
  daysToProofOfLoss: number | null;
}

export function computeTotals(claim: Claim, today: string = todayIso()): ClaimTotals {
  const costsByCategory: Record<CostCategory, number> = { repairs: 0, stock_equipment: 0, extra_expense: 0 };
  let unconfirmedCount = 0;
  for (const c of claim.costs) {
    if (c.confirmed) costsByCategory[c.category] += c.amountCents;
    else unconfirmedCount += 1;
  }
  const confirmedCostsCents = costsByCategory.repairs + costsByCategory.stock_equipment + costsByCategory.extra_expense;

  const worksheet = computeWorksheet({
    sales: claim.sales,
    lossDate: claim.lossDate,
    closedFrom: claim.closedFrom,
    closedTo: claim.closedTo,
    stoppedCosts: claim.stoppedCosts,
    growthOverride: claim.growthOverride,
  });
  const lostIncomeCents = worksheet.valid ? worksheet.lostIncomeCents : 0;

  let paidCents = 0;
  let heldBackCents = 0;
  for (const p of claim.payments) {
    if (p.type === 'held_back') heldBackCents += p.amountCents;
    else paidCents += p.amountCents;
  }

  const totalClaimedCents = confirmedCostsCents + lostIncomeCents;
  const proofOfLossDue = isIsoDate(claim.lossDate) ? addDays(claim.lossDate, claim.proofOfLossDays || PROOF_OF_LOSS_DAYS) : null;

  return {
    costsByCategory,
    confirmedCostsCents,
    unconfirmedCount,
    worksheet,
    lostIncomeCents,
    totalClaimedCents,
    paidCents,
    heldBackCents,
    outstandingCents: totalClaimedCents - paidCents,
    proofOfLossDue,
    daysToProofOfLoss: proofOfLossDue ? daysBetween(today, proofOfLossDue) : null,
  };
}
