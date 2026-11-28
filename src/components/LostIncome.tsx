import { useRef, useState } from 'react';
import { parseSalesCsv, salesToCsv } from '../lib/csv';
import { demoSales } from '../lib/demoData';
import { addDays, dateRange, prettyDate } from '../lib/dates';
import { YEAR_OFFSET_DAYS } from '../lib/lostIncome';
import { centsToInput, formatCents, parseToCents } from '../lib/money';
import { newId } from '../lib/files';
import type { StoppedCost } from '../types';
import type { ScreenProps } from './common';

export default function LostIncome({ claim, totals, update, notify }: ScreenProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const ws = totals.worksheet;
  const [growthText, setGrowthText] = useState(claim.growthOverride !== null ? (claim.growthOverride * 100).toFixed(1) : '');

  const importCsv = async (file: File) => {
    const result = parseSalesCsv(await file.text());
    if (result.records.length === 0) {
      notify("Couldn't find a date and sales column in that file.");
      return;
    }
    update({ sales: result.records });
    notify(`Imported ${result.records.length} days of sales${result.skipped ? ` (${result.skipped} rows skipped)` : ''}.`);
  };

  const downloadSample = () => {
    const blob = new Blob([salesToCsv(demoSales())], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'sample-daily-sales.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const patchStopped = (id: string, patch: Partial<StoppedCost>) =>
    update((c) => ({ stoppedCosts: c.stoppedCosts.map((s) => (s.id === id ? { ...s, ...patch } : s)) }));

  const setGrowth = (text: string) => {
    setGrowthText(text);
    const n = Number(text);
    update({ growthOverride: text.trim() === '' || !Number.isFinite(n) ? null : n / 100 });
  };

  const salesFrom = claim.sales[0]?.date;
  const salesTo = claim.sales.at(-1)?.date;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Lost income</h1>
          <p>We compare what you would normally have sold while closed with what you actually sold, then take off the costs you didn't have to pay.</p>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h2 style={{ marginBottom: 12 }}>1. Closure dates</h2>
          <div className="form-grid">
            <label className="field">
              Closed from
              <input type="date" value={claim.closedFrom} onChange={(e) => update({ closedFrom: e.target.value })} />
            </label>
            <label className="field">
              Closed until
              <input type="date" value={claim.closedTo} onChange={(e) => update({ closedTo: e.target.value })} />
            </label>
          </div>
        </div>

        <div className="card">
          <h2 style={{ marginBottom: 12 }}>2. Past sales</h2>
          {claim.sales.length > 0 ? (
            <p style={{ marginBottom: 12 }}>
              <span className="pill good">{claim.sales.length} days imported</span>{' '}
              <span style={{ color: 'var(--ink-2)', fontSize: 14 }}>{prettyDate(salesFrom!)} to {prettyDate(salesTo!)}</span>
            </p>
          ) : (
            <p className="note" style={{ marginBottom: 12 }}>Export daily sales from Square, Lightspeed or Toast (or a spreadsheet) with a date and a sales column. Two years is best.</p>
          )}
          <div className="row">
            <input ref={fileRef} type="file" accept=".csv,text/csv" style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; if (f) importCsv(f); e.target.value = ''; }} />
            <button className="btn primary" onClick={() => fileRef.current?.click()}>{claim.sales.length ? 'Replace sales CSV' : 'Import sales CSV'}</button>
            <button className="btn ghost" onClick={downloadSample}>Download a sample CSV</button>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <div>
            <h2>3. Monthly costs: which ones stopped while you were closed?</h2>
            <p style={{ color: 'var(--ink-2)', fontSize: 14, marginTop: 4 }}>Costs that stopped (like ingredients) are taken off. Costs that continued (like rent) are not.</p>
          </div>
          <button className="btn small" onClick={() => update((c) => ({ stoppedCosts: [...c.stoppedCosts, { id: newId(), name: '', monthlyCents: 0, stopped: true }] }))}>
            Add a cost
          </button>
        </div>
        {claim.stoppedCosts.length === 0 ? (
          <div className="empty">Add your regular monthly costs, then tick the ones that stopped.</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Cost</th>
                <th className="num">Per month (CAD)</th>
                <th>Stopped while closed?</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {claim.stoppedCosts.map((s) => (
                <StoppedRow key={s.id} cost={s} onPatch={(p) => patchStopped(s.id, p)} onRemove={() => update((c) => ({ stoppedCosts: c.stoppedCosts.filter((x) => x.id !== s.id) }))} />
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card">
        <div className="card-head">
          <h2>4. Your lost-income worksheet</h2>
          <span className="pill warn">Estimate · your policy wording decides the final number</span>
        </div>
        {!ws.valid ? (
          <div className="note">{ws.problems.join(' ')}</div>
        ) : (
          <div className="grid-2">
            <div>
              <div className="calc">
                <span>{ws.method === 'last_year' ? `Same ${ws.closureDays} weekdays last year` : `Recent average x ${ws.closureDays} days`}</span>
                <span className="v">{formatCents(ws.lastYearBaseCents ?? ws.expectedSalesCents)}</span>
                {ws.method === 'last_year' && (
                  <>
                    <span className="op">x growth {ws.growthSource === 'override' ? '(set by you)' : ''}</span>
                    <span className="v">{ws.growthRate >= 0 ? '+' : ''}{(ws.growthRate * 100).toFixed(1)}%</span>
                  </>
                )}
                <span>Expected sales</span>
                <span className="v">{formatCents(ws.expectedSalesCents)}</span>
                <span className="op">- Actual sales while closed</span>
                <span className="v">{formatCents(ws.actualSalesCents)}</span>
                <span className="op">- Costs that stopped</span>
                <span className="v">{formatCents(ws.stoppedCostsCents)}</span>
                <span className="result">Lost income estimate</span>
                <span className="v result">{formatCents(ws.lostIncomeCents)}</span>
              </div>
              <div style={{ marginTop: 18 }}>
                <label className="field">
                  Set your own growth rate (optional, %)
                  <input inputMode="decimal" placeholder={ws.growthSource === 'measured' ? `Measured: ${(ws.growthRate * 100).toFixed(1)}%` : 'e.g. 5'} value={growthText} onChange={(e) => setGrowth(e.target.value)} />
                </label>
                {claim.growthOverride !== null && (
                  <label className="field" style={{ marginTop: 10 }}>
                    Why? (shown in your package)
                    <input value={claim.growthNote} placeholder="e.g. We opened a second counter in September" onChange={(e) => update({ growthNote: e.target.value })} />
                  </label>
                )}
              </div>
            </div>
            <div>
              <h3 style={{ marginBottom: 10 }}>How we worked it out</h3>
              <ol className="steps">
                {ws.steps.map((s) => <li key={s}>{s}</li>)}
              </ol>
            </div>
          </div>
        )}
      </div>

      {ws.valid && ws.method === 'last_year' && <ClosureChart claim={claim} growth={ws.growthRate} />}
    </>
  );
}

function StoppedRow({ cost, onPatch, onRemove }: { cost: StoppedCost; onPatch: (p: Partial<StoppedCost>) => void; onRemove: () => void }) {
  const [amount, setAmount] = useState(cost.monthlyCents ? centsToInput(cost.monthlyCents) : '');
  return (
    <tr>
      <td><input value={cost.name} placeholder="e.g. Ingredients" onChange={(e) => onPatch({ name: e.target.value })} style={{ width: '100%' }} /></td>
      <td className="num">
        <input inputMode="decimal" style={{ width: 130, textAlign: 'right' }} value={amount} onChange={(e) => setAmount(e.target.value)} onBlur={() => { const c = parseToCents(amount); onPatch({ monthlyCents: c ?? 0 }); }} />
      </td>
      <td>
        <label className="row" style={{ gap: 8, fontSize: 14 }}>
          <input type="checkbox" checked={cost.stopped} onChange={(e) => onPatch({ stopped: e.target.checked })} />
          {cost.stopped ? 'Yes, take it off' : 'No, it continued'}
        </label>
      </td>
      <td className="num"><button className="btn small ghost" onClick={onRemove}>Remove</button></td>
    </tr>
  );
}

/** Daily bars: expected (last year x growth) vs actual sales during the closure. */
function ClosureChart({ claim, growth }: { claim: ScreenProps['claim']; growth: number }) {
  const index = new Map(claim.sales.map((s) => [s.date, s.amountCents]));
  const days = dateRange(claim.closedFrom, claim.closedTo);
  const rows = days.map((d) => ({
    date: d,
    expected: (index.get(addDays(d, -YEAR_OFFSET_DAYS)) ?? 0) * (1 + growth),
    actual: index.get(d) ?? 0,
  }));
  const max = Math.max(1, ...rows.map((r) => Math.max(r.expected, r.actual)));
  const W = 900, H = 220, left = 56, bottom = 30, top = 14;
  const plotW = W - left - 10;
  const plotH = H - bottom - top;
  const slot = plotW / rows.length;
  const bw = Math.max(2, slot * 0.36);
  const y = (v: number) => top + plotH - (v / max) * plotH;
  const ticks = [0, 0.5, 1].map((f) => f * max);

  return (
    <div className="card">
      <div className="card-head">
        <h2>Expected vs actual sales while closed</h2>
        <div className="legend" style={{ marginTop: 0 }}>
          <span><i style={{ background: '#c9cdf3' }} />Expected (last year + growth)</span>
          <span><i style={{ background: 'var(--brand)' }} />Actual</span>
        </div>
      </div>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Daily expected versus actual sales during the closure">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={left} x2={W - 10} y1={y(t)} y2={y(t)} stroke="#eee" />
            <text x={left - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#777">{`$${Math.round(t / 100).toLocaleString()}`}</text>
          </g>
        ))}
        {rows.map((r, i) => {
          const x = left + i * slot + slot / 2;
          return (
            <g key={r.date}>
              <rect x={x - bw - 1} y={y(r.expected)} width={bw} height={top + plotH - y(r.expected)} fill="#c9cdf3" rx="2" />
              <rect x={x + 1} y={y(r.actual)} width={bw} height={top + plotH - y(r.actual)} fill="#3b4cca" rx="2" />
              {(i === 0 || i === rows.length - 1 || i % 7 === 0) && (
                <text x={x} y={H - 10} textAnchor="middle" fontSize="11" fill="#777">{prettyDate(r.date).replace(/, \d{4}$/, '')}</text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
