// Product previews shown inside the landing page. Static markup built from the demo claim with the app's own
// classes, so they look like the real screens without touching the store (which would write to localStorage).

import type { ReactNode } from 'react';
import { demoClaim } from '../../lib/demo';
import { money, moneyWhole } from '../../lib/format';
import { computeTotals } from '../../lib/totals';
import { FileRow, Money, Pill } from '../../ui/controls';
import { Icon, type IconName } from '../../ui/icons';
import { ChartLegend, LostIncomeChart } from '../../ui/LostIncomeChart';

export const CLAIM = demoClaim();
export const TOTALS = computeTotals(CLAIM);
const SALES = CLAIM.sales?.daily ?? [];

const NAV: [string, IconName][] = [
  ['Dashboard', 'dashboard'], ['Costs and receipts', 'receipts'], ['Lost income', 'lost'],
  ['Payments', 'payments'], ['Claim package', 'folder'], ['Claim details', 'shield'],
];

/** Scaled 1280x800 (420x560 on phones) screen. inert: never focusable or clickable. */
export function Frame({ active, children, className = '' }: { active: number; children: ReactNode; className?: string }) {
  return (
    <div className={`ld-frame ${className}`} inert aria-hidden="true">
      <div className="inner">
        <div className="ws">
          <aside className="sidebar">
            <div className="acct">
              <span className="tx">
                <span className="t-cap muted">Business account</span>
                <span className="t-sub">{CLAIM.business.name}</span>
              </span>
            </div>
            <nav className="nav">
              {NAV.map(([label, icon], i) => (
                <a key={label} aria-current={i === active ? 'page' : undefined}>
                  <Icon name={icon} />
                  <span>{label}</span>
                </a>
              ))}
            </nav>
          </aside>
          <main className="main">{children}</main>
        </div>
      </div>
    </div>
  );
}

export function Header({ title }: { title: string }) {
  return (
    <header className="ph">
      <h1 className="t-title">{title}</h1>
      <hr className="rule" />
    </header>
  );
}

export function ChartCard({ show }: { show: boolean }) {
  return (
    <section className="card chart-card">
      <h2 className="t-head">Lost income</h2>
      <div className="ld-chart">{show && <LostIncomeChart daily={SALES} closedFrom={CLAIM.incident.closedFrom} closedTo={CLAIM.incident.reopened} />}</div>
      <ChartLegend />
    </section>
  );
}

export function DashboardPreview({ chart }: { chart: boolean }) {
  const share = TOTALS.totalClaimedCents > 0 ? Math.min(100, (TOTALS.paidCents / TOTALS.totalClaimedCents) * 100) : 0;
  return (
    <Frame active={0}>
      <Header title={`Good morning, ${CLAIM.owner.name.split(' ')[0]}`} />
      <section className="card yc">
        <h2 className="t-head">Your claim</h2>
        <div className="yc-fig">
          <span className="money"><span className="d">{moneyWhole(TOTALS.paidCents)}</span></span>
          <p className="t-sub muted">of {money(TOTALS.totalClaimedCents)} claimed</p>
        </div>
        <div className="pbar"><i data-w={`${share.toFixed(1)}%`} style={{ width: `${share.toFixed(1)}%` }} /></div>
      </section>
      <ChartCard show={chart} />
    </Frame>
  );
}

export function WhatHappenedPreview() {
  return (
    <Frame active={5}>
      <Header title="What happened" />
      <div className="field">
        <span className="lb">Tell us in your own words</span>
        <textarea className="inp" readOnly defaultValue={CLAIM.incident.description} />
      </div>
      <div className="field">
        <span className="lb">Did you have to close?</span>
        <div className="opts">
          <button type="button" className="opt" aria-pressed="false">Yes</button>
          <button type="button" className="opt" aria-pressed="false">No</button>
        </div>
      </div>
      <div><button type="button" className="btn primary">Continue</button></div>
    </Frame>
  );
}

export function ReceiptsPreview() {
  const rows = CLAIM.receipts.slice(0, 4);
  return (
    <Frame active={1}>
      <Header title="Costs and receipts" />
      <button type="button" className="upload">
        <span>Add receipts</span>
        <span className="t-cap muted">Photos or PDFs. We read the date and total.</span>
      </button>
      <div className="stack" style={{ gap: 8 }}>
        {rows.map((r, i) => (
          <FileRow key={r.id} boxed name={r.description} caption={r.amountCents === null ? 'Total not read' : money(r.amountCents)}
            pill={i === 0 ? <Pill tone="ok">Confirmed</Pill> : <Pill tone="warn">Review</Pill>} />
        ))}
      </div>
      <p className="muted" data-total>4 receipts so far, 3 to review</p>
    </Frame>
  );
}

export function PackagePreview() {
  const parts = ['Proof of loss', 'Lost income', 'Receipts', 'Payments'];
  return (
    <Frame active={4}>
      <header className="ph">
        <div className="bar">
          <h1 className="t-title">Claim package</h1>
          <button type="button" className="btn primary">Send to insurer</button>
        </div>
        <hr className="rule" />
      </header>
      <div className="ld-pkg">
        {parts.map((t) => (
          <div key={t} className="card bx"><p className="t-sub">{t}</p><p className="t-cap muted">Ready</p></div>
        ))}
      </div>
      <div className="todo">
        {['Answer the insurer request', 'Confirm two receipts'].map((t, i) => (
          <div key={t} className="it">
            <span className="num">{i + 1}</span>
            <span className="tx"><span>{t}</span></span>
            <button type="button" className="btn">Open</button>
          </div>
        ))}
      </div>
    </Frame>
  );
}

export function PaymentsPreview() {
  const share = TOTALS.totalClaimedCents > 0 ? (TOTALS.paidCents / TOTALS.totalClaimedCents) * 100 : 0;
  return (
    <Frame active={3}>
      <header className="ph">
        <div className="bar">
          <h1 className="t-title">Payments</h1>
          <button type="button" className="btn">Add payment</button>
        </div>
        <hr className="rule" />
      </header>
      <section className="card">
        <p className="t-sub">Still owed</p>
        <span data-fig><Money cents={TOTALS.remainingCents} /></span>
        <div className="track"><i data-w={`${share.toFixed(1)}%`} style={{ width: `${share.toFixed(1)}%`, background: 'var(--action-primary)' }} /><i className="rem" style={{ flex: 1 }} /></div>
        <div><button type="button" className="btn primary">Record a payment</button></div>
      </section>
    </Frame>
  );
}
