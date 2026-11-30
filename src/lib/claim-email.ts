import type { Claim } from '../types';
import { blobToBase64 } from './files';
import { persistClaim, withDemoSession } from './persistence';

export type Delivery = NonNullable<Claim['emailDelivery']>;

async function responseJson<T>(response: Response): Promise<T> {
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'Could not confirm Gmail delivery. Check Gmail Sent before trying again.');
  return data as T;
}

export function claimEmailRecipient(email: string): Promise<{ recipient: string }> {
  return withDemoSession(email, async () => responseJson(await fetch('/api/claim-email')));
}

export async function emailClaim(claim: Claim, recipient: string): Promise<{ sentOn: string; delivery: Delivery }> {
  // Generate the same package as Download; files remain in IndexedDB, never a bucket.
  const { buildPackagePdf } = await import('./pdf');
  const pdf = await buildPackagePdf(claim, 'sent');
  const pdfBase64 = await blobToBase64(new Blob([new Uint8Array(pdf)], { type: 'application/pdf' }));
  await persistClaim(claim);
  return withDemoSession(claim.owner.email, async () => responseJson(await fetch('/api/claim-email', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ confirmed: true, expectedRecipient: recipient, pdfBase64 }),
  })));
}
