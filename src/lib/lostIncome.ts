// Lost-income worksheet. Plain, transparent math that an owner or accountant can check by hand.
// This is an ESTIMATE: the policy wording decides the final calculation.

import type { SalesRecord, StoppedCost } from '../types';
import { addDays, dateRange, isIsoDate } from './dates';

/** Days in an average month, used to prorate monthly costs to the closure period. */
export const DAYS_PER_MONTH = 365 / 12;
/** Compare against the same weekday one year earlier (52 weeks). */
export const YEAR_OFFSET_DAYS = 364;
/** Window used to measure recent growth before the loss. */
export const GROWTH_WINDOW_DAYS = 90;
/** Share of days that must have data before we trust a window. */
export const MIN_COVERAGE = 0.8;

export type Method = 'last_year' | 'recent_average' | 'no_data';

export interface WorksheetInput {
  sales: SalesRecord[];
  lossDate: string;
  closedFrom: string;
  closedTo: string;
  stoppedCosts: StoppedCost[];
  growthOverride: number | null;
}

export interface Worksheet {
  valid: boolean;
  problems: string[];
  method: Method;
  closureDays: number;
  /** Sales in the matching days last year (cents), null when not enough data. */
  lastYearBaseCents: number | null;
  /** Average daily sales in the 90 days before the loss (cents/day). */
  recentDailyAverageCents: number | null;
  growthRate: number;
  growthSource: 'measured' | 'override' | 'none';
  expectedSalesCents: number;
  actualSalesCents: number;
  stoppedCostsCents: number;
  rawLostIncomeCents: number;
  lostIncomeCents: number;
  steps: string[];
}

function buildIndex(sales: SalesRecord[]): Map<string, number> {
  const index = new Map<string, number>();
  for (const row of sales) {
    index.set(row.date, (index.get(row.date) ?? 0) + row.amountCents);
  }
  return index;
}

function windowTotal(index: Map<string, number>, dates: string[]) {
  let total = 0;
  let present = 0;
  for (const d of dates) {
    const v = index.get(d);
    if (v !== undefined) {
      total += v;
      present += 1;
    }
  }
  return { total, present, coverage: dates.length ? present / dates.length : 0 };
}

const dollars = (cents: number) =>
  (cents / 100).toLocaleString('en-CA', { style: 'currency', currency: 'CAD' });

