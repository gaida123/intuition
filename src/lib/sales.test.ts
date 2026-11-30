import { describe, expect, it } from 'vitest';
import { addDays, dateRange } from './dates';
import { buildSales } from './sales';
import type { Incident } from '../types';

const incident: Incident = {
  cause: 'Water, burst pipe', dateOfLoss: '2026-11-02', description: '', closed: true,
  closedFrom: '2026-11-03', reopened: '2026-11-23', stillClosed: false, photos: [],
};

/** $1,000 a day, then $1,100 a day from 364 days before the loss (10% growth), $0 while closed. */
function history() {
  return dateRange('2024-11-01', '2026-11-27').map((date) => {
    const thisYear = date >= addDays(incident.dateOfLoss, -364);
    const closed = date >= incident.closedFrom && date < incident.reopened;
    return { date, amountCents: closed ? 0 : thisYear ? 110_000 : 100_000 };
  });
}

describe('buildSales', () => {
  it('measures growth and counts usual minus actual from the loss until sales recover', () => {
    const r = buildSales('sales.csv', { records: history(), skipped: 0, dateColumn: 'date', amountColumn: 'net_sales' }, incident, '2026-11-29');
    if (!r.ok) throw new Error(r.reason);
    expect(r.sales.growth).toBeCloseTo(0.1, 3);
    expect(r.sales.daysImported).toBe(757);
    const usualDays = r.sales.daily.filter((d) => d.usualCents !== undefined);
    expect(usualDays[0].date).toBe('2026-11-02');
    // Recovery runs 5 days past reopening, but the export stops on Nov 27.
    expect(usualDays[usualDays.length - 1].date).toBe('2026-11-27');
    // Usual = last year's $1,100 x 1.1 = $1,210. 20 closed days sold $0; the 6 open days in the window sold $1,100.
    const lost = usualDays.reduce((s, d) => s + d.usualCents! - d.actualCents, 0);
    expect(usualDays).toHaveLength(26);
    expect(lost).toBe(20 * 121_000 + 6 * 11_000);
  });

  it('explains what is missing instead of guessing', () => {
    const short = history().filter((r) => r.date >= '2026-01-01');
    const r = buildSales('sales.csv', { records: short, skipped: 0, dateColumn: 'date', amountColumn: 'net_sales' }, incident, '2026-11-29');
    expect(r.ok).toBe(false);
  });
});
