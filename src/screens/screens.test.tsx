// Render check: every screen renders the Ruben's Store demo with the spec's figures and copy.
import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import type { ReactElement } from 'react';
import { demoClaim } from '../lib/demo';
import { emptyClaim } from '../lib/demo';
import { SETUP_PATHS } from '../lib/router';
import { StoreProvider } from '../lib/store';
import type { Claim } from '../types';
import { CheckEmail, CreateAccount, SignIn } from './Auth';
import { Landing } from './Landing';
import { ClaimDetails } from './ClaimDetails';
import { Costs } from './Costs';
import { Dashboard } from './Dashboard';
import { LostIncome } from './LostIncome';
import { Package } from './Package';
import { Payments } from './Payments';
import { Requests } from './Requests';
import { Sent, Tracking } from './Sent';
import { Setup } from './Setup';

const html = (el: ReactElement, claim: Claim | null = demoClaim()) =>
  renderToString(<StoreProvider initialClaim={claim}>{el}</StoreProvider>)
    .replace(/<!-- -->/g, '')
    .replace(/&#x27;/g, "'");

describe('screens', () => {
  it('renders the auth screens', () => {
    expect(html(<CreateAccount />, null)).toContain('Save your claim');
    expect(html(<SignIn />, null)).toContain('No password needed');
    expect(html(<CheckEmail />, null)).toContain('ruben@rubensstore.com');
    expect(html(<Landing />, null)).toContain('Get paid for the days you were closed');
  });

  it.each(SETUP_PATHS)('renders setup step %s', (step) => {
    expect(html(<Setup step={step} returnTo={null} />)).toContain(`Step ${SETUP_PATHS.indexOf(step) + 1} of 7`);
  });

  it('shows the claim so far on Review', () => {
    const out = html(<Setup step="review" returnTo={null} />);
    expect(out).toContain('$38,684');
    expect(out).toContain('Review 3');
    expect(out).toContain('Open my workspace');
  });

  it('renders the dashboard', () => {
    const out = html(<Dashboard />);
    expect(out).toContain('Ruben');
    expect(out).toContain('of $38,684.50 claimed');
    expect(out).toContain('$22,684.50');
    expect(out).toContain('$36,172.00');
    expect(out).toContain('$2,512.50');
    expect(out).toContain('Key dates');
    expect(out).toContain('What to do next');
    expect(out).toContain('Send your answer to Jordan');
    expect(out).toContain('Review 3 receipts');
    expect(out).toContain('Send your claim to Coastal Mutual');
    expect(out).toContain('Your claim, step by step');
    expect(out).toContain('You are on step 1 of 5.');
    expect(out).toContain('Paid');
    expect(out).toContain('Still to come');
  });

  it('renders the dashboard for a new claim', () => {
    const out = html(<Dashboard />, emptyClaim('Sam Lee', 'sam@example.com'));
    expect(out).toContain('Add your insurance policy');
    expect(out).toContain('Add your receipts and sales.');
  });

  it('renders costs, lost income, payments, requests and details', () => {
    expect(html(<Costs fromPackage />)).toContain('Back to claim package');
    expect(html(<Costs fromPackage={false} />)).toContain('Receipt 1 of 3 to review');
    expect(html(<LostIncome />)).toContain('Costs while you were closed, 4 of 4');
    expect(html(<Payments />)).toContain('before the $1,000 deductible');
    expect(html(<Requests />)).toContain('1 of 2 answered. The open one is due Dec 1.');
    expect(html(<ClaimDetails />)).toContain('CM-2026-118473');
  });

  it('renders the claim package with its two blockers', () => {
    const out = html(<Package />);
    expect(out).toContain('2 things to fix before sending');
    expect(out).toContain('Send your answer to Jordan');
    expect(out).toContain('About your October bank statement. Due Dec 1.');
    expect(out).toContain('21 days closed, Nov 3 to 23.');
    expect(out).toContain('You can send once the 2 fixes are done.');
  });

  it('renders sent and tracking', () => {
    const sent = { ...demoClaim(), sentOn: '2026-11-29' };
    expect(html(<Sent />, sent)).toContain('follow up on Dec 13');
    expect(html(<Tracking />, sent)).toContain('Waiting for Coastal Mutual to confirm they have your claim');
  });
});
