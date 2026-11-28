// Core data types for Intuition. Money is always stored as integer cents.

export type CostCategory = 'repairs' | 'stock_equipment' | 'extra_expense';

export const CATEGORY_LABELS: Record<CostCategory, string> = {
  repairs: 'Repairs',
  stock_equipment: 'Damaged stock and equipment',
  extra_expense: 'Extra costs to keep operating',
};

export interface Confidence {
  vendor?: number;
  date?: number;
  amount?: number;
}

export interface CostItem {
  id: string;
  vendor: string;
  date: string; // YYYY-MM-DD
  amountCents: number;
  category: CostCategory;
  confirmed: boolean;
  note?: string;
  fileId?: string;
  fileName?: string;
  fileType?: string;
  fileHash?: string;
  aiStatus?: 'reading' | 'done' | 'failed' | 'manual';
  confidence?: Confidence;
}

export interface SalesRecord {
  date: string; // YYYY-MM-DD, one row per day
  amountCents: number;
}

export interface StoppedCost {
  id: string;
  name: string;
  monthlyCents: number;
  stopped: boolean; // true = this cost did not happen while closed
}

export type PaymentType = 'advance' | 'partial' | 'final' | 'held_back';

export const PAYMENT_LABELS: Record<PaymentType, string> = {
  advance: 'Advance',
  partial: 'Partial payment',
  final: 'Final payment',
  held_back: 'Held back by insurer',
};

export interface Payment {
  id: string;
  type: PaymentType;
  amountCents: number;
  date: string;
  note?: string;
  fileId?: string;
  fileName?: string;
}

export interface InsurerRequest {
  id: string;
  description: string;
  dueDate: string;
  done: boolean;
}

export const LOSS_CAUSES: Record<string, string> = {
  water: 'Water or burst pipe',
  fire: 'Fire or smoke',
  storm: 'Storm, wind or hail',
  flood: 'Flood',
  theft: 'Theft or vandalism',
  power: 'Power outage or equipment breakdown',
  other: 'Something else',
};

export interface Claim {
  businessName: string;
  ownerName: string;
  industry: string;
  insurer: string;
  policyNumber: string;
  claimNumber: string;
  adjusterName: string;
  adjusterEmail: string;
  adjusterPhone: string;
  deductibleCents: number | null;
  propertyLimitCents: number | null; // property damage limit, as the owner entered it
  biLimitCents: number | null; // business interruption (lost income) limit
  proofOfLossDays: number | null; // from the policy; null = the usual 30
  cause: string; // key of LOSS_CAUSES, or ''
  description: string;
  lossDate: string;
  closedFrom: string;
  closedTo: string;
  costs: CostItem[];
  sales: SalesRecord[];
  stoppedCosts: StoppedCost[];
  growthOverride: number | null; // e.g. 0.05 = +5%
  growthNote: string;
  payments: Payment[];
  requests: InsurerRequest[];
  createdAt: string;
  packageDownloadedAt?: string;
  /** Guided setup step while the owner is onboarding; undefined once they reach the dashboard. */
  onboarding?: number;
  isDemo?: boolean;
}
