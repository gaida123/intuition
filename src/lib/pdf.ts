// The claim package: one PDF for the adjuster, built in the browser with pdf-lib.
// Six sections: summary, business and policy, what happened, costs and receipts,
// lost income worksheet, payments and insurer requests. Uploaded receipt images follow.

import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import type { Claim } from '../types';
import { loadFile } from './files';
import { count, dayRange, fullDate, money, shortInsurer } from './format';
import { closedUntil, computeTotals } from './totals';

const PAGE: [number, number] = [612, 792];
const M = 56;
const INK = rgb(0.125, 0.125, 0.118);
const QUIET = rgb(0.337, 0.337, 0.31);
const RULE = rgb(0.855, 0.855, 0.824);
const DEEP = rgb(0.129, 0.263, 0.322);

/** Standard PDF fonts only cover basic Latin. */
const safe = (t: string) =>
  t
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/[^\x20-\x7E -ÿ]/g, '?');

class Writer {
  page!: PDFPage;
  y = 0;
  n = 0;
  private doc: PDFDocument;
  private font: PDFFont;
  private footer: string;
  constructor(doc: PDFDocument, font: PDFFont, footer: string) {
    this.doc = doc;
    this.font = font;
    this.footer = footer;
    this.newPage();
  }
  newPage() {
    this.page = this.doc.addPage(PAGE);
    this.n += 1;
    this.y = PAGE[1] - M;
    this.page.drawText(safe(this.footer), { x: M, y: 32, size: 8, font: this.font, color: QUIET });
    this.page.drawText(`Page ${this.n}`, { x: PAGE[0] - M - 36, y: 32, size: 8, font: this.font, color: QUIET });
  }
  ensure(h: number) {
    if (this.y - h < M) this.newPage();
  }
  lines(text: string, size: number, width: number): string[] {
    const out: string[] = [];
    for (const para of safe(text).split('\n')) {
      let line = '';
      for (const word of para.split(' ')) {
        const next = line ? `${line} ${word}` : word;
        if (this.font.widthOfTextAtSize(next, size) > width && line) {
          out.push(line);
          line = word;
        } else line = next;
      }
      out.push(line);
    }
    return out;
  }
  text(t: string, o: { size?: number; color?: ReturnType<typeof rgb>; gap?: number } = {}) {
    const size = o.size ?? 10;
    for (const l of this.lines(t, size, PAGE[0] - 2 * M)) {
      this.ensure(size * 1.45);
      this.page.drawText(l, { x: M, y: this.y - size, size, font: this.font, color: o.color ?? INK });
      this.y -= size * 1.45;
    }
    this.y -= o.gap ?? 6;
  }
  heading(t: string) {
    this.ensure(60);
    this.y -= 14;
    this.text(t, { size: 16, color: DEEP, gap: 4 });
    this.rule();
  }
  rule() {
    this.page.drawLine({ start: { x: M, y: this.y }, end: { x: PAGE[0] - M, y: this.y }, thickness: 0.5, color: RULE });
    this.y -= 10;
  }
  /** Label and value row, value right aligned. */
  row(label: string, value: string) {
    const size = 10;
    this.ensure(20);
    this.page.drawText(safe(label), { x: M, y: this.y - size, size, font: this.font, color: QUIET });
    const v = safe(value);
    const w = this.font.widthOfTextAtSize(v, size);
    this.page.drawText(v, { x: PAGE[0] - M - w, y: this.y - size, size, font: this.font, color: INK });
    this.y -= 18;
  }
  /** Table with fixed column widths; numbers in the last column are right aligned. */
  table(head: string[], rows: string[][], widths: number[]) {
    const size = 9;
    const draw = (cells: string[], color: ReturnType<typeof rgb>) => {
      this.ensure(16);
      let x = M;
      cells.forEach((c, i) => {
        const s = safe(c);
        const last = i === cells.length - 1;
        const w = this.font.widthOfTextAtSize(s, size);
        this.page.drawText(s, { x: last ? x + widths[i] - w : x, y: this.y - size, size, font: this.font, color });
        x += widths[i];
      });
      this.y -= 15;
    };
    draw(head, QUIET);
    this.rule();
    for (const r of rows) draw(r, INK);
    this.y -= 6;
  }
}

