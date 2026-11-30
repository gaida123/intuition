import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import type { Server } from 'node:http';

const mocks = vi.hoisted(() => ({
  query: vi.fn(), connect: vi.fn(), release: vi.fn(), mailbox: vi.fn(), sendWaitlistMessage: vi.fn(),
}));
vi.mock('pg', () => ({ default: { Pool: class { query = mocks.query; connect = mocks.connect; } } }));
vi.mock('./gmail.js', async (importOriginal) => ({
  ...await importOriginal<typeof import('./gmail.js')>(),
  mailbox: mocks.mailbox,
  sendWaitlistMessage: mocks.sendWaitlistMessage,
}));

let server: Server;
let base: string;
let cookie: string;

beforeAll(async () => {
  vi.stubEnv('SESSION_SECRET', 'fictional-unit-test-session-secret');
  const { persistenceRoutes } = await import('./persistence.js');
  const app = express();
  app.use(express.json());
  app.use('/api', persistenceRoutes());
  server = await new Promise<Server>((resolve) => {
    const running = app.listen(0, '127.0.0.1', () => resolve(running));
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Test server did not open a port');
  base = `http://127.0.0.1:${address.port}`;
  const response = await fetch(`${base}/api/demo-session`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'ruben@rubensstore.com' }),
  });
  cookie = response.headers.get('set-cookie')!.split(';')[0];
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  vi.unstubAllEnvs();
});
beforeEach(() => {
  vi.clearAllMocks();
  mocks.query.mockResolvedValue({ rowCount: 0, rows: [] });
  mocks.connect.mockImplementation(async () => ({ query: mocks.query, release: mocks.release }));
  mocks.mailbox.mockResolvedValue({ address: 'connected@gmail.com', connectionId: 'mock-connection' });
  mocks.sendWaitlistMessage.mockResolvedValue('gmail-message-id');
});

