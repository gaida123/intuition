import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import type { Server } from 'node:http';
import type pg from 'pg';
import { demoClaim } from '../src/lib/demo.js';
import { claimEmailRoutes } from './claim-email.js';
import { mailbox, sendMessage, findSent, MailError } from './gmail.js';

vi.mock('./gmail.js', async (original) => ({
  ...await original<typeof import('./gmail.js')>(),
  mailbox: vi.fn(), sendMessage: vi.fn(), findSent: vi.fn(),
}));

const q = vi.fn();
const release = vi.fn();
const pool = { query: q, connect: vi.fn(async () => ({ query: q, release })) } as unknown as pg.Pool;
let server: Server;
let base: string;
let saved: { id: string; data: ReturnType<typeof demoClaim> } | null;
let ledger: Record<string, any> | undefined;
let budget = { daily: 0, recent: 0 };
const address = 'connected-owner@example.invalid';
const payload = () => ({
  confirmed: true, expectedRecipient: address,
  pdfBase64: Buffer.from('%PDF-1.7\nfictional test package\n%%EOF').toString('base64'),
});
const post = (body: unknown = payload()) => fetch(base, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});

beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/claim-email', claimEmailRoutes(pool, () => 'private-browser:demo@example.invalid'));
  server = await new Promise<Server>((resolve) => {
    const running = app.listen(0, '127.0.0.1', () => resolve(running));
  });
  const a = server.address();
  if (!a || typeof a === 'string') throw new Error('No test port');
  base = `http://127.0.0.1:${a.port}/api/claim-email`;
});
afterAll(async () => { await new Promise<void>((resolve) => server.close(() => resolve())); });
beforeEach(() => {
  vi.clearAllMocks();
  const data = demoClaim();
  data.setupStep = null;
  data.receipts.forEach((r) => { r.confirmed = true; });
  data.requests.forEach((r) => { r.status = 'answered'; });
  saved = { id: 'claim-id', data };
  ledger = undefined;
  budget = { daily: 0, recent: 0 };
  vi.mocked(mailbox).mockResolvedValue({ address, connectionId: 'test-connection' });
  vi.mocked(sendMessage).mockResolvedValue('gmail-message-1');
  vi.mocked(findSent).mockResolvedValue(null);
  q.mockImplementation(async (sql: string, values?: any[]) => {
    if (sql.includes('SELECT id, data FROM claims')) return { rows: saved ? [saved] : [] };
    if (sql.includes('SELECT * FROM claim_email_sends')) return { rows: ledger ? [ledger] : [] };
    if (sql.includes('count(*)')) return { rows: [budget] };
    if (sql.startsWith('INSERT INTO claim_email_sends')) {
      ledger = { id: values![0], claim_id: values![1], recipient: values![2], message_key: values![3], status: 'sending', sent_on: values![4], message_id: null };
      return { rows: [ledger] };
    }
    if (sql.includes("SET status = 'sent'")) ledger = { ...ledger, status: 'sent', message_id: values![1] };
    if (sql.includes('SET status = $2')) ledger = { ...ledger, status: values![1] };
    return { rows: [], rowCount: 1 };
  });
});

describe('Gmail demo sending', () => {
  it('shows only the connected Gmail recipient', async () => {
    const res = await fetch(base);
    expect(await res.json()).toMatchObject({ demo: true, recipient: address, attachment: 'intuition-demo-claim-package.pdf' });
    expect(sendMessage).not.toHaveBeenCalled();
  });
  it.each([{ ...payload(), confirmed: false }, { ...payload(), to: 'arbitrary@example.invalid' }, { ...payload(), bcc: 'arbitrary@example.invalid' }, { ...payload(), pdfBase64: 'bm90IGEgcGRm' }])('rejects unconfirmed or unsafe requests', async (body) => {
    expect((await post(body)).status).toBe(400);
    expect(sendMessage).not.toHaveBeenCalled();
  });
  it('requires the reviewed recipient to match the connector', async () => {
    expect((await post({ ...payload(), expectedRecipient: 'changed@example.invalid' })).status).toBe(409);
    expect(sendMessage).not.toHaveBeenCalled();
  });
  it('requires a saved claim owned by this browser', async () => {
    saved = null;
    expect((await post()).status).toBe(409);
    expect(q).toHaveBeenCalledWith('SELECT id, data FROM claims WHERE owner_email = $1 FOR UPDATE', ['private-browser:demo@example.invalid']);
    expect(sendMessage).not.toHaveBeenCalled();
  });
  it('does not bypass package blockers', async () => {
    saved!.data.receipts[0].confirmed = false;
    expect((await post()).status).toBe(409);
    expect(sendMessage).not.toHaveBeenCalled();
  });
  it.each([{ daily: 3, recent: 0 }, { daily: 1, recent: 1 }])('enforces the shared send budget', async (next) => {
    budget = next;
    expect((await post()).status).toBe(429);
    expect(sendMessage).not.toHaveBeenCalled();
    expect(q).toHaveBeenCalledWith('SELECT pg_advisory_xact_lock(732015884)');
  });
  it('sends a PDF only to the connected account and records acceptance afterward', async () => {
    const res = await post();
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, delivery: { recipient: address, messageId: 'gmail-message-1' } });
    expect(sendMessage).toHaveBeenCalledOnce();
    expect(vi.mocked(sendMessage).mock.calls[0][0].address).toBe(address);
    expect(vi.mocked(sendMessage).mock.calls[0][2].subarray(0, 5).toString()).toBe('%PDF-');
    expect(ledger?.status).toBe('sent');
    const repeat = await post();
    expect(repeat.status).toBe(200);
    expect(sendMessage).toHaveBeenCalledOnce();
  });
  it('leaves a rejected send retryable and does not mark the claim sent', async () => {
    vi.mocked(sendMessage).mockRejectedValueOnce(new MailError(502, 'Gmail rejected this send.'));
    expect((await post()).status).toBe(502);
    expect(ledger?.status).toBe('failed');
    expect(q.mock.calls.some(([sql]) => sql.startsWith('UPDATE claims SET data'))).toBe(false);
  });
  it('never blindly resends an ambiguous network failure', async () => {
    vi.mocked(sendMessage).mockRejectedValueOnce(new Error('network failure'));
    expect((await post()).status).toBe(503);
    expect(ledger?.status).toBe('unknown');
    expect((await post()).status).toBe(409);
    expect(findSent).toHaveBeenCalledOnce();
    expect(sendMessage).toHaveBeenCalledOnce();
    vi.mocked(findSent).mockResolvedValueOnce('recovered-gmail-id');
    const recovered = await post();
    expect(recovered.status).toBe(200);
    expect(await recovered.json()).toMatchObject({ delivery: { messageId: 'recovered-gmail-id' } });
    expect(sendMessage).toHaveBeenCalledOnce();
  });
});
