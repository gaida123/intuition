import { describe, expect, it } from 'vitest';
import { messageRaw, waitlistMessageRaw } from './gmail.js';

describe('Gmail MIME attachment', () => {
  it('addresses only the connected inbox and includes the exact PDF bytes', () => {
    const pdf = Buffer.from('%PDF-1.7\nfictional\n%%EOF');
    const raw = messageRaw('owner@example.invalid', 'test-message@claim.intuition.invalid', pdf);
    const mime = Buffer.from(raw, 'base64url').toString();
    expect(mime).toContain('From: owner@example.invalid\r\nTo: owner@example.invalid\r\n');
    expect(mime).toContain('Subject: Intuition demo claim package\r\n');
    expect(mime).toContain('Content-Disposition: attachment; filename="intuition-demo-claim-package.pdf"');
    expect(mime).toContain(pdf.toString('base64'));
    expect(mime).toContain('Nothing was sent to an insurer.');
    expect(mime).not.toMatch(/^(?:Cc|Bcc):/m);
  });
});

describe('Gmail founding-owner confirmation', () => {
  it('sends plain-text and escaped HTML parts with only the first name personalized', () => {
    const raw = waitlistMessageRaw('intuition@example.invalid', 'gaida@example.invalid', '<Gaida & Co>', 'waitlist-test@intuition.invalid');
    const mime = Buffer.from(raw, 'base64url').toString();
    expect(mime).toContain('From: intuition@example.invalid\r\nTo: gaida@example.invalid\r\n');
    expect(mime).toContain("Subject: You're on the Intuition founding owners list");
    expect(mime).toContain('Content-Type: multipart/related;');
    expect(mime).toContain('Content-Type: multipart/alternative;');

    const alternativeBoundary = mime.match(/Content-Type: multipart\/alternative; boundary="([^"]+)"/)?.[1];
    expect(alternativeBoundary).toBeTruthy();
    const decodePart = (type: 'text/plain' | 'text/html') => {
      const start = mime.indexOf(`Content-Type: ${type};`);
      const bodyStart = mime.indexOf('\r\n\r\n', start) + 4;
      const bodyEnd = mime.indexOf(`\r\n--${alternativeBoundary}`, bodyStart);
      return Buffer.from(mime.slice(bodyStart, bodyEnd).replace(/\r\n/g, ''), 'base64').toString();
    };
    const plain = decodePart('text/plain');
    const html = decodePart('text/html');
    expect(plain).toContain('Hi <Gaida & Co>,');
    expect(html).toContain('Hi &lt;Gaida &amp; Co&gt;,');
    expect(html).not.toContain('Hi <Gaida');
    expect(plain).toContain('Thanks for joining the Intuition founding owners list.');
    expect(html).toContain('Dealing with a claim right now? Just reply to this email.');
    expect(html).toContain('src="cid:intuition-mark@intuition.invalid"');
    expect(html).toContain('src="cid:intuition-rings@intuition.invalid"');
    expect(mime).toContain('Content-ID: <intuition-mark@intuition.invalid>');
    expect(mime).toContain('Content-ID: <intuition-rings@intuition.invalid>');
    expect(html).toContain('max-width:560px');
    expect(html).toContain('background:#d8e8ec');
    expect(html).not.toContain('font-weight:700');
    expect(html).not.toContain('<strong');
  });

  it('limits the personalized name to 40 characters', () => {
    const raw = waitlistMessageRaw('intuition@example.invalid', 'gaida@example.invalid', 'A'.repeat(41), 'waitlist-test@intuition.invalid');
    const mime = Buffer.from(raw, 'base64url').toString();
    const boundary = mime.match(/Content-Type: multipart\/alternative; boundary="([^"]+)"/)?.[1];
    const start = mime.indexOf('Content-Type: text/plain;');
    const bodyStart = mime.indexOf('\r\n\r\n', start) + 4;
    const bodyEnd = mime.indexOf(`\r\n--${boundary}`, bodyStart);
    const plain = Buffer.from(mime.slice(bodyStart, bodyEnd).replace(/\r\n/g, ''), 'base64').toString();
    expect(plain).toContain(`Hi ${'A'.repeat(40)},`);
    expect(plain).not.toContain('A'.repeat(41));
  });
});
