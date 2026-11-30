// Client for the sample-only demo reader. Unknown files fall back to manual entry.

import { blobToBase64 } from './files';

export type CostCategory = 'repairs' | 'stock_equipment' | 'extra_expense';
export type PaymentType = 'advance' | 'partial' | 'final' | 'held_back';

export interface ReceiptReading {
  demo?: boolean;
  vendor: string | null;
  date: string | null;
  total: number | null;
  category: CostCategory | null;
  confidence: { vendor: number; date: number; amount: number };
}

export interface LetterReading {
  demo?: boolean;
  payments: { type: PaymentType; amount: number; date: string | null; note: string }[];
}

export interface PolicyReading {
  demo?: boolean;
  insurer: string | null;
  policyNumber: string | null;
  deductible: number | null;
  propertyLimit: number | null;
  businessInterruptionLimit: number | null;
  proofOfLossDays: number | null;
}

export async function aiAvailable(): Promise<boolean> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return false;
    const body = (await res.json()) as { ai?: boolean | 'demo' };
    return Boolean(body.ai);
  } catch {
    return false;
  }
}

async function readDocument<T>(kind: 'receipt' | 'letter' | 'policy', file: Blob): Promise<T> {
  const res = await fetch('/api/read-document', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind, mediaType: file.type, dataBase64: await blobToBase64(file) }),
  });
  if (!res.ok) throw new Error(`AI server returned ${res.status}`);
  const result = await res.json();
  return { ...result, demo: res.headers.get('X-Document-Reading') === 'demo' } as T;
}

export const readReceipt = (file: Blob) => readDocument<ReceiptReading>('receipt', file);
export const readLetter = (file: Blob) => readDocument<LetterReading>('letter', file);
export const readPolicy = (file: Blob) => readDocument<PolicyReading>('policy', file);
