import { useRef, useState } from 'react';
import type { CostCategory, CostItem } from '../types';
import { CATEGORY_LABELS } from '../types';
import { compressImage, deleteFile, hashBlob, newId, saveFile } from '../lib/files';
import { readReceipt } from '../lib/ai';
import { centsToInput, formatCents, parseToCents } from '../lib/money';
import { isIsoDate, todayIso } from '../lib/dates';
import { ImageModal, Thumb, type ScreenProps } from './common';

const ACCEPT = 'image/jpeg,image/png,image/webp,application/pdf';

export default function Costs({ claim, totals, update, ai, notify }: ScreenProps & { ai: boolean }) {
  const [over, setOver] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const pending = claim.costs.filter((c) => !c.confirmed);
  const confirmed = claim.costs.filter((c) => c.confirmed).sort((a, b) => a.date.localeCompare(b.date));

  const patchCost = (id: string, patch: Partial<CostItem>) =>
    update((c) => ({ costs: c.costs.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));

  const handleFiles = async (files: FileList | File[]) => {
    for (const original of Array.from(files)) {
      if (!ACCEPT.split(',').includes(original.type)) {
        notify(`${original.name}: upload a JPG, PNG, WebP or PDF`);
        continue;
      }
      const blob = await compressImage(original);
      const fileHash = await hashBlob(blob);
      if (claim.costs.some((c) => c.fileHash === fileHash)) {
        notify(`${original.name} is already in your cost log`);
        continue;
      }
      const fileId = newId();
      await saveFile(fileId, { name: original.name, type: blob.type, blob });
      const id = newId();
      const item: CostItem = {
        id,
        vendor: '',
        date: '',
        amountCents: 0,
        category: 'repairs',
        confirmed: false,
        fileId,
        fileName: original.name,
        fileType: blob.type,
        fileHash,
        aiStatus: ai ? 'reading' : 'manual',
      };
      update((c) => ({ costs: [...c.costs, item] }));

      if (ai) {
        readReceipt(blob)
          .then((r) =>
            patchCost(id, {
              vendor: r.vendor ?? '',
              date: r.date ?? '',
              amountCents: r.total !== null ? Math.round(r.total * 100) : 0,
              category: r.category ?? 'repairs',
              confidence: r.confidence,
              aiStatus: 'done',
            }),
          )
          .catch(() => {
            patchCost(id, { aiStatus: 'failed' });
            notify('AI could not read that file. Please type the details.');
          });
      }
    }
  };

  const addManual = () => {
    update((c) => ({
      costs: [...c.costs, { id: newId(), vendor: '', date: todayIso(), amountCents: 0, category: 'extra_expense', confirmed: false, aiStatus: 'manual' }],
    }));
  };

  const remove = async (item: CostItem) => {
    if (item.fileId) await deleteFile(item.fileId);
    update((c) => ({ costs: c.costs.filter((x) => x.id !== item.id) }));
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Costs and receipts</h1>
          <p>Upload every receipt and invoice since the damage. {ai ? 'AI fills in the details;' : 'Type in the details;'} nothing counts until you confirm it.</p>
        </div>
        <button className="btn" onClick={addManual}>Add a cost without a receipt</button>
      </div>

      <div
        className={`dropzone ${over ? 'over' : ''}`}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); handleFiles(e.dataTransfer.files); }}
      >
        <input ref={inputRef} type="file" accept={ACCEPT} multiple onChange={(e) => { if (e.target.files) handleFiles(e.target.files); e.target.value = ''; }} />
        <strong>Drop receipts here or click to upload</strong>
        <p style={{ marginTop: 6, fontSize: 13 }}>Photos (JPG, PNG) or PDFs · {ai ? 'AI reading is on' : 'AI reading is off: add ANTHROPIC_API_KEY to .env to turn it on'}</p>
      </div>

      {pending.length > 0 && (
        <div className="card" style={{ marginTop: 16 }}>
          <div className="card-head">
            <h2>To review ({pending.length})</h2>
            <span className="pill warn">Check each line, then confirm</span>
          </div>
          {pending.map((item) => (
            <ReviewRow key={item.id} item={item} onPatch={(p) => patchCost(item.id, p)} onRemove={() => remove(item)} onOpen={setPreview} />
          ))}
        </div>
      )}

      <div className="card" style={{ marginTop: 16 }}>
        <div className="card-head">
          <h2>Cost log</h2>
          <span style={{ fontSize: 14, color: 'var(--ink-2)' }}>{confirmed.length} items · {formatCents(totals.confirmedCostsCents)}</span>
        </div>
        {confirmed.length === 0 ? (
          <div className="empty">No confirmed costs yet. Upload a receipt to start.</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th></th>
                <th>Date</th>
                <th>Vendor</th>
                <th>Category</th>
                <th className="num">Amount</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {confirmed.map((c) => (
                <tr key={c.id}>
                  <td style={{ width: 52 }}><Thumb fileId={c.fileId} fileType={c.fileType} small onOpen={setPreview} /></td>
                  <td>{c.date}</td>
                  <td>{c.vendor}</td>
                  <td><span className="pill quiet">{CATEGORY_LABELS[c.category]}</span></td>
                  <td className="num">{formatCents(c.amountCents)}</td>
                  <td className="num">
                    <button className="btn small ghost" onClick={() => patchCost(c.id, { confirmed: false })}>Edit</button>
                  </td>
                </tr>
              ))}
              {(Object.keys(CATEGORY_LABELS) as CostCategory[]).map((cat) => (
                <tr key={cat}>
                  <td></td>
                  <td colSpan={3} style={{ color: 'var(--ink-2)' }}>{CATEGORY_LABELS[cat]}</td>
                  <td className="num" style={{ color: 'var(--ink-2)' }}>{formatCents(totals.costsByCategory[cat])}</td>
                  <td></td>
                </tr>
              ))}
              <tr className="total">
                <td></td>
                <td colSpan={3}>Total costs</td>
                <td className="num">{formatCents(totals.confirmedCostsCents)}</td>
                <td></td>
              </tr>
            </tbody>
          </table>
        )}
      </div>
      <ImageModal url={preview} onClose={() => setPreview(null)} />
    </>
  );
}

