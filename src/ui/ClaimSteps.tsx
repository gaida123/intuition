// The claim's steps as a short list on the dashboard: done, now, or later.
import { claimSteps } from '../lib/steps';
import type { Totals } from '../lib/totals';
import type { Claim } from '../types';
import { Pill } from './controls';

export function ClaimSteps({ claim, totals }: { claim: Claim; totals: Totals }) {
  const steps = claimSteps(claim, totals);
  const now = steps.findIndex((s) => s.state === 'now');
  return (
    <section className="card chart-card" aria-labelledby="st-title">
      <h2 className="t-head" id="st-title">Your claim, step by step</h2>
      <p className="muted">{now === -1 ? 'Every step is done.' : `You are on step ${now + 1} of ${steps.length}.`}</p>
      <div className="facts">
        {steps.map((s) => (
          <div className="r" key={s.title}>
            <span className="stack">
              <span>{s.title}</span>
              <span className="muted">{s.note}</span>
            </span>
            <span>{s.state === 'done' ? <Pill tone="ok">Done</Pill> : s.state === 'now' ? <Pill tone="info">Now</Pill> : <span className="muted">Later</span>}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
