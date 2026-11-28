import { describe, expect, it } from 'vitest';
import { computeInsights, readiness } from './insights';
import { computeTotals } from './claimTotals';
import { demoClaimBase } from './demoData';
import { emptyClaim } from './store';
import type { Claim } from '../types';

const TODAY = '2026-11-28';
const run = (claim: Claim, today = TODAY) => computeInsights(claim, computeTotals(claim, today), today);
const ids = (claim: Claim, today = TODAY) => run(claim, today).map((i) => i.id);

describe('computeInsights', () => {
  it('flags the demo claim\'s near deadline, missing costs and held-back money, most urgent first', () => {
    const claim: Claim = { ...demoClaimBase(), costs: [] };
    const list = run(claim);
    expect(list.map((i) => i.id)).toEqual(expect.arrayContaining(['deadline', 'no-costs', 'held-back', 'req-rq-1', 'req-rq-3']));
    expect(list.find((i) => i.id === 'deadline')?.severity).toBe('urgent'); // due Dec 2 = 4 days
    const order = list.map((i) => i.severity);
    expect(order).toEqual([...order].sort((a, b) => ['urgent', 'warn', 'info'].indexOf(a) - ['urgent', 'warn', 'info'].indexOf(b)));
  });

  it('catches duplicates, costs without receipts and costs before the loss', () => {
    const claim: Claim = {
      ...emptyClaim(),
      businessName: 'Test',
      claimNumber: 'X1',
      lossDate: '2026-11-02',
      costs: [
        { id: '1', vendor: 'Acme ', date: '2026-11-04', amountCents: 500_00, category: 'repairs', confirmed: true, fileId: 'f1' },
        { id: '2', vendor: 'acme', date: '2026-11-05', amountCents: 500_00, category: 'repairs', confirmed: true, fileId: 'f2' },
        { id: '3', vendor: 'B', date: '2026-10-30', amountCents: 80_00, category: 'extra_expense', confirmed: true },
      ],
    };
    const list = run(claim);
    expect(list.map((i) => i.id)).toEqual(expect.arrayContaining(['duplicates', 'no-receipt', 'before-loss', 'income']));
    expect(list.find((i) => i.id === 'no-receipt')?.title).toContain('$80.00');
    expect(list.map((i) => i.id)).not.toContain('claim-number');
  });

  it('suggests a follow-up after 3 quiet weeks with money owed', () => {
    const claim: Claim = {
      ...emptyClaim(),
      lossDate: '2026-10-01',
      costs: [{ id: '1', vendor: 'A', date: '2026-10-02', amountCents: 1000_00, category: 'repairs', confirmed: true, fileId: 'f' }],
      payments: [{ id: 'p', type: 'advance', amountCents: 100_00, date: '2026-11-01' }],
    };
    expect(ids(claim, '2026-11-21')).not.toContain('follow-up'); // 20 days
    expect(ids(claim, '2026-11-22')).toContain('follow-up'); // 21 days
  });

  it('uses the policy\'s proof-of-loss window when given', () => {
    const claim: Claim = { ...emptyClaim(), lossDate: '2026-11-01', proofOfLossDays: 60 };
    expect(computeTotals(claim, TODAY).proofOfLossDue).toBe('2026-12-31');
    expect(ids(claim)).not.toContain('deadline'); // 33 days away
  });
});

describe('readiness', () => {
  it('scores an empty claim at 0 and counts the package download', () => {
    const claim = emptyClaim();
    expect(readiness(claim, computeTotals(claim, TODAY)).percent).toBe(0);
    const withPkg = { ...claim, packageDownloadedAt: TODAY };
    expect(readiness(withPkg, computeTotals(withPkg, TODAY)).percent).toBe(14); // 1 of 7
  });
});
