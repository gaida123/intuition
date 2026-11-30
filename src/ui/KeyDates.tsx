// Key dates built from the claim: the rows behind the Dashboard's Coming up list, and askedFor() for insurer questions.

import { count, day, dayRange, firstName, fullDate, money, shortInsurer } from '../lib/format';
import { closedUntil, type Totals } from '../lib/totals';
import type { Claim } from '../types';

interface Row {
  name: string;
  marks: { from: string; to?: string }[];
  tag: string;
  tagLeft?: boolean;
  caption: string;
  meaning: string;
  link: string;
  to: string;
  /** Already dealt with: an answered request, or the deadline once the claim is sent. */
  done?: boolean;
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
      name: `${who}’s question`,
      marks: [{ from: req.due! }],
      tag: day(req.due!),
      caption: `Due ${day(req.due!)}`,
      meaning: open ? `${who} is waiting on ${what ? `your ${what}` : 'your answer'}.` : `You sent your answer on ${day(req.sentOn ?? req.due!)}.`,
      link: 'Open request',
      to: 'requests',
      done: !open,
    });
  }
  if (claim.policy.proofOfLossDue) {
    rows.push({
      name: 'Last day to send your claim',
      marks: [{ from: claim.policy.proofOfLossDue }],
      tag: day(claim.policy.proofOfLossDue),
      tagLeft: true,
      caption: `Due ${day(claim.policy.proofOfLossDue)}`,
      meaning: `Your full claim has to reach ${insurer} by this date.`,
      link: 'Open claim package',
      to: 'package',
      done: Boolean(claim.sentOn),
    });
  }
  return rows;
}
