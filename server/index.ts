// Fictional demo reader and persistence. Original prompts/cleaners are retained
// for a future real reader; this demo makes no external AI requests.

import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { demoReading } from './demo-reading.js';
import { persistenceRoutes } from './persistence.js';

const app = express();
app.use(express.json({ limit: '30mb' }));

const PORT = Number(process.env.PORT ?? 8787);
const DIST_DIR = path.resolve(process.cwd(), 'dist');

const CATEGORIES = ['repairs', 'stock_equipment', 'extra_expense'] as const;
const PAYMENT_TYPES = ['advance', 'partial', 'final', 'held_back'] as const;

const RECEIPT_PROMPT = `You read receipts and invoices for a small business's insurance claim.
Return ONLY a JSON object, no other text:
{"vendor": string|null, "date": "YYYY-MM-DD"|null, "total": number|null,
 "category": "repairs"|"stock_equipment"|"extra_expense"|null,
 "confidence": {"vendor": 0-1, "date": 0-1, "amount": 0-1}}
- total = the final amount paid including tax, as a number in dollars (e.g. 1234.56).
- category: repairs = fixing the building or fixtures; stock_equipment = replacing damaged stock or equipment;
  extra_expense = extra costs to keep operating (rentals, temporary space, overtime, cleanup).
- Use null when a value is not visible. Never guess a total.`;

const LETTER_PROMPT = `You read letters and emails from an insurance company about a property claim.
List every payment, advance, or amount held back that the letter states. Return ONLY JSON, no other text:
{"payments": [{"type": "advance"|"partial"|"final"|"held_back", "amount": number, "date": "YYYY-MM-DD"|null, "note": string}]}
- amount in dollars as a number. note = a short plain description (max 15 words).
- If the letter states no amounts, return {"payments": []}. Do not interpret coverage.`;

const POLICY_PROMPT = `You read a small business's commercial insurance policy or declarations page.
Return ONLY a JSON object, no other text:
{"insurer": string|null, "policyNumber": string|null, "deductible": number|null,
 "propertyLimit": number|null, "businessInterruptionLimit": number|null, "proofOfLossDays": number|null}
- Amounts in dollars as numbers (e.g. 250000). deductible = the property deductible per loss.
- propertyLimit = the limit for property damage (building and contents) at the insured location, as stated.
- businessInterruptionLimit = the business interruption / business income / loss of income limit.
- proofOfLossDays = how many days after the loss the insured has to submit a proof of loss, only if stated.
- Use null when a value is not stated. Copy what the document says; do not interpret coverage.`;

type Kind = 'receipt' | 'letter' | 'policy';
const PROMPTS: Record<Kind, string> = { receipt: RECEIPT_PROMPT, letter: LETTER_PROMPT, policy: POLICY_PROMPT };

const isoOrNull = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
const numOrNull = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const clamp01 = (v: unknown) => (typeof v === 'number' ? Math.max(0, Math.min(1, v)) : 0);

function cleanReceipt(raw: any) {
  return {
    vendor: typeof raw?.vendor === 'string' ? raw.vendor.slice(0, 120) : null,
    date: isoOrNull(raw?.date),
    total: numOrNull(raw?.total),
    category: CATEGORIES.includes(raw?.category) ? raw.category : null,
    confidence: {
      vendor: clamp01(raw?.confidence?.vendor),
      date: clamp01(raw?.confidence?.date),
      amount: clamp01(raw?.confidence?.amount),
    },
  };
}

const strOrNull = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 120) : null);
const positiveOrNull = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null);

export function cleanPolicy(raw: any) {
  const days = positiveOrNull(raw?.proofOfLossDays);
  return {
    insurer: strOrNull(raw?.insurer),
    policyNumber: strOrNull(raw?.policyNumber),
    deductible: positiveOrNull(raw?.deductible),
    propertyLimit: positiveOrNull(raw?.propertyLimit),
    businessInterruptionLimit: positiveOrNull(raw?.businessInterruptionLimit),
    proofOfLossDays: days !== null && days <= 365 ? Math.round(days) : null,
  };
}

function cleanLetter(raw: any) {
  const list = Array.isArray(raw?.payments) ? raw.payments : [];
  return {
    payments: list
      .filter((p: any) => PAYMENT_TYPES.includes(p?.type) && numOrNull(p?.amount) !== null)
      .map((p: any) => ({
        type: p.type,
        amount: p.amount,
        date: isoOrNull(p.date),
        note: typeof p.note === 'string' ? p.note.slice(0, 160) : '',
      })),
  };
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, ai: 'demo' });
});

app.post('/api/read-document', async (req, res) => {
  const { kind, mediaType, dataBase64 } = req.body as { kind: Kind; mediaType: string; dataBase64: string };
  if (!Object.hasOwn(PROMPTS, kind) || typeof dataBase64 !== 'string' || !dataBase64) {
    res.status(400).json({ error: 'bad_request' });
    return;
  }

  const isPdf = mediaType === 'application/pdf';
  const isImage = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(mediaType);
  if (!isPdf && !isImage) {
    res.status(415).json({ error: 'unsupported_type', message: 'Upload a JPG, PNG, WebP or PDF.' });
    return;
  }

  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(dataBase64)) {
    res.status(400).json({ error: 'bad_request' }); return;
  }
  const preset = demoReading(kind, Buffer.from(dataBase64, 'base64'));
  if (!preset) {
    res.status(422).json({ error: 'manual_entry', message: 'Demo reading recognises the sample files only. Type the details by hand.' }); return;
  }
  await new Promise((resolve) => setTimeout(resolve, 1500));
  res.set('X-Document-Reading', 'demo');
  res.json(kind === 'receipt' ? cleanReceipt(preset) : cleanLetter(preset));
});

app.use('/api', persistenceRoutes());

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('API request failed:', err.message);
  const status = err.status === 413 ? 413 : err.status === 400 ? 400 : 503;
  res.status(status).json({ error: status === 413 ? 'file_too_large' : status === 400 ? 'bad_request' : 'storage_unavailable', message: 'Could not save or load this demo data. Please try again.' });
});

app.use(express.static(DIST_DIR));

app.get('/{*path}', (req, res) => {
  if (req.path === '/api' || req.path.startsWith('/api/')) {
    res.sendStatus(404);
    return;
  }
  res.sendFile(path.join(DIST_DIR, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Intuition API on http://localhost:${PORT} (fictional demo reading; no AI keys)`);
});
