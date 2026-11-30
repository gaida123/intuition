// Dashboard sentences, built from the claim and its totals: where the claim is, the money so far and the dates coming up.

import type { Claim } from '../types';
import { buildRows } from '../ui/KeyDates';
import { inDays, money, moneyWhole, shortInsurer } from './format';
import { claimSteps } from './steps';
import type { Totals } from './totals';

/** "Step 1 of 5: Get your claim ready." */
export function stepLine(claim: Claim, totals: Totals): string {
  const steps = claimSteps(claim, totals);
  const k = steps.findIndex((s) => s.state === 'now');
  return k === -1 ? 'Every step is done.' : `Step ${k + 1} of ${steps.length}: ${steps[k].title}.`;
}

/** "Coastal Mutual has paid you $16,000 so far." and "You have asked for $22,684.50 more." The rest is not approved yet, so it is described as asked for, never as a debt. */
export function moneyLines(claim: Claim, totals: Totals): string[] {
  const insurer = shortInsurer(claim.policy.insurer) || 'Your insurer';
  const paid = totals.paidCents > 0 ? `${insurer} has paid you ${moneyWhole(totals.paidCents)} so far.` : 'No money paid yet.';
  const left =
    totals.remainingCents > 0
      ? `You have asked for ${money(totals.remainingCents)} more.`
      : totals.paidCents > 0
        ? 'You have been paid everything you asked for.'
        : 'You have not asked for any money yet.';
  return [paid, left];
}

/** Dates still ahead, soonest first: "Jordan’s question: in 2 days (Dec 1)". */
export function comingUp(claim: Claim, totals: Totals): string[] {
  return buildRows(claim, totals)
    .filter((r) => !r.done && r.marks[0].from >= totals.today)
    .sort((a, b) => a.marks[0].from.localeCompare(b.marks[0].from))
    .map((r) => `${r.name}: ${inDays(r.marks[0].from, totals.today)}`);
}
