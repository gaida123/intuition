// Payments: estimated remaining, the paid and remaining track, the payments table, and the Add a payment sheet.

import { useState } from 'react';
import { readLetter, type LetterReading } from '../lib/ai';
import { newId, saveFile } from '../lib/files';
import { downloadPayments } from '../lib/download';
import { count, day, money, moneyWhole, shortInsurer } from '../lib/format';
import { useClaim } from '../lib/store';
import { PAYMENT_PURPOSES } from '../types';
import { Button, DateField, Money, MoneyField, PageHeader, SelectField, Upload } from '../ui/controls';
import { Sheet, useOverlay } from '../ui/overlay';
import { useCountUp } from '../ui/Workspace';

export function Payments() {
  const { claim, totals } = useClaim();
  const sheet = useOverlay();
  const shown = useCountUp(totals.remainingCents);
  const pays = claim.paidYet ? [...claim.payments].sort((a, b) => a.date.localeCompare(b.date)) : [];
  const insurer = shortInsurer(claim.policy.insurer) || 'your insurer';
  const paidPct = totals.totalClaimedCents ? Math.min(100, Math.round((totals.paidCents / totals.totalClaimedCents) * 100)) : 0;
  const deductible = claim.policy.deductibleCents;

  return (
    <>
      <PageHeader title="Payments" count={pays.length} action={pays.length ? <Button onClick={() => downloadPayments(claim)}>Export</Button> : undefined} />
      <section className="card" style={{ gap: 12 }}>
        <p className="t-label">Estimated remaining on your claim</p>
        <Money cents={shown} />
        <p className="muted" style={{ maxWidth: 760 }}>
          Your claim of {money(totals.totalClaimedCents)} minus {money(totals.paidCents)} already paid
          {deductible ? `, before the ${moneyWhole(deductible)} deductible` : ''}. This becomes an approved amount once {insurer} decides.
        </p>
        <div className="panel stack" style={{ padding: 24, gap: 12 }}>
          <div className="row" style={{ justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
            <p className="t-sub">Paid {money(totals.paidCents)}</p>
            <p className="muted">Remaining {money(totals.remainingCents)}</p>
          </div>
          <div className="track" role="img" aria-label={`${paidPct}% paid`}>
            {paidPct > 0 && <i style={{ flex: paidPct, background: 'var(--action-primary)' }} />}
            {paidPct < 100 && <i className="rem" style={{ flex: 100 - paidPct }} />}
          </div>
        </div>
        <div>
          <Button primary onClick={() => sheet.open(true)}>Add a payment</Button>
        </div>
      </section>
      {pays.length > 0 && (
        <div className="tbl">
          <div className="tr h">
            <span className="c-date">Date</span>
            <span className="c-main">From</span>
            <span className="c-mid">What it was for</span>
            <span className="c-amt">Amount</span>
          </div>
          {pays.map((p) => (
            <div className="tr" key={p.id}>
              <span className="c-date" style={{ color: 'inherit' }}>{day(p.date)}</span>
              <span className="c-main">{p.from}</span>
              <span className="c-mid">{p.forWhat}</span>
              <span className="c-amt">{money(p.amountCents)}</span>
            </div>
          ))}
        </div>
      )}
      {sheet.isOpen && <AddPaymentSheet closing={sheet.closing} close={sheet.close} />}
    </>
  );
}

/** Add a payment, from Payments or Tracking. The preview updates as the amount is typed. */
export function AddPaymentSheet({ closing, close }: { closing: boolean; close: (after?: () => void) => void }) {
  const { claim, totals, update, toast } = useClaim();
  const [date, setDate] = useState(totals.today);
  const [cents, setCents] = useState<number | null>(null);
  const [what, setWhat] = useState('Lost income');
  const [proof, setProof] = useState<string | null>(null);
  const [proofId, setProofId] = useState<string | undefined>();
  const [reading, setReading] = useState<LetterReading | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const insurerFull = claim.policy.insurer || 'Your insurer';
  const insurer = shortInsurer(insurerFull);
  const after = Math.max(0, totals.totalClaimedCents - totals.paidCents - (cents ?? 0));

  const save = () => {
    if (uploading) return;
    if (!cents || cents <= 0) return setError('Type the amount you received.');
    update((c) => ({
      ...c,
      paidYet: true,
      payments: [...(c.paidYet ? c.payments : []), { id: crypto.randomUUID(), date: date || totals.today, from: insurerFull, forWhat: what || 'Payment', amountCents: cents, proof: proof ?? undefined, proofId, demoReading: reading?.demo || undefined }],
    }));
    close(() => toast(`Added ${money(cents)} from ${insurer}`));
  };

  const uploadProof = async (file: File) => {
    setUploading(true);
    setReading(null);
    try {
      const id = newId();
      await saveFile(id, { name: file.name, type: file.type, blob: file });
      setProof(file.name);
      setProofId(id);
      try {
        const result = await readLetter(file);
        setReading(result);
        const paid = result.payments.find((p) => p.type !== 'held_back');
        if (paid) {
          setCents(Math.round(paid.amount * 100));
          if (paid.date) setDate(paid.date);
          setWhat('Lost income');
        }
      } catch { toast('Demo reading does not recognise this file. Type the payment details.'); }
    } catch { toast('Could not store the document. Please try again.'); }
    finally { setUploading(false); }
  };

  return (
    <Sheet
      title="Add a payment"
      caption="Anything your insurer paid you for this claim"
      closing={closing}
      onClose={() => close()}
      footer={
        <>
          <Button width={160} onClick={() => close()}>Cancel</Button>
          <Button primary width={160} onClick={save}>{uploading ? 'Storing file' : 'Add payment'}</Button>
        </>
      }
    >
      <DateField label="Date paid" value={date} onChange={setDate} max={totals.today} />
      <div className="stack" style={{ gap: 6 }}>
        <MoneyField label="Amount" cents={cents} onChange={(v) => { setCents(v); setError(''); }} />
        {error && <p className="err">{error}</p>}
      </div>
      <SelectField label="What it was for (optional)" value={what} options={PAYMENT_PURPOSES} onChange={setWhat} />
      <p className="muted">Demo version: please don't upload real documents yet.</p>
      <Upload
        title={proof ?? 'Add the cheque or deposit slip'}
        caption={proof ? 'Attached' : 'Optional, but it helps if anything is disputed'}
        accept="application/pdf,image/*"
        onFiles={(f) => void uploadProof(f[0])}
      />
      {reading?.demo && (
        <div className="stack" style={{ gap: 6 }}>
          <p className="t-cap muted">Demo reading</p>
          {reading.payments.map((p, index) => (
            <p className="t-cap muted" key={index}>{money(Math.round(p.amount * 100))}: {p.note}{p.type === 'held_back' ? ' (not counted as paid)' : ''}</p>
          ))}
        </div>
      )}
      <div className="preview">
        <p className="t-cap muted">Estimated remaining after this payment</p>
        <p className="fig">{money(after)}</p>
        {claim.paidYet && claim.payments.length > 0 && <p className="t-cap muted">{count(claim.payments.length, 'payment')} so far, {money(totals.paidCents)}</p>}
      </div>
    </Sheet>
  );
}
