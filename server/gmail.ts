import { ReplitConnectors } from '@replit/connectors-sdk';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';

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

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]!);

const encodePart = (value: string) => Buffer.from(value, 'utf8').toString('base64').match(/.{1,76}/g)!.join('\r\n');
const encodeBuffer = (value: Buffer) => value.toString('base64').match(/.{1,76}/g)!.join('\r\n');

const intuitionMark = readFileSync(new URL('./intuition-mark.png', import.meta.url));
const intuitionRings = readFileSync(new URL('./intuition-rings.png', import.meta.url));

export function waitlistMessageRaw(from: string, to: string, firstName: string, messageKey = `${randomUUID()}@waitlist.intuition.invalid`): string {
  const name = Array.from(firstName).slice(0, 40).join('');
  const text = [
    `Hi ${name},`,
    '',
    'Thanks for joining the Intuition founding owners list.',
    '',
    'Intuition helps small businesses get paid faster after their premises are damaged: it organises receipts, works out lost income and builds the claim package.',
    '',
    "We're in early testing with small food businesses in Canada. We'll email you when you can try it on a real claim.",
    '',
    "Dealing with a claim right now? Just reply to this email. We'd love to hear what it's been like.",
    '',
    'Gaida, Intuition',
  ].join('\n');
  const html = `<!doctype html><html><body style="margin:0;padding:0;background:#f2f2ee;color:#20201e;font-family:'TWK Lausanne',Helvetica,Arial,sans-serif;font-size:16px;font-weight:300;line-height:1.6;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;background:#f2f2ee;">
  <tr><td align="center" style="padding:32px 16px;">
    <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:560px;background:#ffffff;">
      <tr><td style="padding:20px 32px 12px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <td valign="middle" style="font-family:'TWK Lausanne',Helvetica,Arial,sans-serif;font-size:17px;font-weight:400;line-height:24px;color:#214352;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
                <td valign="middle" style="padding-right:9px;"><img src="cid:intuition-mark@intuition.invalid" width="18" height="20" alt="" style="display:block;width:18px;height:20px;border:0;"></td>
                <td valign="middle" style="font-family:'TWK Lausanne',Helvetica,Arial,sans-serif;font-size:17px;font-weight:400;line-height:24px;color:#214352;">Intuition</td>
              </tr></table>
            </td>
            <td width="112" align="right" valign="middle" style="width:112px;"><img src="cid:intuition-rings@intuition.invalid" width="96" height="96" alt="" style="display:block;width:96px;height:96px;border:0;"></td>
          </tr>
        </table>
      </td></tr>
      <tr><td style="padding:0 32px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td height="1" style="height:1px;background:#214352;font-size:1px;line-height:1px;">&nbsp;</td></tr></table></td></tr>
      <tr><td style="padding:28px 36px 36px;font-family:'TWK Lausanne',Helvetica,Arial,sans-serif;font-size:16px;font-weight:300;line-height:1.6;color:#20201e;">
        <p style="margin:0 0 20px;font-family:'TWK Lausanne',Helvetica,Arial,sans-serif;font-size:22px;font-weight:300;line-height:30px;color:#20201e;">Hi ${escapeHtml(name)},</p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;background:#d8e8ec;border-left:2px solid #214352;">
          <tr><td style="padding:14px 16px;font-family:'TWK Lausanne',Helvetica,Arial,sans-serif;font-size:16px;font-weight:400;line-height:24px;color:#20201e;">Thanks for joining the Intuition founding owners list.</td></tr>
        </table>
        <p style="margin:22px 0 18px;font-weight:300;">Intuition helps small businesses get paid faster after their premises are damaged: it organises receipts, works out lost income and builds the claim package.</p>
        <p style="margin:0 0 18px;font-weight:300;">We're in early testing with small food businesses in Canada. We'll email you when you can try it on a real claim.</p>
        <p style="margin:0 0 24px;font-weight:300;">Dealing with a claim right now? Just reply to this email. We'd love to hear what it's been like.</p>
        <p style="margin:0;font-weight:400;">Gaida, Intuition</p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;
  const relatedBoundary = `intuition-related-${randomUUID()}`;
  const alternativeBoundary = `intuition-alternative-${randomUUID()}`;
  const lines = [
    `From: ${from}`, `To: ${to}`,
    "Subject: You're on the Intuition founding owners list",
    `Date: ${new Date().toUTCString()}`, `Message-ID: <${messageKey}>`,
    'MIME-Version: 1.0', `Content-Type: multipart/related; boundary="${relatedBoundary}"; type="multipart/alternative"`, '',
    `--${relatedBoundary}`, `Content-Type: multipart/alternative; boundary="${alternativeBoundary}"`, '',
    `--${alternativeBoundary}`, 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '',
    encodePart(text), '',
    `--${alternativeBoundary}`, 'Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '',
    encodePart(html), '',
    `--${alternativeBoundary}--`, '',
    `--${relatedBoundary}`, 'Content-Type: image/png; name="intuition-mark.png"', 'Content-Transfer-Encoding: base64',
    'Content-ID: <intuition-mark@intuition.invalid>', 'Content-Disposition: inline; filename="intuition-mark.png"', '',
    encodeBuffer(intuitionMark), '',
    `--${relatedBoundary}`, 'Content-Type: image/png; name="intuition-rings.png"', 'Content-Transfer-Encoding: base64',
    'Content-ID: <intuition-rings@intuition.invalid>', 'Content-Disposition: inline; filename="intuition-rings.png"', '',
    encodeBuffer(intuitionRings), '',
    `--${relatedBoundary}--`, '',
  ];
  return Buffer.from(lines.join('\r\n')).toString('base64url');
}

export async function sendWaitlistMessage(box: Mailbox, recipient: string, firstName: string): Promise<string> {
  const messageKey = `${randomUUID()}@waitlist.intuition.invalid`;
  const response = await connectors.proxy('google-mail', '/gmail/v1/users/me/messages/send', {
    connectionId: box.connectionId, method: 'POST', signal: AbortSignal.timeout(30_000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw: waitlistMessageRaw(box.address, recipient, firstName, messageKey) }),
  });
  if (!response.ok) throw new MailError(response.status < 500 ? 502 : 504,
    response.status < 500 ? 'Gmail rejected the waitlist confirmation.' : 'Gmail delivery is uncertain.');
  const body = await response.json() as { id?: string };
  if (!body.id) throw new MailError(504, 'Gmail delivery is uncertain.');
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
