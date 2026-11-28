import { useMemo } from 'react';
import type { Screen } from '../App';
import type { Claim } from '../types';
import { CATEGORY_LABELS, LOSS_CAUSES, PAYMENT_LABELS, type CostCategory } from '../types';
import type { ClaimTotals } from '../lib/claimTotals';
import { computeInsights, readiness, type Severity } from '../lib/insights';
import { formatCents } from '../lib/money';
import { prettyDate, todayIso } from '../lib/dates';
import type { Update } from './common';
import Requests from './Requests';

const SEVERITY: Record<Severity, { label: string; pill: string }> = {
  urgent: { label: 'Do now', pill: 'bad' },
  warn: { label: 'This week', pill: 'warn' },
  info: { label: 'Worth doing', pill: 'brand' },
};

export default function Home({ claim, totals, go, update }: { claim: Claim; totals: ClaimTotals; go: (s: Screen) => void; update: Update }) {
  const insights = useMemo(() => computeInsights(claim, totals), [claim, totals]);
  const ready = useMemo(() => readiness(claim, totals), [claim, totals]);
  const today = todayIso();
  const days = totals.daysToProofOfLoss;
  const ws = totals.worksheet;

  const claimed = totals.totalClaimedCents;
  const pct = (v: number) => (claimed > 0 ? Math.min(100, (v / claimed) * 100) : 0);
  const paidPct = pct(totals.paidCents);
  const heldPct = Math.min(100 - paidPct, pct(totals.heldBackCents));
  const notYetPaid = Math.max(0, totals.outstandingCents - totals.heldBackCents);
  const deductible = claim.deductibleCents ?? 0;

  const timeline = [
    { date: claim.lossDate, label: `Loss${claim.cause ? `: ${LOSS_CAUSES[claim.cause] ?? claim.cause}` : ''}` },
    { date: claim.closedFrom, label: 'Closed' },
    { date: claim.closedTo, label: claim.closedTo >= today ? 'Expected to reopen' : 'Reopened' },
    { date: totals.proofOfLossDue ?? '', label: 'Proof of loss usually due', key: true },
    ...claim.payments.map((p) => ({ date: p.date, label: `${PAYMENT_LABELS[p.type]}: ${formatCents(p.amountCents)}` })),
    ...claim.requests.filter((r) => !r.done).map((r) => ({ date: r.dueDate, label: `Insurer needs: ${r.description}`, key: true })),
  ]
    .filter((t) => t.date)
    .sort((a, b) => a.date.localeCompare(b.date));

  const meta = [claim.insurer || 'Insurer not set', claim.claimNumber ? `Claim ${claim.claimNumber}` : 'No claim number', claim.lossDate ? `Loss on ${prettyDate(claim.lossDate)}` : ''].filter(Boolean);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{claim.businessName || 'Your claim'}</h1>
          <p>{meta.join(' · ')}</p>
        </div>
        <div className="row">
          <button className="btn" onClick={() => go('details')}>Edit details</button>
          <button className="btn primary" onClick={() => go('package')}>Claim package and email</button>
        </div>
      </div>

      {days !== null && (
        <div className={`deadline ${days <= 7 ? 'bad' : ''}`}>
          <strong>{days < 0 ? `${Math.abs(days)} days late` : `${days} days`}</strong>
          <span>
            {days < 0 ? 'Your proof of loss was due' : 'until your proof of loss is usually due'} ({prettyDate(totals.proofOfLossDue!)}, {claim.proofOfLossDays || 30} days after the loss).
            Check the exact deadline in your policy or with your adjuster.
          </span>
        </div>
      )}

      <div className="grid-4">
        <div className="stat">
          <div className="label">Costs logged</div>
          <div className="value">{formatCents(totals.confirmedCostsCents)}</div>
          <div className="sub">{claim.costs.filter((c) => c.confirmed).length} confirmed{totals.unconfirmedCount ? ` · ${totals.unconfirmedCount} to review` : ''}</div>
        </div>
        <div className="stat">
          <div className="label">Lost income (estimate)</div>
          <div className="value">{ws.valid ? formatCents(totals.lostIncomeCents) : '—'}</div>
          <div className="sub">{ws.valid ? `${ws.closureDays} days closed` : 'Import sales to estimate'}</div>
        </div>
        <div className="stat">
          <div className="label">Paid so far</div>
          <div className="value">{formatCents(totals.paidCents)}</div>
          <div className="sub">{claimed > 0 ? `${Math.round(paidPct)}% of what you've claimed` : 'Nothing claimed yet'}</div>
        </div>
        <div className="stat accent">
          <div className="label">Still owed</div>
          <div className="value">{formatCents(totals.outstandingCents)}</div>
          <div className="sub">{totals.heldBackCents ? `incl. ${formatCents(totals.heldBackCents)} held back` : `of ${formatCents(claimed)} claimed`}</div>
        </div>
      </div>

      <div className="dash-main">
        <div className="card">
          <div className="card-head">
            <h2>Your action plan</h2>
            <span className="pill quiet">{insights.length ? `${insights.length} to do` : 'All clear'}</span>
          </div>
          {insights.length === 0 ? (
            <div className="empty">Nothing needs you right now. Check back when the insurer replies or pays.</div>
          ) : (
            <ol className="insights">
              {insights.map((i) => (
                <li key={i.id} className={`insight ${i.severity}`}>
                  <div style={{ flex: 1 }}>
                    <div className="row" style={{ gap: 8 }}>
                      <span className={`pill ${SEVERITY[i.severity].pill}`}>{SEVERITY[i.severity].label}</span>
                      <strong>{i.title}</strong>
                    </div>
                    <p>{i.detail}</p>
                  </div>
                  {i.action && <button className="btn small" onClick={() => go(i.action!.screen)}>{i.action.label}</button>}
                </li>
              ))}
            </ol>
          )}
        </div>

        <div className="card">
          <div className="card-head">
            <h2>Claim readiness</h2>
            <span className="score">{ready.percent}%</span>
          </div>
          <div className="bar" role="progressbar" aria-valuenow={ready.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Claim readiness">
            <span style={{ width: `${ready.percent}%`, background: 'var(--brand)' }} />
          </div>
          <ul className="checklist" style={{ marginTop: 16 }}>
            {ready.items.map((item) => (
              <li key={item.label}>
                <span className={`check ${item.done ? 'done' : ''}`}>{item.done ? '✓' : ''}</span>
                <span style={{ flex: 1, color: item.done ? 'var(--ink-2)' : 'var(--ink)' }}>{item.label}</span>
                {!item.done && <button className="btn small ghost" onClick={() => go(item.go)}>Go</button>}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="grid-2" style={{ marginTop: 16 }}>
        <div className="card">
          <div className="card-head">
            <h2>Where the money is</h2>
            <span style={{ color: 'var(--ink-2)', fontSize: 14 }}>Claimed {formatCents(claimed)}</span>
          </div>
          <div className="bar">
            <span style={{ width: `${paidPct}%`, background: 'var(--good)' }} />
            <span style={{ width: `${heldPct}%`, background: 'var(--warn)' }} />
          </div>
          <div className="legend">
            <span><i style={{ background: 'var(--good)' }} />Paid {formatCents(totals.paidCents)}</span>
            <span><i style={{ background: 'var(--warn)' }} />Held back {formatCents(totals.heldBackCents)}</span>
            <span><i style={{ background: 'var(--line)' }} />Not yet paid {formatCents(notYetPaid)}</span>
          </div>
          <div className="calc" style={{ marginTop: 18, fontSize: 14 }}>
            {(Object.keys(CATEGORY_LABELS) as CostCategory[]).map((k) => (
              <Line key={k} label={CATEGORY_LABELS[k]} cents={totals.costsByCategory[k]} />
            ))}
            <Line label="Lost income (estimate)" cents={totals.lostIncomeCents} />
            <span className="result">Total claimed</span><span className="v result">{formatCents(claimed)}</span>
            {deductible > 0 && (
              <>
                <span className="op">- Your deductible</span><span className="v">{formatCents(deductible)}</span>
                <span>Likely from the insurer, at most</span><span className="v">{formatCents(Math.max(0, claimed - deductible))}</span>
              </>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <h2>Lost income</h2>
            <button className="btn small ghost" onClick={() => go('income')}>See worksheet</button>
          </div>
          {!ws.valid ? (
            <p className="note">{ws.problems.join(' ')}</p>
          ) : (
            <>
              <div className="mini-stats">
                <div><span>Days closed</span><strong>{ws.closureDays}</strong></div>
                <div><span>Lost per day</span><strong>{formatCents(Math.round(totals.lostIncomeCents / Math.max(1, ws.closureDays)))}</strong></div>
                <div><span>Growth used</span><strong>{ws.growthRate >= 0 ? '+' : ''}{(ws.growthRate * 100).toFixed(1)}%</strong></div>
              </div>
              <div className="calc" style={{ marginTop: 16, fontSize: 14 }}>
                <Line label="Expected sales" cents={ws.expectedSalesCents} />
                <Line label="- Actual sales while closed" cents={ws.actualSalesCents} op />
                <Line label="- Costs that stopped" cents={ws.stoppedCostsCents} op />
                <span className="result">Lost income</span><span className="v result">{formatCents(totals.lostIncomeCents)}</span>
              </div>
              <p className="note" style={{ marginTop: 14 }}>
                {ws.method === 'last_year' ? 'Based on the same weekdays last year, adjusted for growth.' : 'Based on your recent daily average (less than a year of history).'} An estimate: your policy and adjuster decide the final amount.
              </p>
            </>
          )}
        </div>
      </div>

      <div className="grid-2" style={{ marginTop: 16 }}>
        <div className="card">
          <h2 style={{ marginBottom: 14 }}>Key dates</h2>
          {timeline.length === 0 ? (
            <p className="note">Add your loss and closure dates to see your timeline.</p>
          ) : (
            <ol className="timeline">
              {timeline.map((t, n) => (
                <li key={`${t.date}-${n}`} className={`${t.date < today ? 'past' : ''} ${t.key && t.date >= today ? 'key' : ''}`}>
                  <span className="when">{prettyDate(t.date)}</span>
                  <span>{t.label}</span>
                </li>
              ))}
            </ol>
          )}
        </div>

        <div className="card">
          <div className="card-head">
            <h2>Claim facts</h2>
            <button className="btn small ghost" onClick={() => go('details')}>Edit</button>
          </div>
          <dl className="facts">
            <dt>Insurer</dt><dd>{claim.insurer || '—'}</dd>
            <dt>Policy</dt><dd>{claim.policyNumber || '—'}</dd>
            <dt>Claim</dt><dd>{claim.claimNumber || '—'}</dd>
            <dt>Adjuster</dt>
            <dd>
              {claim.adjusterName || '—'}
              {claim.adjusterEmail && <> · <a href={`mailto:${claim.adjusterEmail}`}>{claim.adjusterEmail}</a></>}
              {claim.adjusterPhone && <> · <a href={`tel:${claim.adjusterPhone}`}>{claim.adjusterPhone}</a></>}
            </dd>
            <dt>Cause</dt><dd>{claim.cause ? LOSS_CAUSES[claim.cause] ?? claim.cause : '—'}</dd>
            <dt>Closed</dt><dd>{claim.closedFrom ? `${prettyDate(claim.closedFrom)} to ${prettyDate(claim.closedTo)}` : '—'}</dd>
            {claim.deductibleCents !== null && <><dt>Deductible</dt><dd>{formatCents(claim.deductibleCents)}</dd></>}
            {claim.propertyLimitCents !== null && <><dt>Property limit</dt><dd>{formatCents(claim.propertyLimitCents)}</dd></>}
            {claim.biLimitCents !== null && <><dt>Interruption limit</dt><dd>{formatCents(claim.biLimitCents)}</dd></>}
          </dl>
          {claim.description && <p className="note" style={{ marginTop: 14 }}>{claim.description}</p>}
        </div>
      </div>

      <div style={{ marginTop: 16 }}>
        <Requests claim={claim} update={update} />
      </div>
    </>
  );
}

function Line({ label, cents, op }: { label: string; cents: number; op?: boolean }) {
  return (
    <>
      <span className={op ? 'op' : ''}>{label}</span>
      <span className="v">{formatCents(cents)}</span>
    </>
  );
}
