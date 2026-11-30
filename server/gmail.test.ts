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
    expect(mime).toContain('Content-Type: multipart/alternative;');

    const parts = [...mime.matchAll(/Content-Transfer-Encoding: base64\r\n\r\n([A-Za-z0-9+/=\r\n]+)\r\n/g)];
    expect(parts).toHaveLength(2);
    const plain = Buffer.from(parts[0][1].replace(/\r\n/g, ''), 'base64').toString();
    const html = Buffer.from(parts[1][1].replace(/\r\n/g, ''), 'base64').toString();
    expect(plain).toContain('Hi <Gaida & Co>,');
    expect(html).toContain('Hi &lt;Gaida &amp; Co&gt;,');
    expect(html).not.toContain('Hi <Gaida');
    expect(plain).toContain('Thanks for joining the Intuition founding owners list.');
    expect(html).toContain('Dealing with a claim right now? Just reply to this email.');
    expect(html).not.toContain('font-weight:700');
    expect(html).not.toContain('<strong');
  });

  it('limits the personalized name to 40 characters', () => {
    const raw = waitlistMessageRaw('intuition@example.invalid', 'gaida@example.invalid', 'A'.repeat(41), 'waitlist-test@intuition.invalid');
    const mime = Buffer.from(raw, 'base64url').toString();
    const plainPart = mime.match(/Content-Transfer-Encoding: base64\r\n\r\n([A-Za-z0-9+/=\r\n]+)\r\n/)?.[1];
    expect(plainPart).toBeTruthy();
    const plain = Buffer.from(plainPart!.replace(/\r\n/g, ''), 'base64').toString();
    expect(plain).toContain(`Hi ${'A'.repeat(40)},`);
    expect(plain).not.toContain('A'.repeat(41));
  });
});