function ReviewRow({ item, onPatch, onRemove, onOpen }: { item: CostItem; onPatch: (p: Partial<CostItem>) => void; onRemove: () => void; onOpen: (u: string) => void }) {
  const [amount, setAmount] = useState(item.amountCents ? centsToInput(item.amountCents) : '');
  const [lastSynced, setLastSynced] = useState(item.amountCents);
  if (item.amountCents !== lastSynced) {
    // AI filled the amount after this row was shown.
    setLastSynced(item.amountCents);
    setAmount(item.amountCents ? centsToInput(item.amountCents) : '');
  }
  const low = (v?: number) => item.aiStatus === 'done' && v !== undefined && v < 0.7;
  const cents = parseToCents(amount);
  const ready = item.vendor.trim() !== '' && isIsoDate(item.date) && cents !== null && cents > 0;

  return (
    <div className="review">
      <Thumb fileId={item.fileId} fileType={item.fileType} onOpen={onOpen} />
      <div className="stack">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span style={{ fontSize: 13, color: 'var(--ink-2)' }}>{item.fileName ?? 'No receipt attached'}</span>
          {item.aiStatus === 'reading' && <span className="pill brand">AI is reading...</span>}
          {item.aiStatus === 'done' && <span className="pill good">Read by AI · check highlighted fields</span>}
          {item.aiStatus === 'failed' && <span className="pill bad">Couldn't read · type it in</span>}
        </div>
        <div className="review-fields">
          <label className="field">
            Vendor
            <input className={low(item.confidence?.vendor) ? 'low' : ''} value={item.vendor} onChange={(e) => onPatch({ vendor: e.target.value })} placeholder="Who you paid" />
          </label>
          <label className="field">
            Date
            <input className={low(item.confidence?.date) ? 'low' : ''} type="date" value={item.date} onChange={(e) => onPatch({ date: e.target.value })} />
          </label>
          <label className="field">
            Amount (CAD)
            <input
              className={low(item.confidence?.amount) ? 'low' : ''}
              inputMode="decimal"
              value={amount}
              placeholder="0.00"
              onChange={(e) => setAmount(e.target.value)}
              onBlur={() => { const c = parseToCents(amount); if (c !== null) { setLastSynced(c); onPatch({ amountCents: c }); } }}
            />
          </label>
          <label className="field">
            Category
            <select value={item.category} onChange={(e) => onPatch({ category: e.target.value as CostCategory })}>
              {(Object.keys(CATEGORY_LABELS) as CostCategory[]).map((k) => (
                <option key={k} value={k}>{CATEGORY_LABELS[k]}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button className="btn small danger" onClick={onRemove}>Remove</button>
          <button className="btn small primary" disabled={!ready} onClick={() => onPatch({ amountCents: cents ?? 0, confirmed: true })}>
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
}
