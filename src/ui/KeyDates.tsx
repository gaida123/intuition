// Key dates: an interactive timeline built from the claim. Markers before today are grey, after today Deep blue.
// Click a row (or Enter/Space) to open a small card anchored at its marker; one card at a time.

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { addDays, daysBetween } from '../lib/dates';
import { count, day, dayRange, firstName, fullDate, money, shortInsurer } from '../lib/format';
import { navigate } from '../lib/router';
import { closedUntil, type Totals } from '../lib/totals';
import type { Claim } from '../types';

const LABEL_W = 200;
const ROW_H = 44;

interface Row {
  name: string;
  marks: { from: string; to?: string }[];
  tag: string;
  tagLeft?: boolean;
  caption: string;
  meaning: string;
  link: string;
  to: string;
}

/** "Can you send the October bank statement for your business account?" becomes "October bank statement". */
export function askedFor(question: string): string | null {
  const m = question.match(/send (?:us )?(?:the |your )(.+?)(?: for .+)?\?$/i);
  return m ? m[1] : null;
}

function joinDates(dates: string[]): string {
  const d = dates.map(day);
  return d.length <= 1 ? d.join('') : `${d.slice(0, -1).join(', ')} and ${d[d.length - 1]}`;
}

export function buildRows(claim: Claim, totals: Totals): Row[] {
  const rows: Row[] = [];
  const i = claim.incident;
  const insurer = shortInsurer(claim.policy.insurer) || 'Your insurer';
  if (i.dateOfLoss) {
    const firstSentence = i.description.split(/(?<=\.)\s/)[0]?.trim();
    rows.push({
      name: 'Incident',
      marks: [{ from: i.dateOfLoss }],
      tag: day(i.dateOfLoss),
      caption: fullDate(i.dateOfLoss),
      meaning: firstSentence || i.cause,
      link: 'View claim details',
      to: 'details',
    });
  }
  if (i.closed && i.closedFrom) {
    const until = closedUntil(claim);
    rows.push({
      name: 'Closed',
      marks: [{ from: i.closedFrom, to: until }],
      tag: count(totals.daysClosed, 'day'),
      caption: `${i.stillClosed ? `Since ${day(i.closedFrom)}, still closed` : dayRange(i.closedFrom, until)}, ${count(totals.daysClosed, 'day')}`,
      meaning: 'The days you lost sales for.',
      link: 'See lost income',
      to: 'lost-income',
    });
  }
  const pays = claim.paidYet ? [...claim.payments].sort((a, b) => a.date.localeCompare(b.date)) : [];
  if (pays.length) {
    const allAdvances = pays.every((p) => /advance/i.test(p.forWhat));
    const noun = count(pays.length, allAdvances ? 'advance' : 'payment');
    rows.push({
      name: 'Payments',
      marks: pays.map((p) => ({ from: p.date })),
      tag: noun,
      caption: joinDates(pays.map((p) => p.date)),
      meaning: `${insurer} paid ${money(totals.paidCents)}${pays.length > 1 ? ` in ${noun}` : ''}.`,
      link: 'See payments',
      to: 'payments',
    });
  }
  const dated = claim.requests.filter((r) => r.due);
  const open = dated.filter((r) => r.status === 'open').sort((a, b) => a.due!.localeCompare(b.due!))[0];
  const req = open ?? dated.sort((a, b) => b.due!.localeCompare(a.due!))[0];
  if (req) {
    const what = askedFor(req.question);
    const who = firstName(req.askedBy) || 'Your adjuster';
    rows.push({
      name: 'Insurer answer',
      marks: [{ from: req.due! }],
      tag: day(req.due!),
      caption: `Due ${day(req.due!)}`,
      meaning: open ? `${who} is waiting on ${what ? `your ${what}` : 'your answer'}.` : `You sent your answer on ${day(req.sentOn ?? req.due!)}.`,
      link: 'Open request',
      to: 'requests',
    });
  }
  if (claim.policy.proofOfLossDue) {
    rows.push({
      name: 'Proof of loss',
      marks: [{ from: claim.policy.proofOfLossDue }],
      tag: day(claim.policy.proofOfLossDue),
      tagLeft: true,
      caption: `Due ${day(claim.policy.proofOfLossDue)}`,
      meaning: `Your full claim has to reach ${insurer} by this date.`,
      link: 'Open claim package',
      to: 'package',
    });
  }
  return rows;
}

const firstOfMonth = (iso: string) => `${iso.slice(0, 8)}01`;

