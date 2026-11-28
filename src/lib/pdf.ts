// Builds the one-file claim package: summary, cost log, lost-income worksheet, payments, receipts.

import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import type { Claim } from '../types';
import { CATEGORY_LABELS, LOSS_CAUSES, PAYMENT_LABELS } from '../types';
import type { ClaimTotals } from './claimTotals';
import { prettyDate, todayIso } from './dates';
import { loadFile } from './files';
import { formatCents } from './money';

const PAGE: [number, number] = [612, 792]; // US Letter
const MARGIN = 54;
const INK = rgb(0.1, 0.1, 0.12);
const QUIET = rgb(0.42, 0.42, 0.46);
const RULE = rgb(0.85, 0.85, 0.87);
const ACCENT = rgb(0.16, 0.35, 0.75);

/** Standard PDF fonts only cover basic Latin, so swap anything else for a safe character. */
function safe(text: string): string {
  return text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...')
    .replace(/ /g, ' ')
    .replace(/[^\x20-\x7E -ÿ]/g, '?');
}

class Writer {
  doc: PDFDocument;
  font: PDFFont;
  bold: PDFFont;
  page!: PDFPage;
  y = 0;
  pageNo = 0;
  claimLabel: string;

  constructor(doc: PDFDocument, font: PDFFont, bold: PDFFont, claimLabel: string) {
    this.doc = doc;
    this.font = font;
    this.bold = bold;
    this.claimLabel = claimLabel;
    this.newPage();
  }

  newPage() {
    this.page = this.doc.addPage(PAGE);
    this.pageNo += 1;
    this.y = PAGE[1] - MARGIN;
    this.page.drawText(safe(this.claimLabel), { x: MARGIN, y: 30, size: 8, font: this.font, color: QUIET });
    this.page.drawText(`Page ${this.pageNo}`, { x: PAGE[0] - MARGIN - 40, y: 30, size: 8, font: this.font, color: QUIET });
  }

  ensure(space: number) {
    if (this.y - space < MARGIN) this.newPage();
  }

  /** Wraps text to the given width and writes it. */
  text(str: string, opts: { size?: number; bold?: boolean; color?: ReturnType<typeof rgb>; x?: number; width?: number; gap?: number } = {}) {
    const size = opts.size ?? 10;
    const font = opts.bold ? this.bold : this.font;
    const x = opts.x ?? MARGIN;
    const width = opts.width ?? PAGE[0] - MARGIN - x;
    const words = safe(str).split(' ');
    let line = '';
    const lines: string[] = [];
    for (const w of words) {
      const candidate = line ? `${line} ${w}` : w;
      if (font.widthOfTextAtSize(candidate, size) > width && line) {
        lines.push(line);
        line = w;
      } else line = candidate;
    }
    if (line) lines.push(line);
    for (const l of lines) {
      this.ensure(size + 4);
      this.page.drawText(l, { x, y: this.y - size, size, font, color: opts.color ?? INK });
      this.y -= size + 4;
    }
    this.y -= opts.gap ?? 4;
  }

  heading(str: string) {
    this.ensure(40);
    this.y -= 6;
    this.text(str, { size: 15, bold: true, gap: 8 });
  }

  rule() {
    this.ensure(10);
    this.page.drawLine({ start: { x: MARGIN, y: this.y }, end: { x: PAGE[0] - MARGIN, y: this.y }, thickness: 0.6, color: RULE });
    this.y -= 8;
  }

  /** A simple table: columns are [label, x, align]. */
  table(cols: { label: string; x: number; right?: boolean }[], rows: string[][], boldLast = false) {
    const size = 9;
    const drawRow = (cells: string[], bold: boolean, color = INK) => {
      this.ensure(size + 8);
      cells.forEach((cell, i) => {
        const col = cols[i];
        const font = bold ? this.bold : this.font;
        let value = safe(cell);
        const next = cols[i + 1];
        const maxW = col.right ? 120 : (next ? next.x - col.x - 8 : PAGE[0] - MARGIN - col.x);
        while (font.widthOfTextAtSize(value, size) > maxW && value.length > 3) value = value.slice(0, -4) + '...';
        const w = font.widthOfTextAtSize(value, size);
        this.page.drawText(value, { x: col.right ? col.x - w : col.x, y: this.y - size, size, font, color });
      });
      this.y -= size + 7;
    };
    drawRow(cols.map((c) => c.label), true, QUIET);
    this.rule();
    rows.forEach((r, i) => drawRow(r, boldLast && i === rows.length - 1));
  }
}

