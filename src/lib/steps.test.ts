// The claim steps follow the claim's state: the first step not done is where the claim is now.
import { describe, expect, it } from 'vitest';
import { demoClaim, emptyClaim } from './demo';
import { claimSteps } from './steps';
import { computeTotals } from './totals';

const steps = (claim: ReturnType<typeof demoClaim>) => claimSteps(claim, computeTotals(claim));

describe('claim steps', () => {
  it('shows the demo claim as not yet sent, with the due date and the fixes left', () => {
    const s = steps(demoClaim());
    expect(s.map((x) => x.state)).toEqual(['now', 'later', 'later', 'later', 'later']);
    expect(s.map((x) => x.title)).toEqual([
      'Get your claim ready',
      'Send your claim to Coastal Mutual',
      'Coastal Mutual gets your claim',
      'Coastal Mutual checks it and decides',
      'You get paid',
    ]);
    expect(s[0].note).toBe('2 things left to fix.');
    expect(s[1].note).toBe('Send it by Dec 23.');
    expect(s[4].note).toBe('They send you the rest of the money.');
  });

  it('moves to the decision step once the claim is in review', () => {
    const c = { ...demoClaim(), sentOn: '2026-11-29', stage: 'review' as const };
    const s = steps(c);
    expect(s.map((x) => x.state)).toEqual(['done', 'done', 'done', 'now', 'later']);
    expect(s[1].note).toBe('Sent Nov 29.');
  });

  it('marks every step done once the claim is paid', () => {
    const s = steps({ ...demoClaim(), sentOn: '2026-11-29', stage: 'paid' });
    expect(s.every((x) => x.state === 'done')).toBe(true);
  });

  it('starts an empty claim at the receipts step', () => {
    const c = emptyClaim('Sam Lee', 'sam@example.com');
    const s = steps(c);
    expect(s[0].state).toBe('now');
    expect(s[0].note).toBe('Add your receipts and sales.');
    expect(s[1].title).toBe('Send your claim to your insurer');
    expect(s[2].title).toBe('Your insurer gets your claim');
  });
});
