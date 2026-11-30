import { ReplitConnectors } from '@replit/connectors-sdk';
import { randomUUID } from 'node:crypto';

const connectors = new ReplitConnectors();
type Mailbox = { address: string; connectionId: string };
let cached: { mailbox: Mailbox; until: number } | undefined;

export class MailError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

export async function mailbox(): Promise<Mailbox> {
  if (cached && cached.until > Date.now()) return cached.mailbox;
  const connections = await connectors.listConnections({ connector_names: 'google-mail' });
  if (connections.length !== 1) throw new MailError(503, 'Connect exactly one Gmail account for demo sending.');
  const connectionId = connections[0].id;
  const response = await connectors.proxy('google-mail', '/gmail/v1/users/me/profile', {
    connectionId, signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new MailError(503, 'Gmail is unavailable. Reconnect Gmail and try again.');
  const profile = await response.json() as { emailAddress?: string };
  if (!profile.emailAddress || !/^[^\s@<>\r\n]+@[^\s@<>\r\n]+\.[^\s@<>\r\n]+$/.test(profile.emailAddress)) {
    throw new MailError(503, 'Gmail did not return a valid connected email address.');
  }
  const result = { address: profile.emailAddress, connectionId };
  cached = { mailbox: result, until: Date.now() + 60_000 };
  return result;
}

export function messageRaw(recipient: string, messageKey: string, pdf: Buffer): string {
  const boundary = `intuition-${randomUUID()}`;
  const lines = [
    `From: ${recipient}`, `To: ${recipient}`,
    'Subject: Intuition demo claim package',
    `Date: ${new Date().toUTCString()}`, `Message-ID: <${messageKey}>`,
    'MIME-Version: 1.0', `Content-Type: multipart/mixed; boundary="${boundary}"`, '',
    `--${boundary}`, 'Content-Type: text/plain; charset=UTF-8', '',
    'This is a fictional Intuition demo claim, sent only to the connected Gmail inbox.',
    'The generated claim-package PDF is attached. Nothing was sent to an insurer.',
    'Demo version: please don\'t upload real documents yet.', '',
    `--${boundary}`, 'Content-Type: application/pdf; name="intuition-demo-claim-package.pdf"',
    'Content-Disposition: attachment; filename="intuition-demo-claim-package.pdf"',
    'Content-Transfer-Encoding: base64', '', ...pdf.toString('base64').match(/.{1,76}/g)!, '',
    `--${boundary}--`, '',
  ];
  return Buffer.from(lines.join('\r\n')).toString('base64url');
}

export async function sendMessage(box: Mailbox, messageKey: string, pdf: Buffer): Promise<string> {
  const response = await connectors.proxy('google-mail', '/gmail/v1/users/me/messages/send', {
    connectionId: box.connectionId, method: 'POST', signal: AbortSignal.timeout(30_000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw: messageRaw(box.address, messageKey, pdf) }),
  });
  // 5xx/timeouts may have sent already: callers must never blindly resend.
  if (!response.ok) throw new MailError(response.status < 500 ? 502 : 504,
    response.status < 500 ? 'Gmail rejected this send. Check the connection before trying again.' : 'Gmail delivery is uncertain. Check your Sent folder before trying again.');
  const body = await response.json() as { id?: string };
  if (!body.id) throw new MailError(504, 'Gmail delivery is uncertain. Check your Sent folder.');
  return body.id;
}

export async function findSent(box: Mailbox, messageKey: string): Promise<string | null> {
  const q = encodeURIComponent(`in:sent rfc822msgid:${messageKey}`);
  const response = await connectors.proxy('google-mail', `/gmail/v1/users/me/messages?q=${q}&maxResults=1`, {
    connectionId: box.connectionId, signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new MailError(503, 'Could not check Gmail delivery. No new email was sent.');
  const body = await response.json() as { messages?: { id: string }[] };
  return body.messages?.[0]?.id ?? null;
}