export async function buildClaimPackage(claim: Claim, totals: ClaimTotals): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Claim package - ${claim.businessName || 'Business'} - ${claim.claimNumber || 'claim'}`);
  doc.setProducer('Intuition');
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const w = new Writer(doc, font, bold, `${claim.businessName} - Claim ${claim.claimNumber || '(no number)'} - prepared with Intuition`);

  // 1. Summary
  w.text('INSURANCE CLAIM PACKAGE', { size: 9, bold: true, color: ACCENT });
  w.text(claim.businessName || 'Business name', { size: 22, bold: true, gap: 2 });
  w.text(`Prepared ${prettyDate(todayIso())}${claim.isDemo ? ' - DEMO DATA, fictional business' : ''}`, { color: QUIET, gap: 14 });

  const facts: [string, string][] = [
    ['Owner', claim.ownerName || '-'],
    ['Insurer', claim.insurer || '-'],
    ['Policy number', claim.policyNumber || '-'],
    ['Claim number', claim.claimNumber || '-'],
    ['Adjuster', [claim.adjusterName, claim.adjusterEmail, claim.adjusterPhone].filter(Boolean).join(', ') || '-'],
    ['Cause of loss', claim.cause ? LOSS_CAUSES[claim.cause] ?? claim.cause : '-'],
    ['Date of loss', prettyDate(claim.lossDate)],
    ['Closed', `${prettyDate(claim.closedFrom)} to ${prettyDate(claim.closedTo)} (${totals.worksheet.closureDays || '-'} days)`],
    ['Proof of loss due', totals.proofOfLossDue ? prettyDate(totals.proofOfLossDue) : '-'],
  ];
  for (const [k, v] of facts) {
    w.ensure(16);
    w.page.drawText(k, { x: MARGIN, y: w.y - 10, size: 10, font, color: QUIET });
    w.page.drawText(safe(v), { x: MARGIN + 130, y: w.y - 10, size: 10, font: bold, color: INK });
    w.y -= 17;
  }
  if (claim.description.trim()) {
    w.y -= 4;
    w.text(`What happened: ${claim.description.trim()}`, { size: 10 });
  }
  w.y -= 8;
  w.heading('Claim summary');
  w.table(
    [
      { label: 'Item', x: MARGIN },
      { label: 'Amount (CAD)', x: PAGE[0] - MARGIN, right: true },
    ],
    [
      [CATEGORY_LABELS.repairs, formatCents(totals.costsByCategory.repairs)],
      [CATEGORY_LABELS.stock_equipment, formatCents(totals.costsByCategory.stock_equipment)],
      [CATEGORY_LABELS.extra_expense, formatCents(totals.costsByCategory.extra_expense)],
      ['Lost income (estimate, see worksheet)', formatCents(totals.lostIncomeCents)],
      ['Total claimed', formatCents(totals.totalClaimedCents)],
      ['Paid by insurer so far', `-${formatCents(totals.paidCents)}`],
      ['Outstanding', formatCents(totals.outstandingCents)],
    ],
    true,
  );
  if (totals.heldBackCents > 0) {
    w.text(`Of the outstanding amount, ${formatCents(totals.heldBackCents)} is held back by the insurer pending conditions.`, { size: 9, color: QUIET });
  }
  w.y -= 6;
  w.text(
    'This package organises the claimant\'s own records. The lost-income figure is an estimate using the method shown; ' +
      'the policy wording and the adjuster determine the final amount. Intuition does not give coverage or legal advice.',
    { size: 8, color: QUIET },
  );

  // 2. Cost log
  w.newPage();
  w.heading('Cost log');
  const confirmed = claim.costs.filter((c) => c.confirmed).sort((a, b) => a.date.localeCompare(b.date));
  w.table(
    [
      { label: '#', x: MARGIN },
      { label: 'Date', x: MARGIN + 22 },
      { label: 'Vendor', x: MARGIN + 100 },
      { label: 'Category', x: MARGIN + 290 },
      { label: 'Amount', x: PAGE[0] - MARGIN, right: true },
    ],
    [
      ...confirmed.map((c, i) => [String(i + 1), c.date, c.vendor, CATEGORY_LABELS[c.category], formatCents(c.amountCents)]),
      ['', '', 'Total', '', formatCents(totals.confirmedCostsCents)],
    ],
    true,
  );
  w.text('Receipts are attached at the end of this package in the same order (#).', { size: 8, color: QUIET });

  // 3. Lost-income worksheet
  w.newPage();
  w.heading('Lost-income worksheet (estimate)');
  const ws = totals.worksheet;
  if (!ws.valid) {
    w.text(ws.problems.join(' ') || 'No worksheet yet.', { color: QUIET });
  } else {
    w.table(
      [
        { label: 'Step', x: MARGIN },
        { label: 'Amount (CAD)', x: PAGE[0] - MARGIN, right: true },
      ],
      [
        [ws.method === 'last_year' ? 'Same weekdays last year' : 'Recent daily average x days closed', formatCents(ws.lastYearBaseCents ?? ws.expectedSalesCents)],
        ['Growth adjustment', `${(ws.growthRate * 100).toFixed(1)}%`],
        ['Expected sales', formatCents(ws.expectedSalesCents)],
        ['Actual sales while closed', `-${formatCents(ws.actualSalesCents)}`],
        ['Costs that stopped while closed', `-${formatCents(ws.stoppedCostsCents)}`],
        ['Lost income estimate', formatCents(ws.lostIncomeCents)],
      ],
      true,
    );
    w.y -= 6;
    w.text('How it was calculated', { bold: true, size: 11 });
    ws.steps.forEach((s, i) => w.text(`${i + 1}. ${s}`, { size: 9 }));
    if (claim.growthOverride !== null && claim.growthNote) w.text(`Note on growth rate: ${claim.growthNote}`, { size: 9, color: QUIET });
    const stopped = claim.stoppedCosts;
    if (stopped.length) {
      w.y -= 6;
      w.text('Monthly costs reviewed', { bold: true, size: 11 });
      w.table(
        [
          { label: 'Cost', x: MARGIN },
          { label: 'Stopped while closed?', x: MARGIN + 260 },
          { label: 'Per month', x: PAGE[0] - MARGIN, right: true },
        ],
        stopped.map((c) => [c.name, c.stopped ? 'Yes - deducted' : 'No - continued', formatCents(c.monthlyCents)]),
      );
    }
    w.text(`Sales records used: ${claim.sales.length} days (${claim.sales[0]?.date ?? '-'} to ${claim.sales.at(-1)?.date ?? '-'}).`, { size: 8, color: QUIET });
  }

  // 4. Payments
  w.newPage();
  w.heading('Payments and amounts held back');
  const pays = [...claim.payments].sort((a, b) => a.date.localeCompare(b.date));
  if (pays.length === 0) w.text('No payments recorded yet.', { color: QUIET });
  else
    w.table(
      [
        { label: 'Date', x: MARGIN },
        { label: 'Type', x: MARGIN + 80 },
        { label: 'Note', x: MARGIN + 200 },
        { label: 'Amount', x: PAGE[0] - MARGIN, right: true },
      ],
      pays.map((p) => [p.date, PAYMENT_LABELS[p.type], p.note ?? '', formatCents(p.amountCents)]),
    );
  const openRequests = claim.requests.filter((r) => !r.done);
  if (openRequests.length) {
    w.y -= 8;
    w.text('Open items requested by the insurer', { bold: true, size: 11 });
    openRequests.forEach((r) => w.text(`- ${r.description} (due ${prettyDate(r.dueDate)})`, { size: 9 }));
  }

  // 5. Receipts
  for (const [i, c] of confirmed.entries()) {
    if (!c.fileId) continue;
    const file = await loadFile(c.fileId);
    if (!file) continue;
    const bytes = await file.blob.arrayBuffer();
    const caption = `Receipt #${i + 1}: ${c.vendor} - ${c.date} - ${formatCents(c.amountCents)}`;
    try {
      if (file.type === 'application/pdf') {
        const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
        const pages = await doc.copyPages(src, src.getPageIndices());
        pages.forEach((p, n) => {
          doc.addPage(p);
          p.drawText(safe(`${caption}${pages.length > 1 ? ` (page ${n + 1})` : ''}`), { x: 20, y: 12, size: 8, font, color: QUIET });
        });
        continue;
      }
      const image = file.type === 'image/png' ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
      const page = doc.addPage(PAGE);
      page.drawText(safe(caption), { x: MARGIN, y: PAGE[1] - MARGIN, size: 11, font: bold, color: INK });
      const maxW = PAGE[0] - MARGIN * 2;
      const maxH = PAGE[1] - MARGIN * 2 - 30;
      const scale = Math.min(maxW / image.width, maxH / image.height, 1);
      page.drawImage(image, {
        x: MARGIN + (maxW - image.width * scale) / 2,
        y: MARGIN + (maxH - image.height * scale),
        width: image.width * scale,
        height: image.height * scale,
      });
    } catch (err) {
      console.warn('Could not attach receipt', c.fileName, err);
    }
  }

  return doc.save();
}
