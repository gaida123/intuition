// Uploads: receipts and the policy. Files are stored in the browser; AI reading fills in what it can.
// AI only suggests. Receipts stay "To review" until the owner confirms the match.

import type { Claim, Policy, Receipt } from '../types';
import { aiAvailable, readPolicy, readReceipt, type CostCategory } from './ai';
import { addDays, isIsoDate } from './dates';
import { compressImage, newId, saveFile } from './files';

const MATCH: Record<CostCategory, { category: string; match: string; why: string }> = {
  repairs: { category: 'Repairs', match: 'Property damage', why: 'Repairs to the building or fixtures usually fall under property damage.' },
  stock_equipment: { category: 'Stock and equipment', match: 'Damaged stock and equipment', why: 'Replacing stock or equipment lost in the damage.' },
  extra_expense: { category: 'Extra costs', match: 'Extra expense', why: 'Costs you took on to keep trading or to reopen sooner.' },
};

export const fileStem = (name: string) => name.replace(/\.[^.]+$/, '');

/** Store each receipt file and add a row for it; then read what we can. */
export async function addReceipts(files: File[], today: string, update: (fn: (c: Claim) => Claim) => void): Promise<void> {
  const rows: { receipt: Receipt; blob: Blob }[] = [];
  for (const f of files) {
    const id = newId();
    const blob = await compressImage(f).catch(() => f);
    await saveFile(id, { name: f.name, type: blob.type || f.type, blob }).catch(() => undefined);
    rows.push({
      blob,
      receipt: {
        id,
        date: today,
        description: fileStem(f.name),
        amountCents: null,
        file: f.name,
        fileId: id,
        category: 'Not read yet',
        policyMatch: 'Not matched yet',
        why: 'Add the total, then check which part of your policy it falls under.',
        confirmed: false,
      },
    });
  }
  update((c) => ({ ...c, receipts: [...c.receipts, ...rows.map((r) => r.receipt)] }));

  if (!(await aiAvailable())) return;
  for (const { receipt, blob } of rows) {
    try {
      const read = await readReceipt(blob);
      const m = read.category ? MATCH[read.category] : null;
      update((c) => ({
        ...c,
        receipts: c.receipts.map((r) =>
          r.id !== receipt.id
            ? r
            : {
                ...r,
                description: read.vendor ?? r.description,
                date: read.date && isIsoDate(read.date) ? read.date : r.date,
                amountCents: read.total !== null ? Math.round(read.total * 100) : r.amountCents,
                category: m?.category ?? r.category,
                policyMatch: m?.match ?? r.policyMatch,
                why: m?.why ?? r.why,
              },
        ),
      }));
    } catch {
      // Reading failed; the owner types the total instead.
    }
  }
}

/** Read the policy document and fill in the fields we find. Returns how many we found. */
export async function readPolicyFile(file: File, claim: Claim, update: (fn: (c: Claim) => Claim) => void): Promise<number | null> {
  if (!(await aiAvailable())) return null;
  try {
    const blob = await compressImage(file).catch(() => file);
    const r = await readPolicy(blob);
    const patch: Partial<Policy> = {};
    const sources: Policy['sources'] = {};
    const found = 'Read from your policy';
    if (r.insurer) {
      patch.insurer = r.insurer;
      sources.insurer = found;
    }
    if (r.policyNumber) {
      patch.number = r.policyNumber;
      sources.number = found;
    }
    if (r.deductible) {
      patch.deductibleCents = Math.round(r.deductible * 100);
      sources.deductibleCents = found;
    }
    if (r.businessInterruptionLimit) {
      patch.interruptionLimitCents = Math.round(r.businessInterruptionLimit * 100);
      sources.interruptionLimitCents = found;
    }
    if (r.propertyLimit) {
      patch.propertyLimitCents = Math.round(r.propertyLimit * 100);
      sources.propertyLimitCents = found;
    }
    const base = claim.incident.reopened || claim.incident.dateOfLoss;
    if (r.proofOfLossDays && base) {
      patch.proofOfLossDue = addDays(base, r.proofOfLossDays);
      sources.proofOfLossDue = `${r.proofOfLossDays} days after ${claim.incident.reopened ? 'reopening' : 'the loss'}, please check`;
    }
    update((c) => ({ ...c, policy: { ...c.policy, ...patch, sources: { ...c.policy.sources, ...sources } } }));
    return Object.keys(sources).length;
  } catch {
    return null;
  }
}
