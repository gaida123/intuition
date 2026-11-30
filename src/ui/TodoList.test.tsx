// The next step shows one item; the link opens the rest of the list.
import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { demoClaim } from '../lib/demo';
import { computeTotals } from '../lib/totals';
import type { Claim } from '../types';
import { TodoList } from './TodoList';

const html = (claim: Claim, startOpen = false) =>
  renderToString(<TodoList claim={claim} totals={computeTotals(claim)} startOpen={startOpen} />).replace(/<!-- -->/g, '');
const rows = (out: string) => (out.match(/class="it"/g) ?? []).length;

// Every demo item done except sending the claim.
function onlySendLeft(): Claim {
  const c = demoClaim();
  return {
    ...c,
    requests: c.requests.map((r) => ({ ...r, status: 'answered' as const })),
    receipts: c.receipts.map((r) => ({ ...r, confirmed: true })),
    costAnswers: c.costQuestions.map(() => 'Kept paying' as const),
  };
}

describe('next step', () => {
  it('shows only the first item, with a link to the rest', () => {
    const out = html(demoClaim());
    expect(out).toContain('Your next step');
    expect(out).toContain('Send your answer to Jordan');
    expect(out).toContain('See everything left (3 more)');
    expect(out).not.toContain('Review 3 receipts');
    expect(out).not.toContain('Send your claim to Coastal Mutual');
    expect(rows(out)).toBe(1);
  });

  it('shows every item once opened, with one primary button', () => {
    const out = html(demoClaim(), true);
    expect(out).toContain('Review 3 receipts');
    expect(out).toContain('Answer 1 question about your bills');
    expect(out).toContain('Send your claim to Coastal Mutual');
    expect(out).toContain('Show less');
    expect(out).not.toContain('See everything left');
    expect(rows(out)).toBe(4);
    expect((out.match(/btn primary/g) ?? []).length).toBe(1);
  });

  it('has no link when one item is left', () => {
    const out = html(onlySendLeft());
    expect(out).toContain('Send your claim to Coastal Mutual');
    expect(out).not.toContain('See everything left');
    expect(rows(out)).toBe(1);
  });

  it('shows the all-done line once the claim is sent', () => {
    const out = html({ ...onlySendLeft(), sentOn: '2026-11-29' });
    expect(out).toContain('You are all done for now.');
    expect(out).not.toContain('See everything left');
  });
});
