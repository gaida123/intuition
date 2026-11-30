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
import { Join } from './Join';
import { Workspace } from '../ui/Workspace';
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
    expect(html(<SignIn />, null)).toContain('No real email is sent');
    expect(html(<CheckEmail />, null)).toContain('ruben@rubensstore.com');
    expect(html(<Landing />, null)).toContain('Get paid for the days you were closed');
  });

  it.each(SETUP_PATHS)('renders setup step %s', (step) => {
    expect(html(<Setup step={step} returnTo={null} />)).toContain(`Step ${SETUP_PATHS.indexOf(step) + 1} of 7`);
  });
  it('renders the public founding-owner waitlist with empty fields and its exact intro', () => {
    const out = html(<Join />, null);
    const text = out.replace(/<!--.*?-->/g, '').replace(/&#x27;|&#39;|&apos;/g, "'");
    expect(text).toContain("Intuition is in early testing with small food businesses in Canada. Join the founding owners list and we'll let you know when you can try it on a real claim.");
    for (const label of ['Your name', 'Business name', 'City', 'Email', 'Have you made an insurance claim for your business before?', 'Yes', 'No', 'Join the list']) {
      expect(out).toContain(label);
    }
    expect(out).not.toContain('on the list</h1>');
    expect(out).not.toContain('ruben@rubensstore.com');
  });
  it('links the landing call to action and workspace footer to the waitlist', () => {
    expect(html(<Landing />, null)).toContain('href="#/join">Join the founding owners list</a>');
    expect(html(<Workspace active="dashboard" routeKey="dashboard">Demo</Workspace>)).toContain('href="#/join">Join the founding owners list</a>');
  });
  it('removes the theme toggle from the landing page', () => {
    const landing = html(<Landing />, null);
    expect(landing).not.toContain('aria-label="Dark mode"');
  });
  it('links the logo home except on the dashboard', () => {
    const landing = html(<Landing />, null);
    const setup = html(<Setup step="business" returnTo={null} />);
    const dashboard = html(<Workspace active="dashboard" routeKey="dashboard">Demo</Workspace>);
    const costs = html(<Workspace active="costs" routeKey="costs">Demo</Workspace>);
    expect(landing).toContain('href="#/" aria-label="Intuition home"');
    expect(setup).toContain('href="#/" aria-label="Intuition home"');
    expect(dashboard).not.toContain('aria-label="Intuition home"');
    expect(costs).toContain('href="#/" aria-label="Intuition home"');
  });

  it.each(['policy', 'receipts', 'sales'] as const)('labels the %s upload step as a demo', (step) => {
    const notice = "Demo version: please don't upload real documents yet.";
    const out = html(<Setup step={step} returnTo={null} />);
    expect(out.split(notice)).toHaveLength(2);
  });

  it('shows the claim so far on Review', () => {
    const out = html(<Setup step="review" returnTo={null} />);
    expect(out).toContain('$38,684');
    expect(out).toContain('Review 3');
    expect(out).toContain('Open my workspace');
  });

  it('renders the dashboard', () => {
    const out = html(<Dashboard />);
    expect(out).toContain("Demo version: please don't upload real documents yet.");
    expect(out).toContain('Ruben');
    expect(out).toContain('Step 1 of 5: Get your claim ready.');
    expect(out).toContain('Your next step');
    expect(out).toContain('Send your answer to Jordan');
    expect(out).toContain('Due in 2 days (Dec 1).');
    expect(out).toContain('Answer Jordan');
    expect(out).toContain('See everything left (3 more)');
    expect(out).toContain('Coastal Mutual has paid you $16,000 so far.');
    expect(out).toContain('You have asked for $22,684.50 more.');
    expect(out).toContain('Coming up');
    expect(out).toContain('Jordan’s question: in 2 days (Dec 1)');
    expect(out).toContain('Last day to send your claim: in 24 days (Dec 23)');
    for (const gone of ['Review 3 receipts', 'Key dates', 'Lost income', 'Costs', 'Still to come', 'claimed', 'step by step', 'Proof of loss', 'Insurer answer']) {
      expect(out).not.toContain(gone);
    }
    expect(out).not.toMatch(/\bowe/i);
  });

  it('renders the dashboard for a new claim', () => {
    const out = html(<Dashboard />, emptyClaim('Sam Lee', 'sam@example.com'));
    expect(out).toContain('Step 1 of 5: Get your claim ready.');
    expect(out).toContain('Add your insurance policy');
    expect(out).toContain('No money paid yet.');
    expect(out).toContain('No dates coming up.');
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
  it('does not claim the insurer received a real Gmail demo send', () => {
    const sent = {
      ...demoClaim(), sentOn: '2026-11-29',
      emailDelivery: { recipient: 'connected@example.invalid', messageId: 'test-message', sentAt: '2026-11-30T00:00:00Z' },
    };
    expect(html(<Sent />, sent)).toContain('Demo email sent');
    expect(html(<Sent />, sent)).toContain('Nothing was sent to Coastal Mutual or your adjuster.');
    expect(html(<Tracking />, sent)).toContain('Nothing was sent to an insurer.');
    expect(html(<Package />, sent)).toContain('Demo PDF emailed to connected@example.invalid.');
  });
});
