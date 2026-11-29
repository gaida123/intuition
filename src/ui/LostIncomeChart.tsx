// The lost income chart: one component, identical on Dashboard and Lost income.
// Ink line for actual sales; Deep blue gradient between usual and actual for the days you can claim,
// with a dashed usual edge. Hover or tap snaps to the nearest day. Draws once per visit.

import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { day, fullDate, moneyWhole } from '../lib/format';
import { prefersReducedMotion } from '../lib/router';
import { lostIncomeCents } from '../lib/totals';
import type { SalesDay } from '../types';

const H = 256;
const L = 48;
const TOP = 47.4;
const BOT = 210;

function scaleMax(maxCents: number): { max: number; step: number } {
  const steps = [50_000, 100_000, 200_000, 250_000, 500_000, 1_000_000, 2_000_000, 5_000_000];
  for (const step of steps) {
    const max = Math.max(step * 4, Math.ceil(maxCents / step) * step);
    if (max / step <= 4) return { max, step };
  }
  return { max: Math.ceil(maxCents / 5_000_000) * 5_000_000, step: 5_000_000 };
}

export function LostIncomeChart({ daily, closedFrom, closedTo }: { daily: SalesDay[]; closedFrom?: string; closedTo?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const [animate] = useState(() => !prefersReducedMotion());

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    setW(el.clientWidth);
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const n = daily.length - 1;
  const { max, step } = useMemo(() => scaleMax(Math.max(...daily.map((d) => Math.max(d.actualCents, d.usualCents ?? 0)), 1)), [daily]);
  const x = (i: number) => L + ((w - L) * i) / Math.max(1, n);
  const y = (cents: number) => BOT - ((BOT - TOP) * cents) / max;

  const pts = daily.map((d, i) => `${x(i).toFixed(1)},${y(d.actualCents).toFixed(1)}`).join(' ');
  const usualIdx = daily.map((d, i) => (d.usualCents === undefined ? -1 : i)).filter((i) => i >= 0);
  const topEdge = usualIdx.map((i) => `${x(i).toFixed(1)},${y(daily[i].usualCents!).toFixed(1)}`);
  const bottomEdge = [...usualIdx].reverse().map((i) => `${x(i).toFixed(1)},${y(daily[i].actualCents).toFixed(1)}`);

  const grid: number[] = [];
  for (let v = 0; v <= max; v += step) grid.push(v);
  const labelEvery = w < 520 ? Math.max(step, 100_000) : step;

  const ticks = [closedFrom, closedTo]
    .map((d) => (d ? daily.findIndex((s) => s.date === d) : -1))
    .filter((i, k, all) => i > 0 && i < n && all.indexOf(i) === k);

  const missed = lostIncomeCents(daily);
  const first = daily[0]?.date ?? '';
  const last = daily[n]?.date ?? '';
  const label = `Your daily sales, ${day(first)} to ${day(last)}.${missed > 0 && closedFrom && closedTo ? ` You missed ${moneyWhole(missed)} while closed ${day(closedFrom)} to ${day(closedTo)}.` : ''}`;

  const pick = (clientX: number) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect || w <= L) return;
    const i = Math.round(((clientX - rect.left - L) / (w - L)) * n);
    setHover(Math.max(0, Math.min(n, i)));
  };

  // Tooltip placement: 14px right of the guide, flipped left near the edge.
  const TIP_W = 190;
  const tipStyle = hover === null ? {} : x(hover) + 14 + TIP_W > w ? { right: w - x(hover) + 14 } : { left: x(hover) + 14 };

  const hd = hover !== null ? daily[hover] : null;

  return (
    <div className="chartbox" ref={box}>
      {w > 80 && (
        <svg role="img" aria-label={label} viewBox={`0 0 ${w} ${H}`} preserveAspectRatio="none">
          <defs>
            <linearGradient id="missed-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" style={{ stopColor: 'var(--chart-highlight)' }} stopOpacity=".32" />
              <stop offset="1" style={{ stopColor: 'var(--chart-highlight)' }} stopOpacity=".04" />
            </linearGradient>
          </defs>
          <g fontSize="12" style={{ fill: 'var(--text-secondary)' }} fontFamily="inherit">
            {grid.map((v) => (
              <g key={v}>
                <line x1={L} x2={w} y1={y(v)} y2={y(v)} style={{ stroke: 'var(--chart-grid)' }} strokeWidth=".5" />
                {v % labelEvery === 0 && (
                  <text x={40} y={y(v) + 4} textAnchor="end">
                    {v ? moneyWhole(v) : '$0'}
                  </text>
                )}
              </g>
            ))}
            <text x={L} y={244}>{day(first)}</text>
            <text x={w} y={244} textAnchor="end">{day(last)}</text>
            {ticks.map((i) => (
              <g key={i}>
                <line x1={x(i)} x2={x(i)} y1={212} y2={220} style={{ stroke: 'var(--text-primary)' }} />
                <text x={x(i)} y={244} textAnchor="middle" style={{ fill: 'var(--text-primary)' }}>{day(daily[i].date)}</text>
              </g>
            ))}
          </g>
          {usualIdx.length > 1 && (
            <g className={`c-fill ${animate ? 'draw' : ''}`}>
              <polygon points={`${topEdge.join(' ')} ${bottomEdge.join(' ')}`} fill="url(#missed-fill)" />
              <polyline points={topEdge.join(' ')} fill="none" style={{ stroke: 'var(--chart-highlight)' }} strokeWidth="1.3" strokeDasharray="4 4" />
            </g>
          )}
          <polyline className={`c-line ${animate ? 'draw' : ''}`} pathLength={1} points={pts} fill="none" style={{ stroke: 'var(--text-primary)' }} strokeWidth="1.3" strokeLinejoin="round" />
          {hd && hover !== null && (
            <g pointerEvents="none">
              <line x1={x(hover)} x2={x(hover)} y1={TOP - 8} y2={BOT} style={{ stroke: 'var(--stroke-control)' }} strokeWidth=".5" />
              <rect x={x(hover) - 3.5} y={y(hd.actualCents) - 3.5} width="7" height="7" style={{ fill: 'var(--text-primary)' }} />
            </g>
          )}
          <rect
            className="hit"
            x={L}
            y={0}
            width={Math.max(0, w - L)}
            height={BOT}
            fill="transparent"
            onPointerMove={(e) => pick(e.clientX)}
            onPointerDown={(e) => pick(e.clientX)}
            onPointerLeave={() => setHover(null)}
          />
        </svg>
      )}
      {hd && (
        <div className="tip" style={tipStyle}>
          <p className="t-cap muted">{fullDate(hd.date)}</p>
          {hd.usualCents !== undefined ? (
            <>
              <div className="r"><span>Usual</span><span>{moneyWhole(hd.usualCents)}</span></div>
              <div className="r"><span>Actual</span><span>{moneyWhole(hd.actualCents)}</span></div>
              <div className="r muted"><span>Missed</span><span>{moneyWhole(Math.max(0, hd.usualCents - hd.actualCents))}</span></div>
            </>
          ) : (
            <div className="r"><span>Your sales</span><span>{moneyWhole(hd.actualCents)}</span></div>
          )}
        </div>
      )}
      {/* A table ignores the 1px height, so the clipping box wraps it */}
      <div className="sr-only">
      <table>
        <caption>Daily sales</caption>
        <thead>
          <tr><th>Date</th><th>Usual</th><th>Actual</th></tr>
        </thead>
        <tbody>
          {daily.map((d) => (
            <tr key={d.date}>
              <td>{fullDate(d.date)}</td>
              <td>{d.usualCents === undefined ? '' : moneyWhole(d.usualCents)}</td>
              <td>{moneyWhole(d.actualCents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}

export function ChartLegend({ long, growth }: { long?: boolean; growth?: number }) {
  if (!long) {
    return (
      <div className="legend">
        <div className="it"><span className="sw-line" /><span className="t-cap">Your sales</span></div>
        <div className="it"><span className="sw-fill" /><span className="t-cap">Sales you missed</span></div>
      </div>
    );
  }
  const pct = `${((growth ?? 0) * 100).toFixed(1)}%`;
  return (
    <div className="legend long">
      <div className="it">
        <div className="sw"><span className="sw-line" /></div>
        <div>
          <p>Your sales</p>
          <p className="t-cap muted" style={{ maxWidth: 240 }}>What you actually took in each day.</p>
        </div>
      </div>
      <div className="it">
        <div className="sw"><span className="sw-fill" /></div>
        <div>
          <p>Sales you missed</p>
          <p className="t-cap muted" style={{ maxWidth: 380 }}>
            What you would normally have sold, from the same days last year plus {pct} growth, minus what you did sell.
          </p>
        </div>
      </div>
    </div>
  );
}
