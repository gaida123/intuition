// The claim, as one record. Money is integer cents; dates are YYYY-MM-DD strings (UTC).

export interface Owner {
  name: string;
  email: string;
}

export interface Business {
  name: string;
  type: string;
  hours: string;
  address: string;
  phone: string;
}

export interface Policy {
  insurer: string;
  number: string;
  deductibleCents: number | null;
  interruptionLimitCents: number | null;
  propertyLimitCents: number | null;
  proofOfLossDue: string;
  /** The uploaded policy file, if any, and what we read from it. */
  file: string | null;
  fileId?: string;
  pagesRead: number | null;
  /** Where each field came from, by field key, for example "Page 3". */
  sources: Partial<Record<PolicyField, string>>;
}

export type PolicyField = 'insurer' | 'number' | 'deductibleCents' | 'interruptionLimitCents' | 'propertyLimitCents' | 'proofOfLossDue';

export interface Incident {
  cause: string;
  dateOfLoss: string;
  description: string;
  closed: boolean;
  closedFrom: string;
  reopened: string;
  stillClosed: boolean;
  photos: string[];
}

export interface Receipt {
  id: string;
  date: string;
  description: string;
  /** null when the total could not be read. Counts as 0 until the owner types it. */
  amountCents: number | null;
  file: string;
  /** Set when the file itself is stored in IndexedDB. */
  fileId?: string;
  demoReading?: boolean;
  category: string;
  policyMatch: string;
  why: string;
  confirmed: boolean;
}

export interface Payment {
  id: string;
  date: string;
  from: string;
  forWhat: string;
  amountCents: number;
  proof?: string;
  proofId?: string;
  demoReading?: boolean;
}

export interface SalesDay {
  date: string;
  actualCents: number;
  /** What the owner would normally have sold. Only on days inside the loss window. */
  usualCents?: number;
}

/** One day of an imported sales history. */
export interface SalesRecord {
  date: string;
  amountCents: number;
}

export interface Sales {
  file: string;
  daysImported: number;
  range: string;
  /** Measured year-over-year growth, for example 0.078. */
  growth: number;
  normalWeekCents: number;
  daily: SalesDay[];
}

export interface InsurerRequest {
  id: string;
  question: string;
  askedBy: string;
  askedOn: string;
  why: string;
  due: string | null;
  status: 'open' | 'answered';
  answer: string;
  attachments: string[];
  sentOn: string | null;
}

export type CostAnswer = 'Kept paying' | 'Stopped';

export interface CostQuestion {
  q: string;
  key: string;
  detail?: string;
}

export type TrackingStage = 'sent' | 'received' | 'review' | 'decision' | 'paid';

export interface Claim {
  version: 2;
  owner: Owner;
  business: Business;
  policy: Policy;
  claimNumber: string;
  adjuster: { name: string; email: string };
  incident: Incident;
  receipts: Receipt[];
  /** Answer to "Has your insurer paid you anything yet?" */
  paidYet: boolean;
  payments: Payment[];
  sales: Sales | null;
  /** The four "costs while you were closed" questions and the answers so far, index aligned. */
  costQuestions: CostQuestion[];
  costAnswers: CostAnswer[];
  requests: InsurerRequest[];
  /** Setup step (0 to 6) while setup is unfinished, null once the workspace is open. */
  setupStep: number | null;
  sentOn: string | null;
  stage: TrackingStage;
  /** Actual Gmail acceptance for a demo email, never proof of insurer receipt. */
  emailDelivery?: { recipient: string; messageId: string; sentAt: string } | null;
  followUps: string[];
  /** Fixed "today" for the demo so its story always reads the same. */
  demoToday?: string;
}

export const BUSINESS_TYPES = ['Grocery store', 'Cafe', 'Restaurant', 'Retail shop', 'Salon', 'Other'];
export const LOSS_CAUSES = ['Water, burst pipe', 'Fire', 'Storm', 'Break-in', 'Power outage', 'Other'];
export const PAYMENT_PURPOSES = ['Advance', 'Lost income', 'Repairs', 'Replacement stock', 'Other'];
