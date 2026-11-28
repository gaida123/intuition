import { useMemo, useState } from 'react';
import { formatCents } from '../lib/money';
import { prettyDate, todayIso } from '../lib/dates';
import type { ScreenProps } from './common';

export default function Package({ claim, totals, update, notify }: ScreenProps) {
  const [building, setBuilding] = useState(false);
  const [topic, setTopic] = useState('outstanding');

  const confirmedCount = claim.costs.filter((c) => c.confirmed).length;
  const receiptsCount = claim.costs.filter((c) => c.confirmed && c.fileId).length;
  const checks = [
    { label: `Cost log with ${confirmedCount} items (${formatCents(totals.confirmedCostsCents)})`, ok: confirmedCount > 0, warn: totals.unconfirmedCount > 0 ? `${totals.unconfirmedCount} receipts still need review and won't be included` : '' },
    { label: `Lost-income worksheet (${totals.worksheet.valid ? formatCents(totals.lostIncomeCents) : 'not ready'})`, ok: totals.worksheet.valid, warn: totals.worksheet.valid ? '' : totals.worksheet.problems.join(' ') },
    { label: `Payments log (${claim.payments.length} entries)`, ok: true, warn: '' },
    { label: `${receiptsCount} receipts attached in order`, ok: receiptsCount > 0, warn: '' },
  ];

  const download = async () => {
    setBuilding(true);
    try {
      const { buildClaimPackage } = await import('../lib/pdf');
      const bytes = await buildClaimPackage(claim, totals);
      const blob = new Blob([bytes as BlobPart], { type: 'application/pdf' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      const slug = (claim.businessName || 'claim').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      a.download = `${slug}-claim-package.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      update({ packageDownloadedAt: todayIso() });
      notify('Claim package downloaded');
    } catch (err) {
      console.error(err);
      notify('Something went wrong building the PDF.');
    } finally {
      setBuilding(false);
    }
  };

  const heldBack = claim.payments.filter((p) => p.type === 'held_back');
  const openRequests = claim.requests.filter((r) => !r.done);
  const topics = [
    { id: 'outstanding', label: `Outstanding balance (${formatCents(totals.outstandingCents)})` },
    ...heldBack.map((p) => ({ id: `held:${p.id}`, label: `Held back: ${formatCents(p.amountCents)}` })),
    ...openRequests.map((r) => ({ id: `req:${r.id}`, label: `Request: ${r.description}` })),
  ];

  const email = useMemo(() => {
    const greeting = claim.adjusterName ? `Hello ${claim.adjusterName.split(' ')[0]},` : 'Hello,';
    const ref = `Claim ${claim.claimNumber || '[claim number]'} - ${claim.businessName || '[business]'}`;
    const sign = `Thank you,\n${claim.ownerName || '[your name]'}\n${claim.businessName}`;
    let body: string;
    if (topic.startsWith('held:')) {
      const p = heldBack.find((x) => `held:${x.id}` === topic);
      body = `You noted that ${formatCents(p?.amountCents ?? 0)} is being held back${p?.note ? ` ("${p.note}")` : ''}. Could you confirm exactly what you need from us to release this amount, and when we can expect payment once it's provided?`;
    } else if (topic.startsWith('req:')) {
      const r = openRequests.find((x) => `req:${x.id}` === topic);
      body = `Regarding your request for "${r?.description ?? ''}" (due ${r ? prettyDate(r.dueDate) : ''}): could you confirm the exact format you need, and whether anything else is outstanding so we can send it all together?`;
    } else {
      body = `Our records show ${formatCents(totals.totalClaimedCents)} claimed and ${formatCents(totals.paidCents)} received so far, leaving ${formatCents(totals.outstandingCents)} outstanding. Could you confirm the status of the remaining amount and the expected timing of the next payment? Our full claim package with receipts is attached.`;
    }
    return `Subject: ${ref}\n\n${greeting}\n\n${body}\n\n${sign}`;
  }, [topic, claim, totals, heldBack, openRequests]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Claim package</h1>
          <p>One PDF for your adjuster: a summary, your cost log, the lost-income worksheet, your payments, and every receipt.</p>
        </div>
        <button className="btn primary" onClick={download} disabled={building || confirmedCount === 0}>
          {building ? 'Building PDF...' : 'Download claim package (PDF)'}
        </button>
      </div>

      <div className="grid-2">
        <div className="card">
          <h2 style={{ marginBottom: 14 }}>What's included</h2>
          <ul className="checklist">
            {checks.map((c) => (
              <li key={c.label} style={{ alignItems: 'flex-start' }}>
                <span className={`check ${c.ok ? 'done' : ''}`}>{c.ok ? '✓' : ''}</span>
                <span>
                  {c.label}
                  {c.warn && <span style={{ display: 'block', fontSize: 13, color: 'var(--warn)' }}>{c.warn}</span>}
                </span>
              </li>
            ))}
          </ul>
          <div className="calc" style={{ marginTop: 20 }}>
            <span>Total claimed</span><span className="v">{formatCents(totals.totalClaimedCents)}</span>
            <span className="op">- Paid so far</span><span className="v">{formatCents(totals.paidCents)}</span>
            <span className="result">Outstanding</span><span className="v result">{formatCents(totals.outstandingCents)}</span>
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <h2>Follow-up email draft</h2>
            <button className="btn small" onClick={() => navigator.clipboard.writeText(email).then(() => notify('Copied to clipboard'))}>Copy</button>
          </div>
          <label className="field" style={{ marginBottom: 12 }}>
            What's it about?
            <select value={topic} onChange={(e) => setTopic(e.target.value)}>
              {topics.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </label>
          <pre className="email">{email}</pre>
          <p style={{ fontSize: 12, color: 'var(--ink-2)', marginTop: 10 }}>Intuition never sends anything for you. Review, edit and send it from your own email.</p>
        </div>
      </div>
    </>
  );
}
