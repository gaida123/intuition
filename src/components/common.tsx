import { useEffect, useState } from 'react';
import type { Claim } from '../types';
import type { ClaimTotals } from '../lib/claimTotals';
import { loadFile } from '../lib/files';
import { centsToInput, parseToCents } from '../lib/money';

export type Update = (patch: Partial<Claim> | ((c: Claim) => Partial<Claim>)) => void;

export interface ScreenProps {
  claim: Claim;
  totals: ClaimTotals;
  update: Update;
  notify: (msg: string) => void;
}

/** Loads a stored file and returns a temporary URL for previews. */
export function useFileUrl(fileId?: string) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let current: string | null = null;
    let cancelled = false;
    if (!fileId) {
      setUrl(null);
      return;
    }
    loadFile(fileId).then((f) => {
      if (!f || cancelled) return;
      current = URL.createObjectURL(f.blob);
      setUrl(current);
    });
    return () => {
      cancelled = true;
      if (current) URL.revokeObjectURL(current);
    };
  }, [fileId]);
  return url;
}

export function Thumb({ fileId, fileType, small, onOpen }: { fileId?: string; fileType?: string; small?: boolean; onOpen?: (url: string) => void }) {
  const url = useFileUrl(fileId);
  if (!fileId) return <span className={small ? 'thumb-sm' : 'thumb'} style={{ display: 'inline-grid', placeItems: 'center' }}>—</span>;
  if (fileType === 'application/pdf') {
    return (
      <a className={small ? 'thumb-sm' : 'thumb'} style={{ display: 'inline-grid', placeItems: 'center', textDecoration: 'none' }} href={url ?? '#'} target="_blank" rel="noreferrer">
        PDF
      </a>
    );
  }
  return url ? (
    <img className={small ? 'thumb-sm' : 'thumb'} src={url} alt="Receipt" onClick={() => onOpen?.(url)} />
  ) : (
    <span className={small ? 'thumb-sm' : 'thumb'} />
  );
}

export function ImageModal({ url, onClose }: { url: string | null; onClose: () => void }) {
  if (!url) return null;
  return (
    <div className="modal-back" onClick={onClose}>
      <img src={url} alt="Receipt full size" />
    </div>
  );
}

/** Dollar input that stores integer cents (or null when empty) on blur. */
export function MoneyField({ label, value, onChange, placeholder = '0.00' }: { label: string; value: number | null; onChange: (cents: number | null) => void; placeholder?: string }) {
  const show = (v: number | null) => (v === null ? '' : centsToInput(v));
  const [text, setText] = useState(show(value));
  const [synced, setSynced] = useState(value);
  if (value !== synced) {
    // Changed from outside (e.g. AI read the policy).
    setSynced(value);
    setText(show(value));
  }
  return (
    <label className="field">
      {label}
      <input
        inputMode="decimal"
        placeholder={placeholder}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          const c = text.trim() === '' ? null : parseToCents(text);
          setSynced(c);
          setText(show(c));
          onChange(c);
        }}
      />
    </label>
  );
}
