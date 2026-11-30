import { randomUUID } from 'node:crypto';
import express, { type Request } from 'express';
import type pg from 'pg';
import type { Claim } from '../src/types.js';
import { computeTotals } from '../src/lib/totals.js';
import { findSent, MailError, mailbox, sendMessage } from './gmail.js';

type SendRecord = {
  id: string; recipient: string; message_key: string; message_id: string | null;
  status: 'sending' | 'sent' | 'unknown' | 'failed'; sent_on: string;
};

function pdfFrom(value: unknown): Buffer {
  if (typeof value !== 'string' || value.length > 14_000_000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) {
    throw new MailError(400, 'Attach a generated claim-package PDF smaller than 10 MB.');
  }
  const pdf = Buffer.from(value, 'base64');
  if (pdf.length > 10 * 1024 * 1024 || !pdf.subarray(0, 5).equals(Buffer.from('%PDF-'))) {
    throw new MailError(400, 'The claim package must be a PDF smaller than 10 MB.');
  }
  return pdf;
}

export function claimEmailRoutes(pool: pg.Pool, owner: (req: Request) => string) {
  const router = express.Router();
  router.get('/', async (_req, res) => {
    try {
      const box = await mailbox();
      res.json({ demo: true, recipient: box.address, attachment: 'intuition-demo-claim-package.pdf' });
    } catch (error) {
      res.status(503).json({ error: 'gmail_unavailable', message: error instanceof MailError ? error.message : 'Gmail is unavailable. Please reconnect it.' });
    }
  });
  router.post('/', async (req, res) => {
    let reserved: SendRecord | undefined;
    let attempted = false;
    try {
      if (req.body?.confirmed !== true) throw new MailError(400, 'Tick the confirmation before sending.');
      // Recipients and headers are never accepted from a browser.
      if (['to', 'recipient', 'cc', 'bcc', 'from'].some((key) => key in req.body)) {
        throw new MailError(400, 'Demo mail can only go to the connected Gmail inbox.');
      }
      const pdf = pdfFrom(req.body.pdfBase64);
      const box = await mailbox();
      if (req.body.expectedRecipient !== box.address) throw new MailError(409, 'The connected Gmail inbox changed. Review the recipient before sending.');
      const client = await pool.connect();
      let claimId: string;
      let existing: SendRecord | undefined;
      try {
        await client.query('BEGIN');
        // One global lock makes the send budget safe across Autoscale instances.
        await client.query('SELECT pg_advisory_xact_lock(732015884)');
        const saved = await client.query('SELECT id, data FROM claims WHERE owner_email = $1 FOR UPDATE', [owner(req)]);
        if (!saved.rows[0]) throw new MailError(409, 'Save your demo claim before sending it.');
        claimId = saved.rows[0].id;
        const claim = saved.rows[0].data as Claim;
        existing = (await client.query('SELECT * FROM claim_email_sends WHERE claim_id = $1', [claimId])).rows[0];
        if (existing && existing.recipient !== box.address) throw new MailError(409, 'The connected Gmail account changed. This claim cannot be resent.');
        if (!existing || existing.status === 'failed') {
          if (claim.setupStep !== null || computeTotals(claim).blockers.length) {
            throw new MailError(409, 'Finish setup and resolve the claim-package blockers before sending.');
          }
          const budget = await client.query(
            "SELECT count(*)::int AS daily, count(*) FILTER (WHERE created_at > now() - interval '1 minute')::int AS recent FROM claim_email_sends WHERE created_at > now() - interval '24 hours'",
          );
          if (budget.rows[0].daily >= 3 || budget.rows[0].recent >= 1) {
            throw new MailError(429, 'Demo send limit reached: one email per minute and three per 24 hours across the app.');
          }
          const id = existing?.id ?? randomUUID();
          const messageKey = `intuition-demo-${id}@claim.intuition.invalid`;
          const sentOn = computeTotals(claim).today;
          reserved = (await client.query(
            "INSERT INTO claim_email_sends (id, claim_id, recipient, message_key, status, sent_on) VALUES ($1,$2,$3,$4,'sending',$5) ON CONFLICT (claim_id) DO UPDATE SET status = 'sending', created_at = now() RETURNING *",
            [id, claimId, box.address, messageKey, sentOn],
          )).rows[0];
        }
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally { client.release(); }

      const record = reserved ?? existing!;
      let messageId = record.message_id;
      if (record.status !== 'sent') {
        if (!reserved) {
          messageId = await findSent(box, record.message_key);
          if (!messageId) throw new MailError(409, 'This send is still pending or uncertain. Check Gmail Sent; no duplicate was sent.');
        } else {
          attempted = true;
          messageId = await sendMessage(box, record.message_key, pdf);
        }
      }
      const delivery = { recipient: record.recipient, messageId, sentAt: new Date().toISOString() };
      // Repeat requests repair local persistence without sending another email.
      await pool.query("UPDATE claim_email_sends SET status = 'sent', message_id = $2 WHERE id = $1", [record.id, messageId]);
      await pool.query("UPDATE claims SET data = data || $2::jsonb, updated_at = now() WHERE id = $1",
        [claimId!, JSON.stringify({ sentOn: record.sent_on, stage: 'sent', emailDelivery: delivery })]);
      res.json({ ok: true, sentOn: record.sent_on, delivery });
    } catch (error) {
      if (reserved && attempted) {
        // A rejected request is retryable; a timeout/network/lost response is not.
        const state = error instanceof MailError && error.status === 502 ? 'failed' : 'unknown';
        await pool.query('UPDATE claim_email_sends SET status = $2 WHERE id = $1', [reserved.id, state]).catch(() => undefined);
      }
      const status = error instanceof MailError ? error.status : 503;
      res.status(status).json({ error: 'claim_email_not_confirmed', message: error instanceof MailError ? error.message : 'Could not confirm Gmail delivery. Your claim has not been marked sent. Check Gmail Sent before retrying.' });
    }
  });
  return router;
}
