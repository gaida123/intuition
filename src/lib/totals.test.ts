// The demo's figures must match the design spec exactly, and every screen must use the same numbers.
import { describe, expect, it } from 'vitest';
import { demoClaim } from './demo';
import { money } from './format';
import { computeTotals } from './totals';

describe('Ruben’s Store demo totals', () => {
  const t = computeTotals(demoClaim());

  it('matches the figures in the design spec', () => {
    expect(money(t.lostIncomeCents)).toBe('$36,172.00');
    expect(money(t.costsCents)).toBe('$2,512.50');
    expect(money(t.totalClaimedCents)).toBe('$38,684.50');
    expect(money(t.paidCents)).toBe('$16,000.00');
    expect(money(t.remainingCents)).toBe('$22,684.50');
    expect(t.receiptsToReview).toBe(3);
    expect(t.daysClosed).toBe(21);
    expect(t.today).toBe('2026-11-29');
  });

  it('blocks sending on the open request and the receipts to review', () => {
    expect(t.blockers.map((b) => b.kind)).toEqual(['request', 'receipts']);
  });

  it('never subtracts the deductible and ignores payments while "not yet" is chosen', () => {
    const c = demoClaim();
    expect(computeTotals({ ...c, paidYet: false }).remainingCents).toBe(t.totalClaimedCents);
  });

  it('counts an unread receipt as zero until its total is typed', () => {
    const c = demoClaim();
    const typed = { ...c, receipts: c.receipts.map((r) => (r.amountCents === null ? { ...r, amountCents: 5_000 } : r)) };
    expect(computeTotals(typed).costsCents).toBe(t.costsCents + 5_000);
  });

  it('shows what is paid and what is still to come, never below zero', () => {
    const c = demoClaim();
    expect(t.paidCents + t.remainingCents).toBe(t.totalClaimedCents);
    const notYet = computeTotals({ ...c, paidYet: false });
    expect(notYet.paidCents).toBe(0);
    expect(notYet.remainingCents).toBe(t.totalClaimedCents);
    const overpaid = computeTotals({ ...c, payments: [{ ...c.payments[0], amountCents: t.totalClaimedCents + 100_000 }] });
    expect(overpaid.paidCents).toBe(t.totalClaimedCents + 100_000);
    expect(overpaid.remainingCents).toBe(0);
  });
});
