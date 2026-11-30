// Dashboard: greeting, then What to do next, Your claim, its steps, Lost income and Key dates.

import { useState } from 'react';
import { closedUntil } from '../lib/totals';
import { firstName, greeting, money, moneyWhole } from '../lib/format';
import { navigate, prefersReducedMotion } from '../lib/router';
import { useClaim } from '../lib/store';
import { ClaimSteps } from '../ui/ClaimSteps';
import { TextLink } from '../ui/controls';
import { KeyDates } from '../ui/KeyDates';
import { ChartLegend, LostIncomeChart } from '../ui/LostIncomeChart';
import { TodoList } from '../ui/TodoList';
import { useCountUp } from '../ui/Workspace';

export function Dashboard() {
  const { claim, totals } = useClaim();
  const paidShown = useCountUp(totals.paidCents);
  const [grow] = useState(() => !prefersReducedMotion());
  const share = totals.totalClaimedCents > 0 ? Math.min(100, (totals.paidCents / totals.totalClaimedCents) * 100) : 0;
  const name = firstName(claim.owner.name);

  return (
    <>
      <header className="ph" style={{ gap: 24 }}>
        <h1 className="t-title">{greeting()}{name ? `, ${name}` : ''}</h1>
        <hr className="rule" />
      </header>

      <TodoList claim={claim} totals={totals} />

      <section className="card yc" aria-labelledby="yc-title">
        <h2 className="t-head" id="yc-title">Your claim</h2>
        <div className="yc-fig">
          <span className="money">
            <span className="d">{moneyWhole(paidShown)}</span>
          </span>
          <p className="t-sub muted">of {money(totals.totalClaimedCents)} claimed</p>
        </div>
        <div className={`pbar ${grow ? 'grow' : ''}`} role="img" aria-label={`${Math.round(share)}% paid`}>
          <i style={{ width: `${share.toFixed(1)}%` }} />
        </div>
        <div className="yc-split">
          <div>
            <p className="t-cap muted">Paid</p>
            <p>{money(totals.paidCents)}</p>
          </div>
          <div className="r">
            <p className="t-cap muted">Still to come</p>
            <p>{money(totals.remainingCents)}</p>
          </div>
        </div>
        <div className="yc-split yc-rows">
          <div>
            <p className="t-cap muted">Lost income</p>
            <p>{money(totals.lostIncomeCents)}</p>
          </div>
          <div className="r">
            <p className="t-cap muted">Costs</p>
            <p>{money(totals.costsCents)}</p>
          </div>
        </div>
      </section>

      <ClaimSteps claim={claim} totals={totals} />

      <section className="card chart-card" aria-labelledby="li-title">
        <h2 className="t-head" id="li-title">Lost income</h2>
        {claim.sales ? (
          <>
            <LostIncomeChart daily={claim.sales.daily} closedFrom={claim.incident.closed ? claim.incident.closedFrom : undefined} closedTo={claim.incident.closed ? closedUntil(claim) : undefined} />
            <ChartLegend />
          </>
        ) : (
          <p className="muted">
            Import your past sales to see what you lost while closed. <TextLink tone="blue" onClick={() => navigate('lost-income')}>Add your sales</TextLink>
          </p>
        )}
      </section>

      <section className="card chart-card" style={{ gap: 8 }} aria-labelledby="kd-title">
        <h2 className="t-head" id="kd-title">Key dates</h2>
        <KeyDates claim={claim} totals={totals} />
      </section>
    </>
  );
}
