// Render check: the guided setup and the dashboard render the demo claim without crashing.
import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import App from '../App';
import { demoClaimBase } from '../lib/demoData';
import { computeTotals } from '../lib/claimTotals';
import Home from './Home';
import Wizard from './Wizard';

const claim = { ...demoClaimBase(), costs: [] };
const totals = computeTotals(claim, '2026-11-28');
const noop = () => {};

describe('screens', () => {
  it.each([0, 1, 2, 3, 4, 5, 6])('renders setup step %i', (step) => {
    const html = renderToString(<Wizard claim={{ ...claim, onboarding: step }} totals={totals} update={noop} ai={false} notify={noop} finish={noop} />);
    expect(html).toContain('Step');
  });

  it('renders the dashboard with an action plan', () => {
    const html = renderToString(<Home claim={claim} totals={totals} go={noop} update={noop} />);
    expect(html).toContain('Your action plan');
    expect(html).toContain('held back');
  });

  it('shows the landing page with no claim', () => {
    globalThis.localStorage?.clear?.();
    expect(renderToString(<App />)).toContain('Start my claim');
  });
});
