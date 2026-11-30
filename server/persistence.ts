import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import express, { type Request, type Response, type NextFunction } from 'express';
import pg from 'pg';
import { claimEmailRoutes } from './claim-email.js';
import { mailbox, sendWaitlistMessage } from './gmail.js';

export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const secret = process.env.SESSION_SECRET;
if (!secret) throw new Error('SESSION_SECRET is required for the fictional demo session.');

type DemoSession = { id: string; email: string };
type DemoRequest = Request & { demo?: DemoSession };
const sign = (value: string) => createHmac('sha256', secret!).update(value).digest('hex');
const normalEmail = (value: unknown) => typeof value === 'string' ? value.trim().toLowerCase() : '';
const validEmail = (email: string) => email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

function session(req: Request): DemoSession | null {
  const cookie = req.headers.cookie?.split(';').map((v) => v.trim()).find((v) => v.startsWith('intuition-demo='));
  if (!cookie) return null;
  const [payload, signature] = cookie.slice('intuition-demo='.length).split('.');
  if (!payload || !signature || !/^[a-f0-9]{64}$/.test(signature)) return null;
  if (!timingSafeEqual(Buffer.from(sign(payload), 'hex'), Buffer.from(signature, 'hex'))) return null;
  try {
    const result = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return typeof result.id === 'string' && validEmail(result.email) ? result : null;
  } catch { return null; }
}

// Simulated sign-in remains fictional-only. Namespace records by a random
// browser session so another visitor using the same demo email sees no files.
function ownerKey(demo: DemoSession) { return `${demo.id}:${demo.email}`; }

function requireDemo(req: DemoRequest, res: Response, next: NextFunction) {
  const demo = session(req);
  if (!demo) { res.status(401).json({ error: 'demo_session_required' }); return; }
  const origin = req.get('origin');
  if (req.method !== 'GET' && origin && new URL(origin).host !== req.get('host') && new URL(origin).host !== req.get('x-forwarded-host')) {
    res.status(403).json({ error: 'origin_not_allowed' }); return;
  }
  req.demo = demo;
  res.set('Cache-Control', 'no-store');
  next();
}

function claimValid(data: unknown, email: string): boolean {
  if (!data || typeof data !== 'object') return false;
  const c = data as Record<string, any>;
  return c.version === 2 && normalEmail(c.owner?.email) === email
    && c.business && c.policy && c.incident && c.adjuster
    && Array.isArray(c.receipts) && Array.isArray(c.payments)
    && Array.isArray(c.requests) && Array.isArray(c.costQuestions)
    && Array.isArray(c.costAnswers) && Array.isArray(c.followUps)
    && (c.setupStep === null || (Number.isInteger(c.setupStep) && c.setupStep >= 0 && c.setupStep <= 6));
}

async function reserveWaitlistEmail(waitlistId: string, email: string): Promise<boolean> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock($1)', [1886221353]);
    const result = await client.query(
      `INSERT INTO waitlist_email_sends (waitlist_id, recipient, status)
       SELECT $1, $2, 'sending'
       WHERE (SELECT count(*) FROM waitlist_email_sends WHERE created_at >= date_trunc('day', now())) < 50
       ON CONFLICT (recipient) DO NOTHING RETURNING id`,
      [waitlistId, email],
    );
    await client.query('COMMIT');
    return result.rows.length > 0;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export function persistenceRoutes() {
  const router = express.Router();
  router.use('/claim-email', requireDemo, claimEmailRoutes(pool, (req) => ownerKey((req as DemoRequest).demo!)));
  router.post('/demo-session', (req, res) => {
    const email = normalEmail(req.body?.email);
    if (!validEmail(email)) { res.status(400).json({ error: 'invalid_email' }); return; }
    const previous = session(req);
    const demo = { id: previous?.id ?? randomUUID(), email };
    const payload = Buffer.from(JSON.stringify(demo)).toString('base64url');
    const secure = req.secure || req.get('x-forwarded-proto') === 'https';
    res.setHeader('Set-Cookie', `intuition-demo=${payload}.${sign(payload)}; Path=/api; HttpOnly; SameSite=Lax; Max-Age=2592000${secure ? '; Secure' : ''}`);
    res.json({ ok: true, demo: true });
  });

  router.get('/claim', requireDemo, async (req: DemoRequest, res) => {
    if (normalEmail(req.query.email) !== req.demo!.email) { res.status(403).json({ error: 'wrong_demo_owner' }); return; }
    const result = await pool.query('SELECT id, data, updated_at FROM claims WHERE owner_email = $1', [ownerKey(req.demo!)]);
    res.json({ claim: result.rows[0]?.data ?? null, id: result.rows[0]?.id ?? null });
  });

  router.put('/claim', requireDemo, async (req: DemoRequest, res) => {
    const data = req.body?.data;
    if (!claimValid(data, req.demo!.email)) { res.status(400).json({ error: 'invalid_claim' }); return; }
    const result = await pool.query(
      `INSERT INTO claims (owner_email, data) VALUES ($1, $2) ON CONFLICT (owner_email) DO UPDATE SET data =
        CASE WHEN claims.data->'emailDelivery'->>'messageId' IS NOT NULL
        THEN EXCLUDED.data || jsonb_build_object('sentOn', claims.data->'sentOn', 'stage', claims.data->'stage', 'emailDelivery', claims.data->'emailDelivery')
        ELSE EXCLUDED.data END, updated_at = now() RETURNING id, updated_at`,
      [ownerKey(req.demo!), JSON.stringify(data)],
    );
    res.json(result.rows[0]);
  });

  router.delete('/claim', requireDemo, async (req: DemoRequest, res) => {
    await pool.query('DELETE FROM claims WHERE owner_email = $1', [ownerKey(req.demo!)]);
    res.json({ ok: true });
  });

  router.post('/waitlist', async (req, res) => {
    const { name, business, city, had_claim } = req.body ?? {};
    const email = normalEmail(req.body?.email);
    if (![name, business, city].every((v) => typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 160)
        || !validEmail(email) || typeof had_claim !== 'boolean') {
      res.status(400).json({ error: 'invalid_waitlist', message: 'Enter your name, business, city, a valid email and whether you had a claim.' }); return;
    }
    const result = await pool.query(
      'INSERT INTO waitlist (name, business, city, email, had_claim) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (email) DO NOTHING RETURNING id',
      [name.trim(), business.trim(), city.trim(), email, had_claim],
    );
    if (!result.rows.length) {
      res.status(409).json({ error: 'already_joined', message: "You're already on the founding owners list. We'll let you know when you can try Intuition on a real claim." }); return;
    }
    const waitlistId = result.rows[0].id as string;
    const rawFirstName: string = name.trim().split(/\s+/)[0];
    const firstName = Array.from(rawFirstName)
      .filter((char: string) => { const code = char.codePointAt(0)!; return code >= 32 && code !== 127; })
      .slice(0, 40).join('');
    try {
      const reserved = await reserveWaitlistEmail(waitlistId, email);
      if (reserved) {
        let status = 'failed';
        try {
          const box = await mailbox();
          await sendWaitlistMessage(box, email, firstName);
          status = 'sent';
        } catch (error) {
          console.error('Waitlist confirmation email failed:', error);
        }
        await pool.query('UPDATE waitlist_email_sends SET status = $2 WHERE waitlist_id = $1', [waitlistId, status])
          .catch((error) => console.error('Waitlist email status update failed:', error));
      }
    } catch (error) {
      console.error('Waitlist email reservation failed:', error);
    }
    res.status(201).json({ ok: true });
  });

  return router;
}
