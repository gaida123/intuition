import { describe, expect, it } from 'vitest';
import { easeIn } from './theme';

describe('theme reveal easing', () => {
  it('starts slowly, then speeds up until the circle leaves the screen', () => {
    expect(easeIn(0)).toBe(0);
    expect(easeIn(1)).toBe(1);
    // cubic-bezier(0.55, 0, 0.75, 0.1): after 150ms of 500ms the circle has barely grown.
    expect(easeIn(0.3)).toBeLessThan(0.05);
    // Speed keeps rising to the end: the last tenth covers more than the first half.
    expect(easeIn(1) - easeIn(0.9)).toBeGreaterThan(easeIn(0.5));
  });
});
