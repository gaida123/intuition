// Dashboard: greeting and the claim's step, then your next step, the money so far and the dates coming up.

import { useState } from 'react';
import { comingUp, moneyLines, stepLine } from '../lib/dashboard';
import { firstName, greeting } from '../lib/format';
import { prefersReducedMotion } from '../lib/router';
import { useClaim } from '../lib/store';
import { TodoList } from '../ui/TodoList';

export function Dashboard() {
  const { claim, totals } = useClaim();
  const [grow] = useState(() => !prefersReducedMotion());
  const share = totals.totalClaimedCents > 0 ? Math.min(100, (totals.paidCents / totals.totalClaimedCents) * 100) : 0;
  const name = firstName(claim.owner.name);
  const dates = comingUp(claim, totals);

  return (
    <>
      <header className="ph" style={{ gap: 24 }}>
        <h1 className="t-title">{greeting()}{name ? `, ${name}` : ''}</h1>
        <hr className="rule" />
        <p className="t-sub">{stepLine(claim, totals)}</p>
        <p className="muted">Demo version: please don't upload real documents yet.</p>
      </header>

      <TodoList claim={claim} totals={totals} />

      <section className="card yc" aria-labelledby="yc-title">
        <h2 className="t-head" id="yc-title">Your claim</h2>
        <div className="stack">
          {moneyLines(claim, totals).map((line) => (
            <p className="t-sub" key={line}>{line}</p>
          ))}
        </div>
        <div className={`pbar ${grow ? 'grow' : ''}`} role="img" aria-label={`${Math.round(share)}% paid`}>
          <i style={{ width: `${share.toFixed(1)}%` }} />
        </div>
      </section>

      <section className="card" aria-labelledby="cu-title">
        <h2 className="t-head" id="cu-title">Coming up</h2>
        {dates.length ? (
          <div className="facts">
            {dates.map((d) => (
              <div className="r" key={d}>
                <span>{d}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="muted">No dates coming up.</p>
        )}
      </section>
    </>
  );
}