export function computeWorksheet(input: WorksheetInput): Worksheet {
  const problems: string[] = [];
  const steps: string[] = [];
  const empty: Worksheet = {
    valid: false,
    problems,
    method: 'no_data',
    closureDays: 0,
    lastYearBaseCents: null,
    recentDailyAverageCents: null,
    growthRate: 0,
    growthSource: 'none',
    expectedSalesCents: 0,
    actualSalesCents: 0,
    stoppedCostsCents: 0,
    rawLostIncomeCents: 0,
    lostIncomeCents: 0,
    steps,
  };

  if (!isIsoDate(input.lossDate)) problems.push('Add the date of loss.');
  if (!isIsoDate(input.closedFrom) || !isIsoDate(input.closedTo)) problems.push('Add the dates you were closed.');
  if (problems.length) return empty;
  if (input.closedTo < input.closedFrom) {
    problems.push('"Closed until" is before "Closed from".');
    return empty;
  }
  if (input.sales.length === 0) {
    problems.push('Import past sales to estimate lost income.');
    return empty;
  }

  const index = buildIndex(input.sales);
  const closure = dateRange(input.closedFrom, input.closedTo);
  const closureDays = closure.length;
  steps.push(`Closed ${closureDays} days (${input.closedFrom} to ${input.closedTo}).`);

  // 1. Baseline: same weekdays last year, or the recent daily average as a fallback.
  const lastYearDates = closure.map((d) => addDays(d, -YEAR_OFFSET_DAYS));
  const lastYear = windowTotal(index, lastYearDates);
  const preLoss = dateRange(addDays(input.lossDate, -GROWTH_WINDOW_DAYS), addDays(input.lossDate, -1));
  const recent = windowTotal(index, preLoss);
  const recentDailyAverageCents = recent.present > 0 ? recent.total / recent.present : null;

  let method: Method;
  let baseCents: number;
  let lastYearBaseCents: number | null = null;

  if (lastYear.coverage === 1) {
    method = 'last_year';
    lastYearBaseCents = lastYear.total;
    baseCents = lastYear.total;
    steps.push(`Sales in the same ${closureDays} weekdays last year: ${dollars(lastYear.total)}.`);
  } else if (recentDailyAverageCents !== null && recent.coverage >= MIN_COVERAGE) {
    method = 'recent_average';
    baseCents = recentDailyAverageCents * closureDays;
    steps.push(
      `Not enough sales from last year, so we used the average of the ${recent.present} days before the loss: ` +
        `${dollars(recentDailyAverageCents)} per day x ${closureDays} days = ${dollars(baseCents)}.`,
    );
  } else {
    problems.push(
      'Not enough sales history. Import at least the 90 days before the loss, or the same dates last year.',
    );
    return { ...empty, closureDays, recentDailyAverageCents };
  }

  // 2. Growth: last 90 days before the loss vs the same 90 days a year earlier.
  let growthRate = 0;
  let growthSource: Worksheet['growthSource'] = 'none';
  if (input.growthOverride !== null && Number.isFinite(input.growthOverride)) {
    growthRate = input.growthOverride;
    growthSource = 'override';
    steps.push(`Growth rate set by you: ${(growthRate * 100).toFixed(1)}%.`);
  } else if (method === 'last_year') {
    const preLossLastYear = windowTotal(
      index,
      preLoss.map((d) => addDays(d, -YEAR_OFFSET_DAYS)),
    );
    if (recent.coverage >= MIN_COVERAGE && preLossLastYear.coverage >= MIN_COVERAGE && preLossLastYear.total > 0) {
      // Compare daily averages so a few missing days don't skew the result.
      const now = recent.total / recent.present;
      const before = preLossLastYear.total / preLossLastYear.present;
      growthRate = now / before - 1;
      growthSource = 'measured';
      steps.push(
        `Growth: average daily sales in the ${GROWTH_WINDOW_DAYS} days before the loss (${dollars(now)}) vs the same days ` +
          `a year earlier (${dollars(before)}) = ${(growthRate * 100).toFixed(1)}%.`,
      );
    } else {
      steps.push('Not enough data to measure growth, so no growth adjustment was applied.');
    }
  } else {
    steps.push('The recent average already reflects current sales, so no growth adjustment was applied.');
  }

  const expected = method === 'last_year' ? baseCents * (1 + growthRate) : baseCents;
  if (method === 'last_year') {
    steps.push(`Expected sales: ${dollars(baseCents)} x (1 + ${(growthRate * 100).toFixed(1)}%) = ${dollars(expected)}.`);
  }

  // 3. Actual sales while closed (missing days count as zero).
  const actual = windowTotal(index, closure).total;
  steps.push(`Actual sales while closed: ${dollars(actual)}.`);

  // 4. Costs that stopped while closed, prorated from monthly amounts.
  const stoppedMonthly = input.stoppedCosts.filter((c) => c.stopped).reduce((a, c) => a + c.monthlyCents, 0);
  const stopped = (stoppedMonthly * closureDays) / DAYS_PER_MONTH;
  steps.push(
    `Costs that stopped while closed: ${dollars(stoppedMonthly)} per month x ${closureDays} / ${DAYS_PER_MONTH.toFixed(
      2,
    )} days = ${dollars(stopped)}.`,
  );

  // 5. Result. Round to cents only once, at the end.
  const raw = expected - actual - stopped;
  const rawLostIncomeCents = Math.round(raw);
  const lostIncomeCents = Math.max(0, rawLostIncomeCents);
  steps.push(
    `Lost income estimate: ${dollars(expected)} - ${dollars(actual)} - ${dollars(stopped)} = ${dollars(rawLostIncomeCents)}` +
      (rawLostIncomeCents < 0 ? ' (shown as $0.00).' : '.'),
  );

  return {
    valid: true,
    problems,
    method,
    closureDays,
    lastYearBaseCents,
    recentDailyAverageCents: recentDailyAverageCents === null ? null : Math.round(recentDailyAverageCents),
    growthRate,
    growthSource,
    expectedSalesCents: Math.round(expected),
    actualSalesCents: actual,
    stoppedCostsCents: Math.round(stopped),
    rawLostIncomeCents,
    lostIncomeCents,
    steps,
  };
}
