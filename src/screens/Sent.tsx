// Claim sent, and Tracking: where the claim is now, plus late documents and new payments as follow-ups.

import { addDays } from '../lib/dates';
import { downloadPackage } from '../lib/download';
import { day, firstName, shortInsurer } from '../lib/format';
import { navigate } from '../lib/router';
import { useClaim } from '../lib/store';
import type { TrackingStage } from '../types';
import { Button, PageHeader, TextLink, useFilePicker } from '../ui/controls';
import { Rings } from '../ui/icons';
import { useOverlay } from '../ui/overlay';
import { FOLLOW_UP_DAYS } from './Package';
import { AddPaymentSheet } from './Payments';

export function Sent() {
  const { claim, totals, toast } = useClaim();
  const insurer = shortInsurer(claim.policy.insurer) || 'your insurer';
  const sentOn = claim.sentOn ?? totals.today;
  const reminder = addDays(sentOn, FOLLOW_UP_DAYS);
  const who = claim.adjuster.name || 'Your adjuster';
  return (
    <>
      <PageHeader title="Claim sent" />
      <section className="sentcard">
        <div className="tx">
          <h2 className="t-title">{claim.emailDelivery ? 'Demo email sent' : `Sent to ${insurer}`}</h2>
          <p style={{ maxWidth: 520 }}>
            {claim.emailDelivery
              ? `Gmail accepted your claim-package PDF for ${claim.emailDelivery.recipient}. Check that inbox for delivery. Nothing was sent to ${insurer} or your adjuster. Insurer tracking, reminders and follow-ups remain simulated.`
              : `${who} gets your claim package by email ${sentOn === totals.today ? `today, ${day(sentOn)}` : `on ${day(sentOn)}`}. We tell you when they confirm they received it. If nothing arrives, we remind you to follow up on ${day(reminder)}.`}
          </p>
          <div className="row" style={{ gap: 24, flexWrap: 'wrap' }}>
            <Button primary onClick={() => navigate('tracking')}>See where your claim is</Button>
            <TextLink onClick={() => void downloadPackage(claim, 'sent').catch(() => toast('We could not build the PDF. Try again.'))}>Download</TextLink>
          </div>
        </div>
        <div className="art" aria-hidden="true">
          <Rings />
        </div>
      </section>
    </>
  );
}

const STAGES: { key: TrackingStage; label: string }[] = [
  { key: 'sent', label: 'Sent' },
  { key: 'received', label: 'Received' },
  { key: 'review', label: 'Under review' },
  { key: 'decision', label: 'Decision' },
  { key: 'paid', label: 'Paid' },
];

export function Tracking() {
  const { claim, totals, update, toast } = useClaim();
  const sheet = useOverlay();
  const insurer = shortInsurer(claim.policy.insurer) || 'your insurer';
  const sentOn = claim.sentOn ?? totals.today;
  const reminder = addDays(sentOn, FOLLOW_UP_DAYS);
  const adjuster = claim.adjuster.name || 'your adjuster';
  const first = firstName(claim.adjuster.name) || 'your adjuster';
  const at = STAGES.findIndex((s) => s.key === claim.stage);

  const NOW: Record<TrackingStage, string> = {
    sent: claim.emailDelivery ? 'Demo email sent to the connected Gmail inbox' : `Waiting for ${insurer} to confirm they have your claim`,
    received: `${insurer} has your claim`,
    review: `${insurer} is reviewing your claim`,
    decision: `${insurer} has made a decision`,
    paid: 'Your claim is paid',
  };

  const docs = useFilePicker(
    (files) => {
      update((c) => ({ ...c, followUps: [...c.followUps, ...files.map((f) => f.name)] }));
      toast(`Sent to ${first} as a follow-up`);
    },
    { multiple: true },
  );

  return (
    <>
      <PageHeader title="Where your claim is" action={<Button onClick={() => void downloadPackage(claim, 'sent').catch(() => toast('We could not build the PDF. Try again.'))}>Download</Button>} />
      <section className="card" style={{ gap: 24 }}>
        <div className="stack" style={{ gap: 8 }}>
          <p className="muted">Now</p>
          <h2 className="t-head">{NOW[claim.stage]}</h2>
          <p className="muted">
            {claim.emailDelivery
              ? `Gmail accepted the PDF for ${claim.emailDelivery.recipient}. Nothing was sent to an insurer. The stages and follow-ups below remain a simulation.`
              : `Sent ${day(sentOn)} to ${adjuster}.${claim.stage === 'sent' ? ` If you hear nothing by ${day(reminder)}, we’ll remind you to follow up.` : ''}`}
          </p>
        </div>
        <ol className="prog" style={{ listStyle: 'none', margin: 0, padding: 0 }} aria-label="Claim stages">
          {STAGES.map((s, k) => (
            <li key={s.key} aria-current={k === at ? 'step' : undefined} className="stack" style={{ flex: 1, gap: 10 }}>
              <i style={{ background: k <= at ? 'var(--action-primary)' : k === at + 1 ? 'var(--surface-selected)' : undefined }} />
              <p className={k <= at + 1 ? '' : 'muted'}>{s.label}</p>
            </li>
          ))}
        </ol>
      </section>
      <div className="section">
        <h2 className="t-head">Add to your claim</h2>
        <div className="todo">
          <div className="it">
            <span className="tx">
              <span className="t-sub">A late receipt or statement</span>
              <span className="muted">{claim.followUps.length ? `Sent ${claim.followUps.join(', ')} to ${first} as a follow-up.` : `Sent to ${first} as a follow-up.`}</span>
            </span>
            <Button width={184} onClick={docs.open}>Add document</Button>
            {docs.input}
          </div>
          <div className="it">
            <span className="tx">
              <span className="t-sub">A payment from {insurer}</span>
              <span className="muted">Keeps what is still owed accurate.</span>
            </span>
            <Button width={184} onClick={() => sheet.open(true)}>Record payment</Button>
          </div>
        </div>
      </div>
      {sheet.isOpen && <AddPaymentSheet closing={sheet.closing} close={sheet.close} />}
    </>
  );
}
