// Costs and receipts: tabs To review and All receipts, a table, and a detail panel for the selected receipt.
// The owner confirms every policy match; unconfirmed receipts block sending.

import { useEffect, useState } from 'react';
import { fileStem } from '../lib/ingest';
import { loadFile } from '../lib/files';
import { day, fullDate, money } from '../lib/format';
import { navigate } from '../lib/router';
import { useClaim } from '../lib/store';
import { needsReview } from '../lib/totals';
import type { Receipt } from '../types';
import { Button, Money, PageHeader, Pill, TextLink } from '../ui/controls';
import { Sheet, useOverlay } from '../ui/overlay';
import { TotalFix } from './Setup';

type Tab = 'review' | 'all';

export function Costs({ fromPackage }: { fromPackage: boolean }) {
  const { claim, totals, update } = useClaim();
  const toReview = claim.receipts.filter(needsReview);
  const [tab, setTab] = useState<Tab>(toReview.length ? 'review' : 'all');
  const list = tab === 'review' ? toReview : claim.receipts;
  const [selId, setSelId] = useState<string | null>(list[0]?.id ?? null);
  const sel = list.find((r) => r.id === selId) ?? list[0] ?? null;
  const viewer = useOverlay<Receipt>();

  const backToPackage = () => navigate('package');
  const reviewIndex = sel ? toReview.findIndex((r) => r.id === sel.id) : -1;
  const next = sel ? toReview.find((r) => r.id !== sel.id) : undefined;

  const confirm = () => {
    if (!sel) return;
    update((c) => ({ ...c, receipts: c.receipts.map((r) => (r.id === sel.id ? { ...r, confirmed: true } : r)) }));
    setSelId(next?.id ?? sel.id);
  };

  const label = (r: Receipt) => (r.amountCents === null ? `${fileStem(r.file)}, total not read` : r.description);

  return (
    <>
      <PageHeader title="Costs and receipts" />
      <div className="split">
        <div className="stack" style={{ gap: 16 }}>
          {fromPackage && (
            <div className="notice">
              <p>You opened this from your claim package.</p>
              <TextLink tone="blue" onClick={backToPackage}>Back to claim package</TextLink>
            </div>
          )}
          <div className="tabs" role="tablist">
            <button type="button" role="tab" className="tab" aria-selected={tab === 'review'} onClick={() => setTab('review')}>
              To review <span className="cnt">{toReview.length}</span>
            </button>
            <button type="button" role="tab" className="tab" aria-selected={tab === 'all'} onClick={() => setTab('all')}>
              All receipts <span className="cnt">{claim.receipts.length}</span>
            </button>
          </div>
          {list.length ? (
            <div className="tbl" role="grid" aria-label={tab === 'review' ? 'Receipts to review' : 'All receipts'}>
              <div className="tr h" role="row">
                <span className="c-date">Date</span>
                <span className="c-main">Description</span>
                <span className="c-amt">Amount</span>
              </div>
              {list.map((r) => (
                <div
                  key={r.id}
                  className="tr click"
                  role="row"
                  tabIndex={0}
                  aria-selected={sel?.id === r.id}
                  onClick={() => setSelId(r.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelId(r.id);
                    }
                  }}
                >
                  <span className="c-date">{day(r.date)}</span>
                  <span className="c-main">{label(r)}</span>
                  <span className="c-amt">{r.amountCents === null ? 'Add total' : money(r.amountCents)}</span>
                </div>
              ))}
            </div>
          ) : tab === 'review' ? (
            <div className="panel stack" style={{ padding: 24, gap: 8 }}>
              <p className="t-sub">All receipts confirmed</p>
              <p className="muted">Every cost is matched to your policy and ready for the claim package.</p>
              <div style={{ marginTop: 8 }}>
                <Button primary onClick={backToPackage}>{fromPackage ? 'Back to claim package' : 'Open claim package'}</Button>
              </div>
            </div>
          ) : (
            <div className="panel stack" style={{ padding: 24, gap: 8 }}>
              <p className="t-sub">No receipts yet</p>
              <p className="muted">Add them in setup and they show up here to review.</p>
              <div style={{ marginTop: 8 }}>
                <Button onClick={() => navigate('setup/receipts?return=costs')}>Add receipts</Button>
              </div>
            </div>
          )}
          <div className="total-line" style={{ padding: '0 4px' }}>
            <p className="t-cap muted">Costs so far</p>
            <p className="t-sub">{money(totals.costsCents)}</p>
          </div>
        </div>

        {sel && (
          <aside className="detail" aria-label="Receipt details">
            <div className="stack" style={{ gap: 8 }}>
              <p className="t-cap muted">{sel.confirmed ? 'Confirmed receipt' : `Receipt ${reviewIndex + 1} of ${toReview.length} to review`}</p>
              <h2 className="t-head">{sel.amountCents === null ? fileStem(sel.file) : sel.description}</h2>
              {sel.amountCents !== null && <Money cents={sel.amountCents} size="m" />}
            </div>
            {sel.amountCents === null && <TotalFix key={sel.id} receiptId={sel.id} file={sel.file} inline />}
            <div className="facts">
              <div className="r"><span className="muted">Date</span><span>{fullDate(sel.date)}</span></div>
              <div className="r"><span className="muted">Category</span><span>{sel.category}</span></div>
              <div className="r">
                <span className="muted">Receipt</span>
                <TextLink tone="blue" onClick={() => viewer.open(sel)}>{sel.file}</TextLink>
              </div>
            </div>
            <div className="sectline">
              <div className="row" style={{ justifyContent: 'space-between', gap: 12 }}>
                <p className="t-sub">{sel.confirmed ? 'Policy match' : 'Suggested match'}</p>
                {sel.confirmed ? <Pill tone="ok">Confirmed</Pill> : <Pill tone="info">Not confirmed yet</Pill>}
              </div>
              <p>{sel.policyMatch}</p>
              <p className="muted">{sel.why}</p>
              {sel.demoReading && <p className="t-cap muted">Demo reading</p>}
            </div>
            <div className="grow" />
            {!sel.confirmed && (
              <div className="sectline" style={{ gap: 12 }}>
                {sel.amountCents === null ? (
                  <p className="t-cap muted">Add the total first, then confirm the match.</p>
                ) : (
                  <Button primary width="full" onClick={confirm}>Confirm match</Button>
                )}
                {sel.amountCents !== null && (
                  <p className="t-cap muted">{next ? `Next up: ${next.amountCents === null ? fileStem(next.file) : next.description}` : 'This is the last one to review.'}</p>
                )}
              </div>
            )}
          </aside>
        )}
      </div>
      {viewer.isOpen && viewer.value && (
        <Sheet title={viewer.value.file} caption={`${day(viewer.value.date)}, ${viewer.value.amountCents === null ? 'total not read' : money(viewer.value.amountCents)}`} closing={viewer.closing} onClose={() => viewer.close()} footer={<Button width={160} onClick={() => viewer.close()}>Close</Button>}>
          <ReceiptFile receipt={viewer.value} />
        </Sheet>
      )}
    </>
  );
}

