// Made-up demo claim: "Maya's Cafe" flooded by a burst pipe. All names and numbers are fictional.

import type { Claim, SalesRecord } from '../types';
import { dateRange, toUtcMs } from './dates';

/** Small seeded random generator so the demo is identical every time. */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

export const DEMO = {
  lossDate: '2026-11-02',
  closedFrom: '2026-11-03',
  closedTo: '2026-11-23',
  salesFrom: '2024-11-01',
  salesTo: '2026-11-27',
};

export function demoSales(): SalesRecord[] {
  const rand = seeded(42);
  const startMs = toUtcMs(DEMO.salesFrom);
  return dateRange(DEMO.salesFrom, DEMO.salesTo).map((date) => {
    const d = new Date(`${date}T00:00:00Z`);
    const weekday = d.getUTCDay();
    const month = d.getUTCMonth() + 1;
    const base = weekday === 0 || weekday === 6 ? 2400 : 1800;
    const season = month >= 6 && month <= 8 ? 1.1 : month === 12 ? 1.15 : 1;
    const years = (toUtcMs(date) - startMs) / (365 * 86_400_000);
    const growth = 1 + 0.08 * years; // the cafe grows about 8% a year
    const noise = 0.92 + rand() * 0.16;
    let dollars = base * season * growth * noise;

    if (date >= DEMO.closedFrom && date <= DEMO.closedTo) {
      // Fully closed, then a takeout window for the last 4 days.
      dollars = date >= '2026-11-20' ? dollars * 0.25 : 0;
    }
    return { date, amountCents: Math.round(dollars * 100) };
  });
}

export interface DemoReceipt {
  fileName: string;
  vendor: string;
  date: string;
  amountCents: number;
  category: Claim['costs'][number]['category'];
  lines: [string, string][];
}

export const DEMO_RECEIPTS: DemoReceipt[] = [
  {
    fileName: 'pacific-plumbing-invoice.jpg',
    vendor: 'Pacific Coast Plumbing',
    date: '2026-11-03',
    amountCents: 234_000,
    category: 'repairs',
    lines: [
      ['Emergency call-out (after hours)', '$380.00'],
      ['Replace burst supply line, 3/4 in.', '$1,240.00'],
      ['Drywall opening and patch', '$465.00'],
      ['Materials', '$143.57'],
      ['GST 5%', '$111.43'],
    ],
  },
  {
    fileName: 'espresso-grinder-receipt.jpg',
    vendor: 'Barista Supply Co.',
    date: '2026-11-06',
    amountCents: 189_000,
    category: 'stock_equipment',
    lines: [
      ['Commercial espresso grinder', '$1,600.00'],
      ['Install and calibration', '$200.00'],
      ['GST 5%', '$90.00'],
    ],
  },
  {
    fileName: 'dehumidifier-rental.jpg',
    vendor: 'DryFast Equipment Rentals',
    date: '2026-11-04',
    amountCents: 64_000,
    category: 'extra_expense',
    lines: [
      ['Industrial dehumidifier x2, 7 days', '$560.00'],
      ['Delivery and pickup', '$49.52'],
      ['GST 5%', '$30.48'],
    ],
  },
  {
    fileName: 'spoiled-stock-list.jpg',
    vendor: 'Maya\'s Cafe (stock write-off)',
    date: '2026-11-03',
    amountCents: 78_000,
    category: 'stock_equipment',
    lines: [
      ['Dairy and oat milk', '$214.00'],
      ['Pastries and baked goods', '$318.00'],
      ['Coffee beans (water damaged)', '$248.00'],
    ],
  },
];

export function demoClaimBase(): Omit<Claim, 'costs'> {
  return {
    businessName: "Maya's Cafe",
    ownerName: 'Maya Chen',
    industry: 'Cafe',
    insurer: 'Coastal Mutual Insurance (fictional)',
    policyNumber: 'CMB-4471902',
    claimNumber: 'CM-2026-118473',
    adjusterName: 'Jordan Patel',
    adjusterEmail: 'jordan.patel@example.com',
    adjusterPhone: '604-555-0142',
    deductibleCents: 100_000,
    propertyLimitCents: 25_000_000,
    biLimitCents: 5_000_000,
    proofOfLossDays: 30,
    cause: 'water',
    description:
      'A supply pipe burst behind the espresso bar overnight and flooded the front of house. We closed for repairs and drying, then reopened with a takeout window for the last few days.',
    lossDate: DEMO.lossDate,
    closedFrom: DEMO.closedFrom,
    closedTo: DEMO.closedTo,
    sales: demoSales(),
    stoppedCosts: [
      { id: 'sc-1', name: 'Ingredients and coffee beans', monthlyCents: 1_400_000, stopped: true },
      { id: 'sc-2', name: 'Card processing fees', monthlyCents: 90_000, stopped: true },
      { id: 'sc-3', name: 'Part-time wages', monthlyCents: 900_000, stopped: false },
      { id: 'sc-4', name: 'Rent', monthlyCents: 650_000, stopped: false },
    ],
    growthOverride: null,
    growthNote: '',
    payments: [
      { id: 'pay-1', type: 'advance', amountCents: 500_000, date: '2026-11-10', note: 'Emergency advance on the claim' },
      { id: 'pay-2', type: 'partial', amountCents: 300_000, date: '2026-11-24', note: 'Partial payment for repairs' },
      {
        id: 'pay-3',
        type: 'held_back',
        amountCents: 80_000,
        date: '2026-11-24',
        note: 'Held back until the grinder installation invoice is provided',
      },
    ],
    requests: [
      { id: 'rq-1', description: 'Proof of loss form, signed', dueDate: '2026-12-02', done: false },
      { id: 'rq-2', description: 'Sales records for the last 2 years', dueDate: '2026-11-20', done: true },
      { id: 'rq-3', description: 'Grinder installation invoice', dueDate: '2026-12-05', done: false },
    ],
    createdAt: '2026-11-03',
    isDemo: true,
  };
}
