// Client for the local AI server (server/index.ts). If the server or API key is missing,
// every call fails softly and the user types the fields by hand.

import { blobToBase64 } from './files';

export type CostCategory = 'repairs' | 'stock_equipment' | 'extra_expense';
export type PaymentType = 'advance' | 'partial' | 'final' | 'held_back';

export interface ReceiptReading {
  vendor: string | null;
  date: string | null;
  total: number | null;
  category: CostCategory | null;
  confidence: { vendor: number; date: number; amount: number };
}

export interface LetterReading {
  payments: { type: PaymentType; amount: number; date: string | null; note: string }[];
}

export interface PolicyReading {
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
    const body = (await res.json()) as { ai?: boolean };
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
  return (await res.json()) as T;
}

export const readReceipt = (file: Blob) => readDocument<ReceiptReading>('receipt', file);
export const readLetter = (file: Blob) => readDocument<LetterReading>('letter', file);
export const readPolicy = (file: Blob) => readDocument<PolicyReading>('policy', file);
