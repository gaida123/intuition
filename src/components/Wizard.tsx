import { useRef, useState, type ReactNode } from 'react';
import type { Claim } from '../types';
import { LOSS_CAUSES } from '../types';
import { readPolicy } from '../lib/ai';
import { compressImage } from '../lib/files';
import { computeInsights, readiness } from '../lib/insights';
import { formatCents } from '../lib/money';
import { prettyDate } from '../lib/dates';
import { ClaimForm } from './ClaimForm';
import type { ScreenProps } from './common';
import Costs from './Costs';
import LostIncome from './LostIncome';
import Payments from './Payments';
import Requests from './Requests';

const STEPS = ['Business', 'Policy', 'What happened', 'Receipts', 'Sales', 'Payments', 'Review'];

const REQUIRED: Record<number, (c: Claim) => string | null> = {
  0: (c) => (c.businessName.trim() ? null : 'Add your business name to continue.'),
  2: (c) => (c.lossDate ? null : 'Add the date of loss to continue.'),
};

export default function Wizard({ claim, totals, update, ai, notify, finish }: ScreenProps & { ai: boolean; finish: () => void }) {
  const step = Math.min(claim.onboarding ?? 0, STEPS.length - 1);
  const basicsDone = Boolean(claim.businessName.trim() && claim.lossDate);
  const blocker = REQUIRED[step]?.(claim) ?? null;
  const goTo = (n: number) => {
    update({ onboarding: n });
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="wizard">
      <header className="wizard-top">
        <div className="logo" style={{ padding: 0 }}>
          <span className="logo-mark">i</span> Intuition
          {claim.isDemo && <span className="pill brand" style={{ marginLeft: 6 }}>Demo data</span>}
        </div>
        <nav className="stepper" aria-label="Setup steps">
          {STEPS.map((label, i) => (
            <button
              key={label}
              className={`step ${i === step ? 'current' : ''} ${i < step ? 'done' : ''}`}
              disabled={i > step && !basicsDone}
              onClick={() => goTo(i)}
              aria-current={i === step ? 'step' : undefined}
            >
              <span className="step-n">{i < step ? '✓' : i + 1}</span>
              <span className="step-label">{label}</span>
            </button>
          ))}
        </nav>
      </header>

      <main className="wizard-body">
        {step === 0 && (
          <Intro title="Let's set up your claim" text="A few questions, then upload your documents. Everything saves as you go, so you can stop and come back.">
            <div className="card"><ClaimForm value={claim} onChange={update} sections={['business']} titles={false} /></div>
          </Intro>
        )}
        {step === 1 && (
          <Intro title="Your insurer and policy" text="Upload your policy or declarations page and we'll fill in what we can. You can also type it, or skip and add it later.">
            <PolicyUpload ai={ai} update={update} notify={notify} />
            <div className="card"><ClaimForm value={claim} onChange={update} sections={['policy']} titles={false} /></div>
          </Intro>
        )}
        {step === 2 && (
          <Intro title="What happened?" text="Your closure dates drive the lost-income estimate. If you're still closed, give your best guess for reopening.">
            <div className="card"><ClaimForm value={claim} onChange={update} sections={['loss']} titles={false} /></div>
          </Intro>
        )}
        {step === 3 && <Costs claim={claim} totals={totals} update={update} ai={ai} notify={notify} />}
        {step === 4 && <LostIncome claim={claim} totals={totals} update={update} notify={notify} />}
        {step === 5 && (
          <>
            <Payments claim={claim} totals={totals} update={update} ai={ai} notify={notify} />
            <div style={{ marginTop: 16 }}><Requests claim={claim} update={update} /></div>
          </>
        )}
        {step === 6 && <Review claim={claim} totals={totals} goTo={goTo} />}
      </main>

      <footer className="wizard-foot">
        <div className="wizard-foot-inner">
          <button className="btn" disabled={step === 0} onClick={() => goTo(step - 1)}>Back</button>
          <span className="wizard-hint">{blocker ?? `Step ${step + 1} of ${STEPS.length}`}</span>
          {basicsDone && step < STEPS.length - 1 && <button className="btn ghost" onClick={finish}>Skip to dashboard</button>}
          {step < STEPS.length - 1 ? (
            <button className="btn primary" disabled={blocker !== null} onClick={() => goTo(step + 1)}>
              {step >= 3 ? 'Next' : 'Continue'}
            </button>
          ) : (
            <button className="btn primary" onClick={finish}>Open my dashboard</button>
          )}
        </div>
      </footer>
    </div>
  );
}

function Intro({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <>
      <div className="page-head">
        <div>
          <h1>{title}</h1>
          <p>{text}</p>
        </div>
      </div>
      <div className="stack" style={{ gap: 16 }}>{children}</div>
    </>
  );
}

