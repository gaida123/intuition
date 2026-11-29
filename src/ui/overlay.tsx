// Side sheet and dialog, both on the frosted glass backdrop. Never a dark scrim.
// Clicking the glass or pressing Escape closes, the same as Cancel. Exits wait 160ms for their animation.
// Popups render into document.body so the main column's entrance animation can't trap position: fixed.

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { prefersReducedMotion } from '../lib/router';
import { Icon } from './icons';

const EXIT_MS = 160;

/** Open/close state that leaves time for the exit animation. */
export function useOverlay<T = true>() {
  const [state, setState] = useState<{ value: T; closing: boolean } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const open = useCallback((value: T) => setState({ value, closing: false }), []);
  const close = useCallback((after?: () => void) => {
    if (prefersReducedMotion()) {
      setState(null);
      after?.();
      return;
    }
    setState((s) => (s ? { ...s, closing: true } : s));
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setState(null);
      after?.();
    }, EXIT_MS);
  }, []);
  return { value: state?.value, closing: state?.closing ?? false, isOpen: state !== null, open, close };
}

function useModal(onClose: () => void) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const trigger = document.activeElement as HTMLElement | null;
    const first = panel.current?.querySelector<HTMLElement>('.bd input, .bd select, .bd textarea, .bd button, .ft button');
    first?.focus();
    return () => trigger?.focus?.();
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
      // Keep Tab inside the popup.
      if (e.key === 'Tab' && panel.current) {
        const items = [...panel.current.querySelectorAll<HTMLElement>('button, input, select, textarea, a[href], [tabindex="0"]')].filter((el) => !el.hidden);
        if (!items.length) return;
        const firstEl = items[0];
        const lastEl = items[items.length - 1];
        if (e.shiftKey && document.activeElement === firstEl) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault();
          firstEl.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return panel;
}

export function Sheet({ title, caption, closing, onClose, footer, children }: {
  title: string;
  caption?: string;
  closing: boolean;
  onClose: () => void;
  footer: ReactNode;
  children: ReactNode;
}) {
  const panel = useModal(onClose);
  return createPortal(
    <div className={closing ? 'closing' : ''}>
      <div className="glass" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} ref={panel}>
        <div className="hd">
          <div className="stack" style={{ gap: 4 }}>
            <p className="t-sub">{title}</p>
            {caption && <p className="t-cap muted">{caption}</p>}
          </div>
          <button type="button" className="x" onClick={onClose} aria-label="Close">
            <Icon name="close" />
          </button>
        </div>
        <div className="bd">{children}</div>
        <div className="ft">{footer}</div>
      </div>
    </div>,
    document.body,
  );
}

export function Dialog({ title, caption, closing, onClose, footer, children }: {
  title: string;
  caption?: string;
  closing: boolean;
  onClose: () => void;
  footer: ReactNode;
  children: ReactNode;
}) {
  const panel = useModal(onClose);
  return createPortal(
    <div className={closing ? 'closing' : ''}>
      <div className="glass" onClick={onClose} />
      <div className="dialog" role="dialog" aria-modal="true" aria-label={title} ref={panel}>
        <div className="hd">
          <div className="stack" style={{ gap: 4 }}>
            <p className="t-sub">{title}</p>
            {caption && <p className="t-cap muted">{caption}</p>}
          </div>
        </div>
        <div className="bd">{children}</div>
        <div className="ft">{footer}</div>
      </div>
    </div>,
    document.body,
  );
}
