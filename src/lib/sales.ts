// Turns an imported sales history into the daily series the lost income chart and totals use.
//   usual(day) = sales on the same weekday last year (364 days earlier) x (1 + growth)
//   growth     = sales in the 90 days before the loss / the same 90 days a year earlier - 1
// "Usual" is set from the day of the loss until sales recover (five days after reopening),
// which is the window the owner can claim for. Lost income is always an estimate.

import type { Incident, Sales, SalesDay } from '../types';
import type { SalesImport } from './csv';
import { addDays, dateRange } from './dates';
import { fullDate } from './format';

const YEAR = 364;
const GROWTH_WINDOW = 90;
const RECOVERY_DAYS = 5;
/** Days of normal trading shown on each side of the loss window in the chart. */
const CONTEXT_BEFORE = 20;
const CONTEXT_AFTER = 29;

export type SalesResult = { ok: true; sales: Sales } | { ok: false; reason: string };

export function buildSales(file: string, imported: SalesImport, incident: Incident, today: string): SalesResult {
  const { records } = imported;
  if (!records.length) {
    return { ok: false, reason: 'We could not find a date column and a sales column in that file.' };
  }
  if (!incident.dateOfLoss) {
    return { ok: false, reason: 'Add the date of loss first, then import your sales.' };
  }
  const byDay = new Map(records.map((r) => [r.date, r.amountCents]));
  const first = records[0].date;
  const last = records[records.length - 1].date;

  const sumRange = (from: string, to: string) => {
    let total = 0;
    let present = 0;
    for (const d of dateRange(from, to)) {
      const v = byDay.get(d);
      if (v !== undefined) {
        total += v;
        present += 1;
      }
    }
    return { total, present };
  };

  const before = sumRange(addDays(incident.dateOfLoss, -GROWTH_WINDOW), addDays(incident.dateOfLoss, -1));
  const yearBefore = sumRange(addDays(incident.dateOfLoss, -GROWTH_WINDOW - YEAR), addDays(incident.dateOfLoss, -1 - YEAR));
  if (yearBefore.present < GROWTH_WINDOW * 0.8) {
    return { ok: false, reason: 'We need at least a year of sales before the loss to work out your usual sales.' };
  }
  const growth = before.present >= GROWTH_WINDOW * 0.8 && yearBefore.total > 0 ? before.total / yearBefore.total - 1 : 0;

  const reopened = incident.closed && !incident.stillClosed && incident.reopened ? incident.reopened : today;
  const windowEnd = addDays(reopened, RECOVERY_DAYS);
  const chartFrom = addDays(incident.dateOfLoss, -CONTEXT_BEFORE);
  const chartTo = [addDays(reopened, CONTEXT_AFTER), last].sort()[0];

  const daily: SalesDay[] = dateRange(chartFrom, chartTo).map((date) => {
    const actualCents = byDay.get(date) ?? 0;
    if (date < incident.dateOfLoss || date > windowEnd) return { date, actualCents };
    const lastYear = byDay.get(addDays(date, -YEAR));
    if (lastYear === undefined) return { date, actualCents };
    // Never count a day where the owner sold more than usual as negative lost income.
    const usualCents = Math.max(actualCents, Math.round(lastYear * (1 + growth)));
    return { date, actualCents, usualCents };
  });

  const week = sumRange(addDays(incident.dateOfLoss, -7), addDays(incident.dateOfLoss, -1));
  return {
    ok: true,
    sales: {
      file,
      daysImported: records.length,
      range: `${fullDate(first)} to ${fullDate(last)}`,
      growth: Math.round(growth * 1000) / 1000,
      normalWeekCents: week.total,
      daily,
    },
  };
}
