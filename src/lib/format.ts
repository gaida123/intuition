// Display formats from the design spec. Money: $38,684.50. Dates: "Nov 29" in text, "Nov 29, 2026" in rows.

import { daysBetween, isIsoDate, todayIso } from './dates';

const cents2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

/** $38,684.50 */
export function money(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  return `${sign}$${cents2.format(Math.abs(cents) / 100)}`;
}

/** $16,000 (rounded to whole dollars) */
export function moneyWhole(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  return `${sign}$${whole.format(Math.round(Math.abs(cents) / 100))}`;
}

/** ["$38,684", ".50"] for headline figures that show cents smaller. */
export function moneyParts(cents: number): [string, string] {
  const s = money(cents);
  const i = s.lastIndexOf('.');
  return [s.slice(0, i), s.slice(i)];
}

/** "1,234.50" for prefilled money inputs. */
export function moneyInput(cents: number | null): string {
  return cents === null ? '' : cents2.format(cents / 100);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parts(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  return { y, m: MONTHS[m - 1], d };
}

/** Nov 29 */
export function day(iso: string): string {
  if (!isIsoDate(iso)) return '';
  const p = parts(iso);
  return `${p.m} ${p.d}`;
}

/** "today (Nov 29)", "tomorrow (Nov 30)", "in 2 days (Dec 1)", "yesterday (Nov 28)", "3 days ago (Nov 26)". Pass today so tests do not depend on the clock. */
export function inDays(iso: string, today = todayIso()): string {
  const n = daysBetween(today, iso);
  const when = n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : n > 1 ? `in ${n} days` : `${-n} days ago`;
  return `${when} (${day(iso)})`;
}

/** Nov 29, 2026 */
export function fullDate(iso: string): string {
  if (!isIsoDate(iso)) return '';
  const p = parts(iso);
  return `${p.m} ${p.d}, ${p.y}`;
}

/** Nov 3 to Nov 23 */
export function dayRange(from: string, to: string): string {
  return `${day(from)} to ${day(to)}`;
}

/** "1 receipt", "3 receipts" */
export function count(n: number, noun: string, pluralNoun = `${noun}s`): string {
  return `${n} ${n === 1 ? noun : pluralNoun}`;
}

/** Short insurer name for sentences: "Coastal Mutual Insurance" becomes "Coastal Mutual". */
export function shortInsurer(name: string): string {
  return name.replace(/\s+(Insurance( Company)?|Assurance|Mutual Insurance Company)$/i, '').trim() || name;
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? '';
}

export function greeting(now = new Date()): string {
  const h = now.getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}