export async function buildPackagePdf(claim: Claim, kind: 'draft' | 'sent'): Promise<Uint8Array> {
  const t = computeTotals(claim);
  const doc = await PDFDocument.create();
  doc.setTitle(`${claim.business.name} claim package`);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const insurer = shortInsurer(claim.policy.insurer) || 'your insurer';
  const w = new Writer(doc, font, `${claim.business.name}, claim ${claim.claimNumber || 'number not assigned'}${kind === 'draft' ? ', draft' : ''}`);

  // 1. Summary
  w.text(kind === 'draft' ? 'Claim package, draft' : 'Claim package', { size: 11, color: QUIET, gap: 2 });
  w.text(claim.business.name || 'Your business', { size: 26, gap: 4 });
  w.text(`Prepared for ${claim.adjuster.name || 'the adjuster'}, ${insurer}, on ${fullDate(t.today)}.`, { color: QUIET, gap: 16 });
  w.text('Total being claimed', { color: QUIET, gap: 0 });
  w.text(money(t.totalClaimedCents), { size: 30, color: DEEP, gap: 10 });
  w.row('Costs and receipts', money(t.costsCents));
  w.row('Lost income (estimate)', money(t.lostIncomeCents));
  w.row('Paid so far', money(t.paidCents));
  w.row('Estimated remaining, before the deductible', money(t.remainingCents));

  // 2. Business and policy
  w.heading('Business and policy');
  const p = claim.policy;
  w.row('Business', claim.business.name);
  w.row('Type of business', claim.business.type);
  w.row('Address', claim.business.address);
  w.row('Owner', `${claim.owner.name}, ${claim.business.phone}`);
  w.row('Usual opening hours', claim.business.hours);
  w.row('Insurer', p.insurer);
  w.row('Policy number', p.number);
  w.row('Claim number', claim.claimNumber);
  w.row('Adjuster', [claim.adjuster.name, claim.adjuster.email].filter(Boolean).join(', '));
  if (p.deductibleCents !== null) w.row('Deductible', money(p.deductibleCents));
  if (p.interruptionLimitCents !== null) w.row('Business interruption limit', money(p.interruptionLimitCents));
  if (p.propertyLimitCents !== null) w.row('Property damage limit', money(p.propertyLimitCents));
  if (p.proofOfLossDue) w.row('Proof of loss due', fullDate(p.proofOfLossDue));

  // 3. What happened
  w.heading('What happened');
  const i = claim.incident;
  w.row('Cause', i.cause);
  w.row('Date of loss', fullDate(i.dateOfLoss));
  if (i.closed) w.row('Closed', `${i.stillClosed ? `Since ${fullDate(i.closedFrom)}, still closed` : dayRange(i.closedFrom, closedUntil(claim))}, ${count(t.daysClosed, 'day')}`);
  if (i.description) w.text(i.description, { gap: 4 });

  // 4. Costs and receipts
  w.heading('Costs and receipts');
  w.table(
    ['Date', 'Description', 'Policy match', 'Amount'],
    claim.receipts.map((r) => [
      fullDate(r.date),
      r.description,
      `${r.policyMatch}${r.confirmed ? '' : ' (not confirmed)'}`,
      r.amountCents === null ? 'Total not read' : money(r.amountCents),
    ]),
    [80, 170, 170, 80],
  );
  w.row('Costs so far', money(t.costsCents));

  // 5. Lost income worksheet
  w.heading('Lost income worksheet');
  if (claim.sales) {
    w.text(
      `Usual sales are the same days last year plus ${(claim.sales.growth * 100).toFixed(1)}% growth, measured from ${claim.sales.file} (${claim.sales.daysImported} days, ${claim.sales.range}). Missed sales are usual minus actual. This is an estimate; the policy wording decides the final calculation.`,
      { color: QUIET, gap: 8 },
    );
    const days = claim.sales.daily.filter((d) => d.usualCents !== undefined);
    w.table(
      ['Date', 'Usual', 'Actual', 'Missed'],
      days.map((d) => [fullDate(d.date), money(d.usualCents!), money(d.actualCents), money(d.usualCents! - d.actualCents)]),
      [140, 120, 120, 120],
    );
    w.row('Lost income', money(t.lostIncomeCents));
    const answered = claim.costAnswers.map((a, k) => `${claim.costQuestions[k]?.key}: ${a.toLowerCase()}`);
    if (answered.length) w.text(`Costs while closed. ${answered.join(', ')}.`, { color: QUIET });
  } else {
    w.text('No sales history imported yet.', { color: QUIET });
  }

  // 6. Payments and insurer requests
  w.heading('Payments and insurer requests');
  if (claim.paidYet && claim.payments.length) {
    w.table(
      ['Date', 'From', 'What it was for', 'Amount'],
      claim.payments.map((x) => [fullDate(x.date), x.from, x.forWhat, money(x.amountCents)]),
      [90, 180, 150, 80],
    );
  } else w.text('No payments received yet.', { color: QUIET });
  for (const r of claim.requests) {
    w.text(r.question, { gap: 2 });
    w.text(
      r.status === 'answered' ? `Answered ${fullDate(r.sentOn ?? '')}: ${r.answer}` : `Open${r.due ? `, due ${fullDate(r.due)}` : ''}.`,
      { color: QUIET, size: 9, gap: 8 },
    );
  }

  // Receipt images, in the order of the cost log.
  for (const r of claim.receipts) {
    if (!r.fileId) continue;
    const f = await loadFile(r.fileId).catch(() => undefined);
    if (!f) continue;
    try {
      const bytes = new Uint8Array(await f.blob.arrayBuffer());
      const img = f.type === 'image/png' ? await doc.embedPng(bytes) : f.type.startsWith('image/') ? await doc.embedJpg(bytes) : null;
      if (!img) continue;
      w.newPage();
      w.text(`Receipt: ${r.file}`, { color: QUIET });
      const maxW = PAGE[0] - 2 * M;
      const maxH = w.y - M;
      const s = Math.min(maxW / img.width, maxH / img.height, 1);
      w.page.drawImage(img, { x: M, y: w.y - img.height * s, width: img.width * s, height: img.height * s });
    } catch {
      // Skip a file the PDF library can't embed; it is still listed in the cost log.
    }
  }

  return doc.save();
}
