import { useState } from 'react';
import type { Claim } from '../types';
import { deleteFile } from '../lib/files';
import { ClaimForm } from './ClaimForm';
import type { Update } from './common';

export default function ClaimDetails({ claim, update, notify, onReset }: { claim: Claim; update: Update; notify: (m: string) => void; onReset: () => void }) {
  const [confirming, setConfirming] = useState(false);

  const reset = async () => {
    const ids = [...claim.costs.map((c) => c.fileId), ...claim.payments.map((p) => p.fileId)].filter(Boolean) as string[];
    await Promise.all(ids.map(deleteFile));
    onReset();
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Claim details</h1>
          <p>Changes save automatically. Your closure dates drive the lost-income estimate.</p>
        </div>
        <button className="btn" onClick={() => update({ onboarding: 0 })}>Walk through guided setup again</button>
      </div>
      <div className="card">
        <ClaimForm value={claim} onChange={(p) => update(p)} />
      </div>
      <div className="card">
        <div className="card-head">
          <div>
            <h2>Delete this claim</h2>
            <p style={{ color: 'var(--ink-2)', marginTop: 4 }}>Removes every receipt, number and note from this browser. This can't be undone.</p>
          </div>
          {confirming ? (
            <div className="row">
              <button className="btn" onClick={() => setConfirming(false)}>Cancel</button>
              <button className="btn primary" style={{ background: 'var(--bad)', borderColor: 'var(--bad)' }} onClick={() => { reset(); notify('Claim deleted'); }}>
                Yes, delete everything
              </button>
            </div>
          ) : (
            <button className="btn danger" onClick={() => setConfirming(true)}>Delete claim</button>
          )}
        </div>
      </div>
    </>
  );
}
