import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';

// These samples are not in Ruben's JSON. Values below are transcribed from
// the four fictional sample images, not inferred from the uploaded filename.
const samples = [
  { file: 'receipts/restoration-invoice.png', kind: 'receipt', result: {
    vendor: 'Westside Water Restoration Ltd.', date: '2026-11-05', total: 1827,
    category: 'repairs', confidence: { vendor: 1, date: 1, amount: 1 },
  } },
  { file: 'receipts/fridge-repair.png', kind: 'receipt', result: {
    vendor: 'Coastal Refrigeration Services', date: '2026-11-08', total: 1330.88,
    category: 'repairs', confidence: { vendor: 1, date: 1, amount: 1 },
  } },
  { file: 'receipts/pop-up-cart-rental.png', kind: 'receipt', result: {
    vendor: 'Granville Event Rentals', date: '2026-11-12', total: 798,
    category: 'extra_expense', confidence: { vendor: 1, date: 1, amount: 1 },
  } },
  { file: 'insurer-letter.png', kind: 'letter', result: { payments: [
    { type: 'partial', amount: 12500, date: '2026-12-01', note: 'Further payment towards business interruption loss' },
    { type: 'held_back', amount: 1200, date: null, note: 'Replacement espresso grinder, awaiting supplier installation invoice' },
  ] } },
];

const sha256 = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');
const readings = new Map(samples.map((sample) => [
  sha256(readFileSync(path.resolve('sample-data', sample.file))), sample,
]));

export function demoReading(kind: string, bytes: Buffer) {
  const sample = readings.get(sha256(bytes));
  return sample?.kind === kind ? sample.result : null;
}
