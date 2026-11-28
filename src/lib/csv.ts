// Reads a sales export (Square, Lightspeed, Toast, or a spreadsheet) into one row per day.

import Papa from 'papaparse';
import type { SalesRecord } from '../types';
import { isIsoDate } from './dates';
import { parseToCents } from './money';

export interface SalesImport {
  records: SalesRecord[];
  skipped: number;
  dateColumn: string | null;
  amountColumn: string | null;
}

const DATE_HINTS = ['date', 'day', 'business date', 'sales date'];
const AMOUNT_HINTS = ['net sales', 'gross sales', 'total sales', 'sales', 'amount', 'total', 'revenue'];

function pickColumn(headers: string[], hints: string[]): string | null {
  const lower = headers.map((h) => h.trim().toLowerCase());
  for (const hint of hints) {
    const i = lower.indexOf(hint);
    if (i >= 0) return headers[i];
  }
  for (const hint of hints) {
    const i = lower.findIndex((h) => h.includes(hint));
    if (i >= 0) return headers[i];
  }
  return null;
}

/** Accepts YYYY-MM-DD, YYYY/MM/DD, MM/DD/YYYY and timestamps like 2026-01-01T10:00. */
export function normaliseDate(value: string): string | null {
  const v = value.trim();
  let m = v.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (m) {
    const iso = `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
    return isIsoDate(iso) ? iso : null;
  }
  m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) {
    const iso = `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`;
    return isIsoDate(iso) ? iso : null;
  }
  return null;
}

export function parseSalesCsv(text: string): SalesImport {
  const parsed = Papa.parse<Record<string, string>>(text.trim(), { header: true, skipEmptyLines: true });
  const headers = parsed.meta.fields ?? [];
  const dateColumn = pickColumn(headers, DATE_HINTS);
  const amountColumn = pickColumn(headers, AMOUNT_HINTS);
  const byDay = new Map<string, number>();
  let skipped = 0;

  if (!dateColumn || !amountColumn) {
    return { records: [], skipped: parsed.data.length, dateColumn, amountColumn };
  }

  for (const row of parsed.data) {
    const date = normaliseDate(row[dateColumn] ?? '');
    const cents = parseToCents(row[amountColumn] ?? '');
    if (!date || cents === null) {
      skipped += 1;
      continue;
    }
    byDay.set(date, (byDay.get(date) ?? 0) + cents);
  }

  const records = [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, amountCents]) => ({ date, amountCents }));
  return { records, skipped, dateColumn, amountColumn };
}

export function salesToCsv(records: SalesRecord[]): string {
  return ['date,net_sales', ...records.map((r) => `${r.date},${(r.amountCents / 100).toFixed(2)}`)].join('\n');
}
