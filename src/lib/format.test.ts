// Relative dates read from a fixed today, so the tests never depend on the clock.
import { describe, expect, it } from 'vitest';
import { todayIso } from './dates';
import { day, inDays } from './format';

describe('inDays', () => {
  const today = '2026-11-29';
  it('says today, tomorrow and yesterday', () => {
    expect(inDays('2026-11-29', today)).toBe('today (Nov 29)');
    expect(inDays('2026-11-30', today)).toBe('tomorrow (Nov 30)');
    expect(inDays('2026-11-28', today)).toBe('yesterday (Nov 28)');
  });
  it('counts days ahead and behind, across a month end', () => {
    expect(inDays('2026-12-01', today)).toBe('in 2 days (Dec 1)');
    expect(inDays('2026-12-23', today)).toBe('in 24 days (Dec 23)');
    expect(inDays('2026-11-26', today)).toBe('3 days ago (Nov 26)');
  });
  it('uses the real today when none is given', () => {
    expect(inDays(todayIso())).toBe(`today (${day(todayIso())})`);
  });
});
