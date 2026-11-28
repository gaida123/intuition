// Turns a claim into a ranked list of things the owner should do next. Plain rules, no AI,
// so every insight can be explained and checked.

import type { Screen } from '../App';
import type { Claim } from '../types';
import type { ClaimTotals } from './claimTotals';
import { daysBetween, prettyDate, todayIso } from './dates';
import { formatCents } from './money';

export type Severity = 'urgent' | 'warn' | 'info';

export interface Insight {
  id: string;
  severity: Severity;
  title: string;
  detail: string;
  action?: { label: string; screen: Screen };
}

const ORDER: Record<Severity, number> = { urgent: 0, warn: 1, info: 2 };
/** Days without a payment before we suggest chasing the insurer. */
export const FOLLOW_UP_AFTER_DAYS = 21;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function computeInsights(claim: Claim, totals: ClaimTotals, today: string = todayIso()): Insight[] {
  const out: Insight[] = [];
  const add = (i: Insight) => out.push(i);
  const confirmed = claim.costs.filter((c) => c.confirmed);

  // Deadlines
  const days = totals.daysToProofOfLoss;
  if (days !== null && totals.proofOfLossDue) {
    const due = prettyDate(totals.proofOfLossDue);
    if (days < 0) {
      add({ id: 'deadline', severity: 'urgent', title: `Proof of loss is ${plural(-days, 'day')} late`, detail: `It was usually due ${due}. Send your package now and ask your adjuster to confirm they'll accept it.`, action: { label: 'Build package', screen: 'package' } });
    } else if (days <= 7) {
      add({ id: 'deadline', severity: 'urgent', title: `Proof of loss due in ${plural(days, 'day')}`, detail: `Due ${due}. Get your package to the adjuster before then.`, action: { label: 'Build package', screen: 'package' } });
    } else if (days <= 14) {
      add({ id: 'deadline', severity: 'warn', title: `Proof of loss due in ${days} days`, detail: `Due ${due}. Aim to finish receipts and lost income this week.`, action: { label: 'Build package', screen: 'package' } });
    }
  }

  for (const r of claim.requests.filter((x) => !x.done)) {
    const left = daysBetween(today, r.dueDate);
    if (left < 0) {
      add({ id: `req-${r.id}`, severity: 'urgent', title: `Overdue for the insurer: ${r.description}`, detail: `Was due ${prettyDate(r.dueDate)}. Send it, or ask for more time in writing.`, action: { label: 'Draft email', screen: 'package' } });
    } else if (left <= 7) {
      add({ id: `req-${r.id}`, severity: 'warn', title: `Due soon: ${r.description}`, detail: `The insurer needs this by ${prettyDate(r.dueDate)} (${plural(left, 'day')}).` });
    }
  }

  // Costs
  if (claim.costs.length === 0) {
    add({ id: 'no-costs', severity: 'urgent', title: 'No costs logged yet', detail: 'Upload every repair invoice, replacement receipt and extra cost since the damage. Nothing gets paid that isn\'t logged.', action: { label: 'Upload receipts', screen: 'costs' } });
  }
  if (totals.unconfirmedCount > 0) {
    add({ id: 'unconfirmed', severity: 'warn', title: `${plural(totals.unconfirmedCount, 'receipt')} waiting for review`, detail: 'They don\'t count toward your claim until you check and confirm them.', action: { label: 'Review', screen: 'costs' } });
  }
  const noReceipt = confirmed.filter((c) => !c.fileId);
  if (noReceipt.length > 0) {
    const sum = noReceipt.reduce((a, c) => a + c.amountCents, 0);
    add({ id: 'no-receipt', severity: 'warn', title: `${formatCents(sum)} in costs has no receipt`, detail: `${plural(noReceipt.length, 'cost')} without proof attached. Adjusters often hold these back until they see a receipt.`, action: { label: 'Attach receipts', screen: 'costs' } });
  }
  const seen = new Map<string, number>();
  for (const c of confirmed) {
    const key = `${c.vendor.trim().toLowerCase()}|${c.amountCents}`;
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  const dupes = [...seen.values()].filter((n) => n > 1).length;
  if (dupes > 0) {
    add({ id: 'duplicates', severity: 'warn', title: `${plural(dupes, 'possible duplicate')} in your cost log`, detail: 'Same vendor and same amount more than once. Remove repeats so the adjuster trusts the rest.', action: { label: 'Check costs', screen: 'costs' } });
  }
  if (claim.lossDate) {
    const early = confirmed.filter((c) => c.date && c.date < claim.lossDate);
    if (early.length > 0) {
      add({ id: 'before-loss', severity: 'warn', title: `${plural(early.length, 'cost')} dated before the loss`, detail: `Insurers usually only cover costs from ${prettyDate(claim.lossDate)} on. Check those dates.`, action: { label: 'Check costs', screen: 'costs' } });
    }
  }

  // Lost income
  const ws = totals.worksheet;
  if (!ws.valid) {
    add({ id: 'income', severity: 'warn', title: 'Lost income isn\'t calculated yet', detail: ws.problems.join(' ') || 'Add your closure dates and past sales.', action: { label: 'Fix it', screen: 'income' } });
  } else {
    if (ws.method === 'recent_average') {
      add({ id: 'weak-history', severity: 'info', title: 'Add last year\'s sales for a stronger estimate', detail: 'With under a year of history we used your recent daily average. Same-time-last-year is harder for an adjuster to dispute.', action: { label: 'Import sales', screen: 'income' } });
    }
    if (claim.stoppedCosts.length === 0) {
      add({ id: 'stopped', severity: 'info', title: 'List the costs that stopped while closed', detail: 'Adjusters deduct costs you saved (like ingredients). Listing them yourself makes your number easier to accept.', action: { label: 'Add costs', screen: 'income' } });
    }
    if (claim.closedTo >= today && ws.closureDays > 0) {
      add({ id: 'still-closed', severity: 'info', title: 'You\'re still closed', detail: `Lost income is running at about ${formatCents(Math.round(totals.lostIncomeCents / ws.closureDays))} a day. Update "closed until" the day you reopen.`, action: { label: 'Update dates', screen: 'details' } });
    }
  }
  if (claim.growthOverride !== null && !claim.growthNote.trim()) {
    add({ id: 'growth-note', severity: 'warn', title: 'Explain your growth rate', detail: 'You set your own growth rate. Add a one-line reason so the adjuster doesn\'t just reject it.', action: { label: 'Add reason', screen: 'income' } });
  }

  // Limits the owner entered (plain comparisons, not coverage advice)
  if (claim.propertyLimitCents && totals.confirmedCostsCents > claim.propertyLimitCents) {
    add({ id: 'property-limit', severity: 'warn', title: 'Costs are above the property limit you entered', detail: `${formatCents(totals.confirmedCostsCents)} logged vs a ${formatCents(claim.propertyLimitCents)} limit. Ask your adjuster or broker how the rest is handled.` });
  }
  if (claim.biLimitCents && totals.lostIncomeCents > claim.biLimitCents) {
    add({ id: 'bi-limit', severity: 'warn', title: 'Lost income is above the limit you entered', detail: `${formatCents(totals.lostIncomeCents)} estimated vs a ${formatCents(claim.biLimitCents)} business interruption limit. Confirm the limit with your broker.` });
  }

  // Money from the insurer
  if (totals.heldBackCents > 0) {
    add({ id: 'held-back', severity: 'warn', title: `${formatCents(totals.heldBackCents)} is held back`, detail: 'Find out exactly what the insurer needs to release it, then send it.', action: { label: 'Draft follow-up', screen: 'package' } });
  }
  if (totals.outstandingCents > 0 && claim.lossDate) {
    const paid = claim.payments.filter((p) => p.type !== 'held_back').map((p) => p.date).sort();
    const since = paid.at(-1) ?? claim.lossDate;
    const quiet = daysBetween(since, today);
    if (quiet >= FOLLOW_UP_AFTER_DAYS) {
      add({ id: 'follow-up', severity: 'warn', title: paid.length ? `No payment in ${quiet} days` : `No payment yet, ${quiet} days after the loss`, detail: `${formatCents(totals.outstandingCents)} is still owed. A short, polite follow-up usually gets a date.`, action: { label: 'Draft follow-up', screen: 'package' } });
    }
  }

  // Missing details
  if (!claim.claimNumber.trim()) {
    add({ id: 'claim-number', severity: 'warn', title: 'Add your claim number', detail: 'Put it on every email and document so nothing gets misfiled.', action: { label: 'Add it', screen: 'details' } });
  }
  if (!claim.adjusterEmail.trim() && !claim.adjusterPhone.trim()) {
    add({ id: 'adjuster', severity: 'info', title: 'Save your adjuster\'s contact', detail: 'You\'ll need it for every follow-up.', action: { label: 'Add contact', screen: 'details' } });
  }
  if (!claim.packageDownloadedAt && confirmed.length > 0 && ws.valid) {
    add({ id: 'package', severity: 'info', title: 'Your claim package is ready', detail: 'Download the PDF and send it to your adjuster with the follow-up email.', action: { label: 'Download', screen: 'package' } });
  }

  return out.sort((a, b) => ORDER[a.severity] - ORDER[b.severity]);
}

export interface ReadinessItem {
  label: string;
  done: boolean;
  go: Screen;
}

/** The steps a complete claim needs, in order. */
export function readiness(claim: Claim, totals: ClaimTotals): { items: ReadinessItem[]; percent: number } {
  const items: ReadinessItem[] = [
    { label: 'Business and policy details', done: Boolean(claim.businessName && claim.insurer && claim.claimNumber), go: 'details' },
    { label: 'Loss and closure dates', done: Boolean(claim.lossDate && claim.closedFrom && claim.closedTo), go: 'details' },
    { label: 'Receipts uploaded and confirmed', done: claim.costs.length > 0 && totals.unconfirmedCount === 0, go: 'costs' },
    { label: 'Past sales imported', done: claim.sales.length > 0, go: 'income' },
    { label: 'Costs that stopped while closed', done: claim.stoppedCosts.length > 0, go: 'income' },
    { label: 'Lost income calculated', done: totals.worksheet.valid, go: 'income' },
    { label: 'Claim package downloaded', done: Boolean(claim.packageDownloadedAt), go: 'package' },
  ];
  const percent = Math.round((items.filter((i) => i.done).length / items.length) * 100);
  return { items, percent };
}
