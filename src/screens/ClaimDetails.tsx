// Claim details: key facts with copy actions, and four sections edited in a side sheet.
// No "walk through setup again": every change happens in place and flows to every screen.

import { useState } from 'react';
import { count, day, dayRange, shortInsurer } from '../lib/format';
import { useClaim } from '../lib/store';
import { closedUntil } from '../lib/totals';
import { LOSS_CAUSES, type Claim } from '../types';
import { Button, Checkbox, DateField, MoneyField, PageHeader, SelectField, TextField, TextLink } from '../ui/controls';
import { Sheet, useOverlay } from '../ui/overlay';

type Section = 'business' | 'policy' | 'adjuster' | 'what';
const SECTIONS: [Section, string][] = [
  ['business', 'Your business'],
  ['policy', 'Insurer and policy'],
  ['adjuster', 'Your adjuster'],
  ['what', 'What happened'],
];

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Clipboard can be blocked; the toast still confirms what to copy.
  }
}

export function ClaimDetails() {
  const { claim, totals, toast } = useClaim();
  const sheet = useOverlay<Section>();
  const i = claim.incident;
  const insurer = shortInsurer(claim.policy.insurer);
  const closed = i.closed && i.closedFrom ? `${i.stillClosed ? `Since ${day(i.closedFrom)}, still closed` : dayRange(i.closedFrom, closedUntil(claim))}, ${count(totals.daysClosed, 'day')}` : 'Did not close';

  return (
    <>
      <PageHeader title="Claim details" />
      <section className="panel facts3" aria-label="Key facts">
        <div>
          <p className="t-cap muted">Claim number</p>
          <p className="t-sub">{claim.claimNumber || 'Not assigned yet'}</p>
          {claim.claimNumber && (
            <TextLink onClick={() => void copy(claim.claimNumber).then(() => toast(`Copied ${claim.claimNumber}`))}>Copy</TextLink>
          )}
        </div>
        <div>
          <p className="t-cap muted">Your adjuster</p>
          <p className="t-sub">{[claim.adjuster.name, insurer].filter(Boolean).join(', ') || 'Not assigned yet'}</p>
          {claim.adjuster.email && (
            <TextLink onClick={() => void copy(claim.adjuster.email).then(() => toast(`Copied ${claim.adjuster.email}`))}>Copy email</TextLink>
          )}
        </div>
        <div>
          <p className="t-cap muted">Closed</p>
          <p className="t-sub">{closed}</p>
        </div>
      </section>
      <div className="grid2">
        {SECTIONS.map(([key, title]) => (
          <section className="panel secrow" key={key}>
            <h2 className="t-sub">{title}</h2>
            <TextLink onClick={() => sheet.open(key)}>Edit</TextLink>
          </section>
        ))}
      </div>
      {sheet.isOpen && sheet.value && <EditSheet key={sheet.value} section={sheet.value} closing={sheet.closing} close={sheet.close} />}
    </>
  );
}

function EditSheet({ section, closing, close }: { section: Section; closing: boolean; close: (after?: () => void) => void }) {
  const { claim, update, toast } = useClaim();
  const [draft, setDraft] = useState<Claim>(claim);
  const title = SECTIONS.find(([k]) => k === section)![1];
  const setB = (k: keyof Claim['business']) => (v: string) => setDraft((d) => ({ ...d, business: { ...d.business, [k]: v } }));
  const setI = <K extends keyof Claim['incident']>(k: K) => (v: Claim['incident'][K]) => setDraft((d) => ({ ...d, incident: { ...d.incident, [k]: v } }));

  const save = () => {
    update((c) => {
      switch (section) {
        case 'business':
          return { ...c, business: draft.business, owner: { ...c.owner, name: draft.owner.name } };
        case 'policy':
          return { ...c, policy: { ...c.policy, insurer: draft.policy.insurer, number: draft.policy.number, interruptionLimitCents: draft.policy.interruptionLimitCents, deductibleCents: draft.policy.deductibleCents } };
        case 'adjuster':
          return { ...c, adjuster: draft.adjuster };
        case 'what':
          return { ...c, incident: draft.incident };
      }
    });
    close(() => toast('Saved'));
  };

  return (
    <Sheet
      title={title}
      closing={closing}
      onClose={() => close()}
      footer={
        <>
          <Button width={160} onClick={() => close()}>Cancel</Button>
          <Button primary width={160} onClick={save}>Save</Button>
        </>
      }
    >
      {section === 'business' && (
        <>
          <TextField label="Business name" value={draft.business.name} onChange={setB('name')} />
          <TextField label="Usual opening hours" value={draft.business.hours} onChange={setB('hours')} />
          <TextField label="Business address" value={draft.business.address} onChange={setB('address')} />
          <TextField label="Your name" value={draft.owner.name} onChange={(v) => setDraft((d) => ({ ...d, owner: { ...d.owner, name: v } }))} />
          <TextField label="Phone" value={draft.business.phone} onChange={setB('phone')} inputMode="tel" />
        </>
      )}
      {section === 'policy' && (
        <>
          <TextField label="Insurer" value={draft.policy.insurer} onChange={(v) => setDraft((d) => ({ ...d, policy: { ...d.policy, insurer: v } }))} />
          <TextField label="Policy number" value={draft.policy.number} onChange={(v) => setDraft((d) => ({ ...d, policy: { ...d.policy, number: v } }))} />
          <MoneyField label="Interruption limit" cents={draft.policy.interruptionLimitCents} onChange={(v) => setDraft((d) => ({ ...d, policy: { ...d.policy, interruptionLimitCents: v } }))} />
          <MoneyField label="Deductible" cents={draft.policy.deductibleCents} onChange={(v) => setDraft((d) => ({ ...d, policy: { ...d.policy, deductibleCents: v } }))} />
        </>
      )}
      {section === 'adjuster' && (
        <>
          <TextField label="Name" value={draft.adjuster.name} onChange={(v) => setDraft((d) => ({ ...d, adjuster: { ...d.adjuster, name: v } }))} />
          <TextField label="Email" type="email" value={draft.adjuster.email} onChange={(v) => setDraft((d) => ({ ...d, adjuster: { ...d.adjuster, email: v } }))} inputMode="email" />
        </>
      )}
      {section === 'what' && (
        <>
          <SelectField label="Cause" value={draft.incident.cause} options={LOSS_CAUSES} onChange={setI('cause')} />
          <DateField label="Date of loss" value={draft.incident.dateOfLoss} onChange={setI('dateOfLoss')} />
          <DateField label="Closed from" value={draft.incident.closedFrom} onChange={(v) => setDraft((d) => ({ ...d, incident: { ...d.incident, closedFrom: v, closed: true } }))} />
          {!draft.incident.stillClosed && <DateField label="Reopened" value={draft.incident.reopened} onChange={setI('reopened')} />}
          <div>
            <Checkbox checked={draft.incident.stillClosed} onChange={setI('stillClosed')}>Still closed</Checkbox>
          </div>
        </>
      )}
    </Sheet>
  );
}
