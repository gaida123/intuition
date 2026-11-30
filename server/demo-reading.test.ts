import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { demoReading } from './demo-reading.js';

describe('sample-only demo reading', () => {
  it.each([
    ['restoration-invoice.png', 'Westside Water Restoration Ltd.', 1827, '2026-11-05'],
    ['fridge-repair.png', 'Coastal Refrigeration Services', 1330.88, '2026-11-08'],
    ['pop-up-cart-rental.png', 'Granville Event Rentals', 798, '2026-11-12'],
  ])('recognises %s by the original bytes', (file, vendor, total, date) => {
    const result = demoReading('receipt', readFileSync(`sample-data/receipts/${file}`));
    expect(result).toMatchObject({ vendor, total, date });
  });

  it('reads the letter amounts without counting the held-back amount as paid', () => {
    const result = demoReading('letter', readFileSync('sample-data/insurer-letter.png'));
    expect(result).toEqual({ payments: [
      { type: 'partial', amount: 12500, date: '2026-12-01', note: 'Further payment towards business interruption loss' },
      { type: 'held_back', amount: 1200, date: null, note: 'Replacement espresso grinder, awaiting supplier installation invoice' },
    ] });
  });

  it('does not recognise a renamed unrelated file or a wrong document kind', () => {
    expect(demoReading('receipt', Buffer.from('restoration-invoice.png'))).toBeNull();
    expect(demoReading('policy', readFileSync('sample-data/receipts/restoration-invoice.png'))).toBeNull();
    expect(demoReading('receipt', readFileSync('sample-data/insurer-letter.png'))).toBeNull();
  });

  it('does not match altered sample contents', () => {
    const original = readFileSync('sample-data/receipts/restoration-invoice.png');
    const altered = Buffer.concat([original, Buffer.from('not the sample')]);
    expect(demoReading('receipt', altered)).toBeNull();
  });
});
