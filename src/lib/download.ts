// Files the owner can take with them: the lost income worksheet, payments, and the package PDF.

import type { Claim } from '../types';

export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const csvCell = (v: string | number) => {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (rows: (string | number)[][]) => rows.map((r) => r.map(csvCell).join(',')).join('\n');
const dollars = (cents: number) => (cents / 100).toFixed(2);

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'claim';

export function downloadWorksheet(claim: Claim) {
  const rows: (string | number)[][] = [['date', 'usual', 'actual', 'missed']];
  for (const d of claim.sales?.daily ?? []) {
    rows.push([
      d.date,
      d.usualCents === undefined ? '' : dollars(d.usualCents),
      dollars(d.actualCents),
      d.usualCents === undefined ? '' : dollars(d.usualCents - d.actualCents),
    ]);
  }
  saveBlob(new Blob([csv(rows)], { type: 'text/csv' }), `${slug(claim.business.name)}-lost-income-worksheet.csv`);
}

export function downloadPayments(claim: Claim) {
  const rows: (string | number)[][] = [['date', 'from', 'what it was for', 'amount']];
  for (const p of claim.payments) rows.push([p.date, p.from, p.forWhat, dollars(p.amountCents)]);
  saveBlob(new Blob([csv(rows)], { type: 'text/csv' }), `${slug(claim.business.name)}-payments.csv`);
}

export async function downloadPackage(claim: Claim, kind: 'draft' | 'sent') {
  // pdf-lib is large, so it loads only when someone downloads.
  const { buildPackagePdf } = await import('./pdf');
  const bytes = await buildPackagePdf(claim, kind);
  saveBlob(new Blob([bytes as BlobPart], { type: 'application/pdf' }), `${slug(claim.business.name)}-claim-package${kind === 'draft' ? '-draft' : ''}.pdf`);
}
