// Every figure on every screen comes from here, so the numbers always agree.
//   costs              = sum(receipts.amount ?? 0)
//   lostIncome         = sum(usual - actual) over days that have usual
//   totalClaimed       = costs + lostIncome
//   paid               = sum(payments.amount)
//   estimatedRemaining = totalClaimed - paid   (the deductible is shown as a note, never subtracted)

import type { Claim, InsurerRequest, Receipt, SalesDay } from '../types';
import { daysBetween, todayIso } from './dates';

export function lostIncomeCents(daily: SalesDay[] | undefined): number {
  if (!daily) return 0;
  return daily.reduce((sum, d) => (d.usualCents === undefined ? sum : sum + d.usualCents - d.actualCents), 0);
}

export interface Totals {
  costsCents: number;
  lostIncomeCents: number;
  totalClaimedCents: number;
  paidCents: number;
  remainingCents: number;
  receiptsToReview: number;
  openRequests: InsurerRequest[];
  /** Things that block sending the package, in the order they should be fixed. */
  blockers: Blocker[];
  daysClosed: number;
  today: string;
}

export type Blocker =
  | { kind: 'request'; request: InsurerRequest }
  | { kind: 'receipts'; count: number };

export function claimToday(claim: Claim): string {
  return claim.demoToday ?? todayIso();
}

export function needsReview(r: Receipt): boolean {
  return !r.confirmed;
}

/** Days closed, counting both ends: Nov 3 to Nov 23 is 21 days. */
export function daysClosed(claim: Claim, today = claimToday(claim)): number {
  const i = claim.incident;
  if (!i.closed || !i.closedFrom) return 0;
  const end = i.stillClosed || !i.reopened ? today : i.reopened;
  return Math.max(0, daysBetween(i.closedFrom, end) + 1);
}

/** The last day of the closure: the reopening date, or today while still closed. */
export function closedUntil(claim: Claim): string {
  const i = claim.incident;
  return i.stillClosed || !i.reopened ? claimToday(claim) : i.reopened;
}

export function computeTotals(claim: Claim): Totals {
  const today = claimToday(claim);
  const costsCents = claim.receipts.reduce((s, r) => s + (r.amountCents ?? 0), 0);
  const lost = lostIncomeCents(claim.sales?.daily);
  const paidCents = claim.paidYet ? claim.payments.reduce((s, p) => s + p.amountCents, 0) : 0;
  const totalClaimedCents = costsCents + lost;
  const receiptsToReview = claim.receipts.filter(needsReview).length;
  const openRequests = claim.requests.filter((r) => r.status === 'open');
  const blockers: Blocker[] = [
    ...openRequests.map((request) => ({ kind: 'request' as const, request })),
    ...(receiptsToReview ? [{ kind: 'receipts' as const, count: receiptsToReview }] : []),
  ];
  return {
    costsCents,
    lostIncomeCents: lost,
    totalClaimedCents,
    paidCents,
    remainingCents: Math.max(0, totalClaimedCents - paidCents),
    receiptsToReview,
    openRequests,
    blockers,
    daysClosed: daysClosed(claim, today),
    today,
  };
}
