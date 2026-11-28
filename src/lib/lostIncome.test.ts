import { describe, expect, it } from 'vitest';
import { computeWorksheet, DAYS_PER_MONTH } from './lostIncome';
import { computeTotals } from './claimTotals';
import { addDays, dateRange } from './dates';
import { parseSalesCsv } from './csv';
import { emptyClaim } from './store';
import type { Claim, SalesRecord } from '../types';

/** Flat sales: `perDay` cents every day across the range. */
function flatSales(from: string, to: string, perDay: number): SalesRecord[] {
  return dateRange(from, to).map((date) => ({ date, amountCents: perDay }));
}

describe('computeWorksheet', () => {
  const lossDate = '2026-11-02';
  const closedFrom = '2026-11-03';
  const closedTo = '2026-11-09'; // 7 days

  it('matches a hand calculation with last-year data and measured growth', () => {
    // Last year: $1,000/day. This year before the loss: $1,100/day (10% growth). Closed: $0.
    const sales = [
      ...flatSales('2025-01-01', '2025-12-31', 100_000),
      ...flatSales('2026-01-01', '2026-11-02', 110_000),
    ];
    const ws = computeWorksheet({ sales, lossDate, closedFrom, closedTo, stoppedCosts: [], growthOverride: null });
    expect(ws.valid).toBe(true);
    expect(ws.method).toBe('last_year');
    expect(ws.closureDays).toBe(7);
    // The 90 days before the loss are all in 2026 ($1,100/day); the same days a year earlier are all 2025 ($1,000/day).
    expect(ws.growthRate).toBeCloseTo(0.1, 10);
    expect(ws.lastYearBaseCents).toBe(700_000); // 7 x $1,000
    expect(ws.expectedSalesCents).toBe(770_000); // x 1.10
    expect(ws.actualSalesCents).toBe(0);
    expect(ws.lostIncomeCents).toBe(770_000);
  });

  it('subtracts actual sales and prorated stopped costs', () => {
    const sales = [
      ...flatSales('2025-01-01', '2025-12-31', 100_000),
      ...flatSales('2026-01-01', '2026-11-02', 100_000),
      { date: '2026-11-09', amountCents: 30_000 }, // a little takeout on the last day
    ];
    const stoppedCosts = [
      { id: 'a', name: 'Ingredients', monthlyCents: 1_000_000, stopped: true },
      { id: 'b', name: 'Rent', monthlyCents: 500_000, stopped: false },
    ];
    const ws = computeWorksheet({ sales, lossDate, closedFrom, closedTo, stoppedCosts, growthOverride: null });
    const stopped = (1_000_000 * 7) / DAYS_PER_MONTH;
    expect(ws.growthRate).toBeCloseTo(0, 10);
    expect(ws.actualSalesCents).toBe(30_000);
    expect(ws.stoppedCostsCents).toBe(Math.round(stopped));
    expect(ws.lostIncomeCents).toBe(Math.round(700_000 - 30_000 - stopped));
  });

  it('uses the growth override when set', () => {
    const sales = [
      ...flatSales('2025-01-01', '2025-12-31', 100_000),
      ...flatSales('2026-01-01', '2026-11-02', 200_000),
    ];
    const ws = computeWorksheet({ sales, lossDate, closedFrom, closedTo, stoppedCosts: [], growthOverride: 0.05 });
    expect(ws.growthSource).toBe('override');
    expect(ws.expectedSalesCents).toBe(735_000);
  });

  it('falls back to the recent daily average without last-year data', () => {
    const sales = flatSales(addDays(lossDate, -90), addDays(lossDate, -1), 50_000);
    const ws = computeWorksheet({ sales, lossDate, closedFrom, closedTo, stoppedCosts: [], growthOverride: null });
    expect(ws.method).toBe('recent_average');
    expect(ws.expectedSalesCents).toBe(350_000);
    expect(ws.lostIncomeCents).toBe(350_000);
  });

  it('never shows a negative loss', () => {
    const sales = [
      ...flatSales('2025-01-01', '2025-12-31', 10_000),
      ...flatSales('2026-01-01', '2026-11-30', 10_000),
    ];
    const stoppedCosts = [{ id: 'a', name: 'Big cost', monthlyCents: 10_000_000, stopped: true }];
    const ws = computeWorksheet({ sales, lossDate, closedFrom, closedTo, stoppedCosts, growthOverride: null });
    expect(ws.rawLostIncomeCents).toBeLessThan(0);
    expect(ws.lostIncomeCents).toBe(0);
  });

  it('explains what is missing', () => {
    const ws = computeWorksheet({ sales: [], lossDate, closedFrom, closedTo, stoppedCosts: [], growthOverride: null });
    expect(ws.valid).toBe(false);
    expect(ws.problems[0]).toMatch(/Import past sales/);
  });
});

describe('computeTotals', () => {
  it('adds confirmed costs and lost income, then subtracts payments', () => {
    const claim: Claim = {
      ...emptyClaim(),
      businessName: 'Test',
      lossDate: '2026-11-02',
      closedFrom: '2026-11-03',
      closedTo: '2026-11-09',
      costs: [
        { id: '1', vendor: 'A', date: '2026-11-04', amountCents: 100_00, category: 'repairs', confirmed: true },
        { id: '2', vendor: 'B', date: '2026-11-04', amountCents: 50_00, category: 'extra_expense', confirmed: true },
        { id: '3', vendor: 'C', date: '2026-11-04', amountCents: 999_00, category: 'repairs', confirmed: false },
      ],
      payments: [
        { id: 'p1', type: 'advance', amountCents: 60_00, date: '2026-11-10' },
        { id: 'p2', type: 'held_back', amountCents: 20_00, date: '2026-11-10' },
      ],
    };
    const t = computeTotals(claim, '2026-11-12');
    expect(t.confirmedCostsCents).toBe(150_00);
    expect(t.unconfirmedCount).toBe(1);
    expect(t.totalClaimedCents).toBe(150_00);
    expect(t.paidCents).toBe(60_00);
    expect(t.heldBackCents).toBe(20_00);
    expect(t.outstandingCents).toBe(90_00);
    expect(t.proofOfLossDue).toBe('2026-12-02');
    expect(t.daysToProofOfLoss).toBe(20);
  });
});

describe('parseSalesCsv', () => {
  it('reads date and amount columns in common formats and merges duplicate days', () => {
    const csv = 'Date,Net Sales\n2026-01-01,"$1,200.50"\n2026-01-01,99.50\n01/02/2026,300\nbad,row\n';
    const result = parseSalesCsv(csv);
    expect(result.records).toEqual([
      { date: '2026-01-01', amountCents: 130_000 },
      { date: '2026-01-02', amountCents: 30_000 },
    ]);
    expect(result.skipped).toBe(1);
  });
});
