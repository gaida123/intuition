// Dashboard sentences for the demo claim and the edge cases: nothing paid, partly paid, fully paid, nothing ahead.
import { describe, expect, it } from 'vitest';
import type { Claim } from '../types';
import { comingUp, moneyLines, stepLine } from './dashboard';
import { demoClaim, emptyClaim } from './demo';
import { computeTotals } from './totals';

const lines = (c: Claim) => moneyLines(c, computeTotals(c));
const dates = (c: Claim) => comingUp(c, computeTotals(c));
const step = (c: Claim) => stepLine(c, computeTotals(c));

describe('dashboard sentences', () => {
  it('says which step the claim is on', () => {
    expect(step(demoClaim())).toBe('Step 1 of 5: Get your claim ready.');
    expect(step({ ...demoClaim(), sentOn: '2026-11-29', stage: 'review' })).toBe('Step 4 of 5: Coastal Mutual checks it and decides.');
    expect(step({ ...demoClaim(), sentOn: '2026-11-29', stage: 'paid' })).toBe('Every step is done.');
  });

  it('puts the money in sentences when partly paid', () => {
    expect(lines(demoClaim())).toEqual(['Coastal Mutual has paid you $16,000 so far.', 'You have asked for $22,684.50 more.']);
  });

  it('says when nothing is paid yet', () => {
    expect(lines({ ...demoClaim(), paidYet: false })).toEqual(['No money paid yet.', 'You have asked for $38,684.50 more.']);
    expect(lines(emptyClaim('Sam Lee', 'sam@example.com'))).toEqual(['No money paid yet.', 'You have not asked for any money yet.']);
  });

  it('says when everything asked for is paid', () => {
    const c = demoClaim();
    const full = { ...c, payments: [{ ...c.payments[0], amountCents: computeTotals(c).totalClaimedCents }] };
    expect(lines(full)).toEqual(['Coastal Mutual has paid you $38,685 so far.', 'You have been paid everything you asked for.']);
  });

  it('lists only the dates still ahead, soonest first', () => {
    const c = demoClaim();
    expect(dates(c)).toEqual(['Jordan’s question: in 2 days (Dec 1)', 'Last day to send your claim: in 24 days (Dec 23)']);
    expect(dates({ ...c, requests: c.requests.map((r) => ({ ...r, status: 'answered' as const })) })).toEqual(['Last day to send your claim: in 24 days (Dec 23)']);
    expect(dates({ ...c, sentOn: '2026-11-29' })).toEqual(['Jordan’s question: in 2 days (Dec 1)']);
    expect(dates(emptyClaim('Sam Lee', 'sam@example.com'))).toEqual([]);
  });
});