function PolicyUpload({ ai, update, notify }: { ai: boolean; update: ScreenProps['update']; notify: (m: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);

  const read = async (file: File) => {
    setReading(true);
    try {
      const p = await readPolicy(await compressImage(file));
      const patch: Partial<Claim> = {};
      if (p.insurer) patch.insurer = p.insurer;
      if (p.policyNumber) patch.policyNumber = p.policyNumber;
      if (p.deductible !== null) patch.deductibleCents = Math.round(p.deductible * 100);
      if (p.propertyLimit !== null) patch.propertyLimitCents = Math.round(p.propertyLimit * 100);
      if (p.businessInterruptionLimit !== null) patch.biLimitCents = Math.round(p.businessInterruptionLimit * 100);
      if (p.proofOfLossDays !== null) patch.proofOfLossDays = p.proofOfLossDays;
      const n = Object.keys(patch).length;
      update(patch);
      notify(n ? `Filled ${n} field${n === 1 ? '' : 's'} from your policy. Please check them.` : 'Couldn\'t find policy details in that file.');
    } catch {
      notify('AI could not read that file. Type the details instead.');
    } finally {
      setReading(false);
    }
  };

  return (
    <div className="card row" style={{ justifyContent: 'space-between' }}>
      <div>
        <h3>Read my policy</h3>
        <p style={{ color: 'var(--ink-2)', fontSize: 14, marginTop: 4 }}>
          {ai ? 'PDF or photo of your policy or declarations page. We pull out the insurer, policy number, deductible and limits.' : 'AI reading is off (add ANTHROPIC_API_KEY to .env). Type the details below.'}
        </p>
      </div>
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; if (f) read(f); e.target.value = ''; }} />
      <button className="btn" disabled={!ai || reading} onClick={() => ref.current?.click()}>{reading ? 'Reading policy...' : 'Upload policy'}</button>
    </div>
  );
}

function Review({ claim, totals, goTo }: { claim: Claim; totals: ScreenProps['totals']; goTo: (n: number) => void }) {
  const insights = computeInsights(claim, totals);
  const ready = readiness(claim, totals);
  const urgent = insights.filter((i) => i.severity === 'urgent').length;
  const tiles: { step: number; title: string; value: string; sub: string; ok: boolean }[] = [
    { step: 0, title: 'Business', value: claim.businessName, sub: [claim.ownerName, claim.industry].filter(Boolean).join(' · ') || 'Owner and type not set', ok: Boolean(claim.businessName) },
    { step: 1, title: 'Policy', value: claim.insurer || 'Insurer not set', sub: claim.claimNumber ? `Claim ${claim.claimNumber}` : 'No claim number yet', ok: Boolean(claim.insurer && claim.claimNumber) },
    { step: 2, title: 'What happened', value: claim.cause ? LOSS_CAUSES[claim.cause] ?? claim.cause : `Loss on ${prettyDate(claim.lossDate)}`, sub: claim.closedFrom ? `Closed ${prettyDate(claim.closedFrom)} to ${prettyDate(claim.closedTo)}` : 'Closure dates not set', ok: Boolean(claim.lossDate && claim.closedFrom && claim.closedTo) },
    { step: 3, title: 'Receipts', value: formatCents(totals.confirmedCostsCents), sub: `${claim.costs.filter((c) => c.confirmed).length} confirmed${totals.unconfirmedCount ? `, ${totals.unconfirmedCount} to review` : ''}`, ok: claim.costs.length > 0 && totals.unconfirmedCount === 0 },
    { step: 4, title: 'Lost income', value: totals.worksheet.valid ? formatCents(totals.lostIncomeCents) : 'Not calculated', sub: claim.sales.length ? `${claim.sales.length} days of sales` : 'No sales imported', ok: totals.worksheet.valid },
    { step: 5, title: 'Payments', value: formatCents(totals.paidCents), sub: `${claim.payments.length} logged · ${claim.requests.filter((r) => !r.done).length} open requests`, ok: true },
  ];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Here's your claim</h1>
          <p>Check each part, then open your dashboard. It shows everything in one place and tells you what to do next.</p>
        </div>
      </div>
      <div className="review-grid">
        {tiles.map((t) => (
          <button key={t.title} className="stat review-tile" onClick={() => goTo(t.step)}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="label">{t.title}</span>
              <span className={`pill ${t.ok ? 'good' : 'warn'}`}>{t.ok ? 'Done' : 'Needs a look'}</span>
            </div>
            <div className="value" style={{ fontSize: 19 }}>{t.value}</div>
            <div className="sub">{t.sub}</div>
          </button>
        ))}
      </div>
      <div className="card" style={{ marginTop: 16 }}>
        <div className="card-head">
          <h2>Total claimed: {formatCents(totals.totalClaimedCents)}</h2>
          <span className="pill brand">{ready.percent}% ready</span>
        </div>
        <p style={{ color: 'var(--ink-2)' }}>
          {insights.length === 0
            ? 'Nothing needs your attention right now.'
            : `Your dashboard has ${insights.length} next step${insights.length === 1 ? '' : 's'}${urgent ? `, ${urgent} of them urgent` : ''}. First up: ${insights[0].title.toLowerCase()}.`}
        </p>
      </div>
    </>
  );
}