/** Shows the stored file. Demo receipts have no file, so we show what was read from them. */
function ReceiptFile({ receipt }: { receipt: Receipt }) {
  const [url, setUrl] = useState<{ src: string; type: string } | null>(null);
  useEffect(() => {
    let revoke: string | null = null;
    if (receipt.fileId) {
      void loadFile(receipt.fileId).then((f) => {
        if (!f) return;
        revoke = URL.createObjectURL(f.blob);
        setUrl({ src: revoke, type: f.type });
      }).catch(() => setUrl(null));
    }
    return () => {
      if (revoke) URL.revokeObjectURL(revoke);
    };
  }, [receipt.fileId]);

  if (url) {
    return <div className="viewer">{url.type === 'application/pdf' ? <iframe src={url.src} title={receipt.file} style={{ height: '70vh' }} /> : <img src={url.src} alt={receipt.file} />}</div>;
  }
  return (
    <div className="viewer" style={{ padding: 32 }}>
      <div className="paper" role="img" aria-label={`What we read from ${receipt.file}`}>
        <p className="t-cap muted">{receipt.file}</p>
        <p className="t-sub">{receipt.amountCents === null ? 'Total not read' : receipt.description}</p>
        <p className="t-cap muted">{fullDate(receipt.date)}</p>
        <hr className="rule" style={{ margin: '8px 0' }} />
        <div className="between">
          <span className="t-cap">Total</span>
          <span>{receipt.amountCents === null ? 'Not read' : money(receipt.amountCents)}</span>
        </div>
        <p className="t-cap muted" style={{ marginTop: 12 }}>What we read from this receipt. The original file stays with your claim.</p>
      </div>
    </div>
  );
}
