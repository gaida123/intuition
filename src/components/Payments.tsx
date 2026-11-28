import { useRef, useState } from 'react';
import type { Payment, PaymentType } from '../types';
import { PAYMENT_LABELS } from '../types';
import { compressImage, newId, saveFile, deleteFile } from '../lib/files';
import { readLetter } from '../lib/ai';
import { formatCents, parseToCents } from '../lib/money';
import { todayIso } from '../lib/dates';
import type { ScreenProps } from './common';

export default function Payments({ claim, totals, update, ai, notify }: ScreenProps & { ai: boolean }) {
  const [type, setType] = useState<PaymentType>('partial');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayIso());
  const [note, setNote] = useState('');
  const [reading, setReading] = useState(false);
  const letterRef = useRef<HTMLInputElement>(null);

  const cents = parseToCents(amount);
  const add = () => {
    if (!cents || cents <= 0) return;
    update((c) => ({ payments: [...c.payments, { id: newId(), type, amountCents: cents, date, note: note.trim() }] }));
    setAmount('');
    setNote('');
    notify(`${PAYMENT_LABELS[type]} of ${formatCents(cents)} logged`);
  };

  const readInsurerLetter = async (file: File) => {
    setReading(true);
    try {
      const blob = await compressImage(file);
      const fileId = newId();
      await saveFile(fileId, { name: file.name, type: blob.type, blob });
      const result = await readLetter(blob);
      if (result.payments.length === 0) {
        notify('No payment amounts found in that letter.');
        await deleteFile(fileId);
        return;
      }
      const found: Payment[] = result.payments.map((p) => ({
        id: newId(),
        type: p.type,
        amountCents: Math.round(p.amount * 100),
        date: p.date ?? todayIso(),
        note: `${p.note} (read by AI, please check)`,
        fileId,
        fileName: file.name,
      }));
      update((c) => ({ payments: [...c.payments, ...found] }));
      notify(`Added ${found.length} item(s) from the letter. Check them below.`);
    } catch {
      notify('AI could not read that letter. Add the payment by hand.');
    } finally {
      setReading(false);
    }
  };

  const sorted = [...claim.payments].sort((a, b) => b.date.localeCompare(a.date));
  const paidPct = totals.totalClaimedCents > 0 ? Math.min(100, (totals.paidCents / totals.totalClaimedCents) * 100) : 0;
  const heldPct = totals.totalClaimedCents > 0 ? Math.min(100 - paidPct, (totals.heldBackCents / totals.totalClaimedCents) * 100) : 0;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Payments</h1>
          <p>Log every advance, payment and amount held back. Outstanding = everything you've claimed minus what's been paid.</p>
        </div>
      </div>

      <div className="grid-4">
        <div className="stat"><div className="label">Total claimed</div><div className="value">{formatCents(totals.totalClaimedCents)}</div><div className="sub">Costs + lost income</div></div>
        <div className="stat"><div className="label">Paid</div><div className="value" style={{ color: 'var(--good)' }}>{formatCents(totals.paidCents)}</div></div>
        <div className="stat"><div className="label">Held back</div><div className="value" style={{ color: 'var(--warn)' }}>{formatCents(totals.heldBackCents)}</div><div className="sub">Waiting on conditions</div></div>
        <div className="stat accent"><div className="label">Outstanding</div><div className="value">{formatCents(totals.outstandingCents)}</div></div>
      </div>
      <div className="card" style={{ marginTop: 16 }}>
        <div className="bar">
          <span style={{ width: `${paidPct}%`, background: 'var(--good)' }} />
          <span style={{ width: `${heldPct}%`, background: 'var(--warn)' }} />
        </div>
      </div>

      <div className="grid-2" style={{ marginTop: 16 }}>
        <div className="card">
          <h2 style={{ marginBottom: 12 }}>Add a payment</h2>
          <div className="form-grid">
            <label className="field">
              Type
              <select value={type} onChange={(e) => setType(e.target.value as PaymentType)}>
                {(Object.keys(PAYMENT_LABELS) as PaymentType[]).map((k) => <option key={k} value={k}>{PAYMENT_LABELS[k]}</option>)}
              </select>
            </label>
            <label className="field">
              Amount (CAD)
              <input inputMode="decimal" value={amount} placeholder="0.00" onChange={(e) => setAmount(e.target.value)} />
            </label>
            <label className="field">
              Date
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </label>
            <label className="field">
              Note
              <input value={note} placeholder="e.g. Cheque #4412" onChange={(e) => setNote(e.target.value)} />
            </label>
          </div>
          <div className="row" style={{ justifyContent: 'flex-end', marginTop: 14 }}>
            <button className="btn primary" disabled={!cents || cents <= 0} onClick={add}>Log payment</button>
          </div>
        </div>
        <div className="card">
          <h2 style={{ marginBottom: 8 }}>Read an insurer letter</h2>
          <p style={{ color: 'var(--ink-2)', fontSize: 14, marginBottom: 14 }}>
            Upload a settlement letter or payment email. AI pulls out each amount for you to check.
          </p>
          <input ref={letterRef} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; if (f) readInsurerLetter(f); e.target.value = ''; }} />
          <button className="btn" disabled={!ai || reading} onClick={() => letterRef.current?.click()}>
            {reading ? 'Reading letter...' : 'Upload letter'}
          </button>
          {!ai && <p className="note" style={{ marginTop: 12 }}>AI reading is off. Add ANTHROPIC_API_KEY to the .env file and restart to turn it on.</p>}
        </div>
      </div>

      <div className="card">
        <h2 style={{ marginBottom: 12 }}>Payment history</h2>
        {sorted.length === 0 ? (
          <div className="empty">No payments yet.</div>
        ) : (
          <table>
            <thead>
              <tr><th>Date</th><th>Type</th><th>Note</th><th className="num">Amount</th><th></th></tr>
            </thead>
            <tbody>
              {sorted.map((p) => (
                <tr key={p.id}>
                  <td>{p.date}</td>
                  <td><span className={`pill ${p.type === 'held_back' ? 'warn' : 'good'}`}>{PAYMENT_LABELS[p.type]}</span></td>
                  <td style={{ color: 'var(--ink-2)' }}>{p.note}</td>
                  <td className="num">{formatCents(p.amountCents)}</td>
                  <td className="num">
                    <button className="btn small ghost" onClick={() => update((c) => ({ payments: c.payments.filter((x) => x.id !== p.id) }))}>Remove</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