describe('fictional demo persistence access and validation', () => {
  it('requires a signed session before exposing Gmail configuration or sending', async () => {
    expect((await fetch(`${base}/api/claim-email`)).status).toBe(401);
    expect((await fetch(`${base}/api/claim-email`, { method: 'POST' })).status).toBe(401);
  });
  it('rejects cross-origin Gmail sends before contacting the connector', async () => {
    const response = await fetch(`${base}/api/claim-email`, {
      method: 'POST', headers: { cookie, Origin: 'https://unrelated.example.invalid' },
    });
    expect(response.status).toBe(403);
  });
  it('requires a signed browser session', async () => {
    const response = await fetch(`${base}/api/claim?email=ruben%40rubensstore.com`);
    expect(response.status).toBe(401);
    expect(mocks.query).not.toHaveBeenCalled();
  });
  it('does not accept a tampered cookie', async () => {
    const response = await fetch(`${base}/api/claim?email=ruben%40rubensstore.com`, { headers: { cookie: cookie + '0' } });
    expect(response.status).toBe(401);
    expect(mocks.query).not.toHaveBeenCalled();
  });
  it('rejects a different owner email', async () => {
    const response = await fetch(`${base}/api/claim?email=other%40example.com`, { headers: { cookie } });
    expect(response.status).toBe(403);
    expect(mocks.query).not.toHaveBeenCalled();
  });
  it('namespaces the parameterized claim lookup by browser session', async () => {
    const response = await fetch(`${base}/api/claim?email=ruben%40rubensstore.com`, { headers: { cookie } });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ claim: null });
    expect(mocks.query.mock.calls[0][0]).toContain('WHERE owner_email = $1');
    expect(mocks.query.mock.calls[0][1][0]).toMatch(/^[a-f0-9-]{36}:ruben@rubensstore.com$/);
  });
  it('rejects incomplete claim writes', async () => {
    const response = await fetch(`${base}/api/claim`, {
      method: 'PUT', headers: { cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: { owner: { email: 'other@example.com' } } }),
    });
    expect(response.status).toBe(400);
    expect(mocks.query).not.toHaveBeenCalled();
  });
  it('validates the waitlist before inserting', async () => {
    const response = await fetch(`${base}/api/waitlist`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Demo', business: 'Demo store', city: 'Demo city', email: 'bad', had_claim: 'no' }),
    });
    expect(response.status).toBe(400);
    expect(mocks.query).not.toHaveBeenCalled();
  });
  it.each([true, false])('saves a waitlist submission with had_claim=%s', async (had_claim) => {
    mocks.query.mockResolvedValueOnce({ rows: [{ id: 'new-waitlist-id' }], rowCount: 1 });
    const response = await fetch(`${base}/api/waitlist`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: ' Demo Owner ', business: ' Demo Cafe ', city: ' Demo City ', email: ' Owner@Example.Invalid ', had_claim }),
    });
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ ok: true });
    expect(mocks.query.mock.calls[0][1]).toEqual(['Demo Owner', 'Demo Cafe', 'Demo City', 'owner@example.invalid', had_claim]);
    expect(mocks.query.mock.calls[0][0]).toContain('ON CONFLICT (email) DO NOTHING RETURNING id');
  });
  it('sends the confirmation only after inserting a new signup, using only the first name', async () => {
    mocks.query
      .mockResolvedValueOnce({ rows: [{ id: 'new-waitlist-id' }], rowCount: 1 })
      .mockResolvedValueOnce({ rows: [] }) // BEGIN
      .mockResolvedValueOnce({ rows: [] }) // advisory lock
      .mockResolvedValueOnce({ rows: [{ id: 'email-send-id' }], rowCount: 1 })
      .mockResolvedValueOnce({ rows: [] }) // COMMIT
      .mockResolvedValueOnce({ rows: [] }); // mark sent
    const response = await fetch(`${base}/api/waitlist`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Gaida Amzar', business: 'Private Business', city: 'Private City', email: 'gaida@example.invalid', had_claim: false }),
    });
    expect(response.status).toBe(201);
    expect(mocks.sendWaitlistMessage).toHaveBeenCalledWith(
      { address: 'connected@gmail.com', connectionId: 'mock-connection' },
      'gaida@example.invalid',
      'Gaida',
    );
    expect(mocks.query.mock.calls.at(-1)?.[0]).toContain('UPDATE waitlist_email_sends SET status');
  });
  it('returns 201 and keeps the signup when Gmail fails', async () => {
    mocks.query
      .mockResolvedValueOnce({ rows: [{ id: 'new-waitlist-id' }], rowCount: 1 })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ id: 'email-send-id' }], rowCount: 1 })
      .mockResolvedValueOnce({ rows: [] });
    mocks.sendWaitlistMessage.mockRejectedValueOnce(new Error('Gmail unavailable'));
    const response = await fetch(`${base}/api/waitlist`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Gaida', business: 'Demo Cafe', city: 'Demo City', email: 'gaida@example.invalid', had_claim: false }),
    });
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ ok: true });
    expect(mocks.query.mock.calls.at(-1)?.[0]).toContain('UPDATE waitlist_email_sends SET status');
    expect(mocks.query.mock.calls.at(-1)?.[1]).toEqual(['new-waitlist-id', 'failed']);
  });
  it('keeps the signup when the daily email cap is full', async () => {
    mocks.query
      .mockResolvedValueOnce({ rows: [{ id: 'new-waitlist-id' }], rowCount: 1 })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] }) // no reservation: cap reached
      .mockResolvedValueOnce({ rows: [] });
    const response = await fetch(`${base}/api/waitlist`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Gaida', business: 'Demo Cafe', city: 'Demo City', email: 'gaida@example.invalid', had_claim: false }),
    });
    expect(response.status).toBe(201);
    expect(mocks.sendWaitlistMessage).not.toHaveBeenCalled();
  });
  it('politely rejects duplicate waitlist emails without replacing the original entry', async () => {
    const response = await fetch(`${base}/api/waitlist`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Demo', business: 'Demo store', city: 'Demo city', email: 'existing@example.invalid', had_claim: false }),
    });
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ error: 'already_joined', message: expect.stringContaining('already on the founding owners list') });
    expect(mocks.query.mock.calls[0][0]).not.toContain('DO UPDATE');
    expect(mocks.connect).not.toHaveBeenCalled();
    expect(mocks.sendWaitlistMessage).not.toHaveBeenCalled();
  });
  it('does not expose a waitlist listing route', async () => {
    const response = await fetch(`${base}/api/waitlist`);
    expect(response.status).toBe(404);
    expect(mocks.query).not.toHaveBeenCalled();
  });
  it('deletes only the current browser claim on reset', async () => {
    const response = await fetch(`${base}/api/claim`, { method: 'DELETE', headers: { cookie } });
    expect(response.status).toBe(200);
    expect(mocks.query.mock.calls[0][0]).toBe('DELETE FROM claims WHERE owner_email = $1');
    expect(mocks.query.mock.calls[0][1][0]).toMatch(/^[a-f0-9-]{36}:ruben@rubensstore.com$/);
  });
});
