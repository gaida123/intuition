import { describe, expect, it } from 'vitest';
import { demoClaim, emptyClaim } from './demo';
import { computeTotals } from './totals';
import { todoItems } from './todo';

// Finishing every demo item: answer the open request, confirm the receipts, answer the bill questions.
function finished() {
  const c = demoClaim();
  return {
    ...c,
    requests: c.requests.map((r) => ({ ...r, status: 'answered' as const })),
    receipts: c.receipts.map((r) => ({ ...r, confirmed: true })),
    costAnswers: c.costQuestions.map(() => 'Kept paying' as const),
  };
}

describe('dashboard to-do list', () => {
  it('lists the open items for the demo claim, in order', () => {
    const c = demoClaim();
    const items = todoItems(c, computeTotals(c));
    expect(items.map((i) => i.title)).toEqual([
      'Send your answer to Jordan',
      'Review 3 receipts',
      'Answer 1 question about your bills',
      'Send your claim to Coastal Mutual',
    ]);
    expect(items.map((i) => i.to)).toEqual(['requests', 'costs', 'lost-income', 'package']);
    expect(items[0].note).toBe('They want your October bank statement. Due in 2 days (Dec 1).');
    expect(items[0].action).toBe('Answer Jordan');
    expect(items[items.length - 1].note).toBe('Finish the items above first.');
  });

  it('leaves only the send item once the request, receipts and bill questions are done', () => {
    const c = finished();
    const items = todoItems(c, computeTotals(c));
    expect(items).toHaveLength(1);
    expect(items[0].key).toBe('send');
    expect(items[0].note).toBe('Everything is ready. Due in 24 days (Dec 23).');
    const passed = { ...c, demoToday: '2026-12-26' };
    expect(todoItems(passed, computeTotals(passed))[0].note).toBe('Everything is ready. Due 3 days ago (Dec 23).');
  });

  it('is empty once the claim is sent', () => {
    const c = { ...finished(), sentOn: '2026-11-29' };
    expect(todoItems(c, computeTotals(c))).toEqual([]);
  });

  it('starts an empty claim with the setup items and ends with the send item', () => {
    const c = emptyClaim('Sam Lee', 'sam@example.com');
    const items = todoItems(c, computeTotals(c));
    const keys = items.map((i) => i.key);
    expect(keys).toContain('policy');
    expect(keys).toContain('sales');
    expect(keys).toContain('bills');
    expect(keys[keys.length - 1]).toBe('send');
    expect(items.find((i) => i.key === 'policy')?.to).toBe('setup/policy?return=dashboard');
  });
});