export function KeyDates({ claim, totals }: { claim: Claim; totals: Totals }) {
  const rows = buildRows(claim, totals);
  const [open, setOpen] = useState<number | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    if (open === null) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (!t.closest('.kd-card') && !t.closest('.kd-row')) setOpen(null);
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        rowRefs.current[open]?.focus();
        setOpen(null);
      }
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!rows.length) return <p className="muted">Add the date of loss to see your key dates.</p>;

  const today = totals.today;
  const all = rows.flatMap((r) => r.marks.flatMap((m) => [m.from, m.to ?? m.from]));
  all.push(today);
  const sorted = [...all].sort();
  const start = addDays(firstOfMonth(sorted[0]), -1);
  const end = addDays(sorted[sorted.length - 1], 5);
  const span = Math.max(1, daysBetween(start, end));
  const pos = (iso: string) => Math.max(0, Math.min(1, daysBetween(start, iso) / span));
  const at = (f: number, dx = 0) => `calc(${LABEL_W}px + (100% - ${LABEL_W}px) * ${f.toFixed(4)} + ${dx}px)`;

  // Columns on the 1st and 15th, up to the first of the month after today (Nov 1, Nov 15, Dec 1 in the demo).
  const lastColumn = addDays(firstOfMonth(addDays(firstOfMonth(today), 32)), 0);
  const gridDates: string[] = [];
  for (let d = addDays(start, 1); d <= end && d <= lastColumn; d = addDays(d, 1)) if (d.endsWith('-01') || d.endsWith('-15')) gridDates.push(d);
  // A label that would sit on the Today line goes to the left of the row's first marker instead.
  const todayF = pos(today);

  const tone = (iso: string) => (iso < today ? 'var(--text-secondary)' : 'var(--action-primary)');
  const height = rows.length * ROW_H;

  const onKey = (e: KeyboardEvent, k: number) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setOpen((o) => (o === k ? null : k));
    }
  };

  return (
    <div className="kd-scroll">
      <div className="kd" ref={wrap}>
        <div className="kd-axis t-cap muted" aria-hidden="true">
          {gridDates.map((d) => (
            <span key={d} style={{ left: at(pos(d), -16), top: 4 }}>{day(d)}</span>
          ))}
        </div>
        <div className="kd-body" style={{ height: height + 30 }}>
          {gridDates.map((d) => (
            <i key={d} className="kd-grid" style={{ left: at(pos(d)), height }} />
          ))}
          {rows.map((r, k) => {
            const isOpen = open === k;
            const anchor = pos(r.marks[0].from);
            const lastMark = r.marks[r.marks.length - 1];
            const lastF = pos(lastMark.to ?? lastMark.from);
            const right = anchor > 0.62;
            return (
              <div
                key={r.name}
                ref={(el) => {
                  rowRefs.current[k] = el;
                }}
                className="kd-row"
                style={{ top: k * ROW_H }}
                role="button"
                tabIndex={0}
                aria-expanded={isOpen}
                aria-label={`${r.name}, ${r.caption}`}
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest('.kd-card')) return;
                  setOpen(isOpen ? null : k);
                }}
                onKeyDown={(e) => onKey(e, k)}
              >
                <p className="name">{r.name}</p>
                {r.marks.map((m) =>
                  m.to ? (
                    <i key={m.from} className="kd-mark" style={{ left: at(pos(m.from), -6), width: `calc((100% - ${LABEL_W}px) * ${(pos(m.to) - pos(m.from)).toFixed(4)} + 12px)`, background: tone(m.to) }} />
                  ) : (
                    <i key={m.from} className="kd-mark" style={{ left: at(pos(m.from), -6), width: 12, background: tone(m.from) }} />
                  ),
                )}
                <span
                  className="kd-tag"
                  style={
                    r.tagLeft
                      ? { right: `calc((100% - ${LABEL_W}px) * ${(1 - lastF).toFixed(4)} + 14px)` }
                      : todayF > lastF && todayF - lastF < 0.08
                        ? { right: `calc((100% - ${LABEL_W}px) * ${(1 - anchor).toFixed(4)} + 14px)` }
                        : { left: at(lastF, 14) }
                  }
                >
                  {r.tag}
                </span>
                {isOpen && (
                  <div
                    className="kd-card"
                    role="dialog"
                    aria-label={r.name}
                    style={{
                      ...(right ? { right: `calc((100% - ${LABEL_W}px) * ${(1 - lastF).toFixed(4)} - 6px)` } : { left: at(anchor, -6) }),
                      ...(k >= 2 ? { bottom: 38 } : { top: 38 }),
                    }}
                  >
                    <p className="t-cap muted">{r.caption}</p>
                    <p>{r.meaning}</p>
                    <button type="button" className="link blue" onClick={() => navigate(r.to)}>
                      {r.link}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
          <i className="kd-today" style={{ left: at(pos(today)), height }} />
          <span className="kd-label t-cap" style={{ left: at(pos(today), -17), top: height + 8, color: 'var(--action-primary)' }}>
            Today
          </span>
        </div>
      </div>
    </div>
  );
}
