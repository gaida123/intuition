import { describe, expect, it } from 'vitest';
import { messageRaw } from './gmail.js';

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
