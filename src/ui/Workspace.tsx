// Workspace frame: 248px sidebar plus the main column. The sidebar never moves; the main column rises in.

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { navigate, prefersReducedMotion } from '../lib/router';
import { switchTheme, useTheme } from '../lib/theme';
import { useClaim } from '../lib/store';
import { Icon, Logo, type IconName } from './icons';

export type NavKey = 'dashboard' | 'costs' | 'lost-income' | 'payments' | 'package' | 'details';

const NAV: { key: NavKey; label: string; icon: IconName }[] = [
  { key: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  { key: 'costs', label: 'Costs and receipts', icon: 'receipts' },
  { key: 'lost-income', label: 'Lost income', icon: 'lost' },
  { key: 'payments', label: 'Payments', icon: 'payments' },
  { key: 'package', label: 'Claim package', icon: 'folder' },
  { key: 'details', label: 'Claim details', icon: 'shield' },
];

/** The light and dark toggle beside the sidebar logo. The new theme grows out of the button (lib/theme.ts). */
function ThemeToggle({ email }: { email: string }) {
  const theme = useTheme();
  const [said, setSaid] = useState('');
  const dark = theme === 'dark';
  return (
    <>
      <button
        type="button"
        className="theme-tg"
        aria-label="Dark mode"
        aria-pressed={dark}
        title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const next = dark ? 'light' : 'dark';
          switchTheme(next, { x: r.left + r.width / 2, y: r.top + r.height / 2 }, email);
          setSaid(next === 'dark' ? 'Dark mode on' : 'Light mode on');
        }}
      >
        <Icon name={dark ? 'sun' : 'moon'} />
      </button>
      <p className="sr-only" role="status" aria-live="polite">
        {said}
      </p>
    </>
  );
}

function BusinessMenu({ name, onSignOut }: { name: string; onSignOut: () => void }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        btn.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return (
    <div className="acctw" ref={wrap}>
      <button ref={btn} type="button" className="acct" aria-expanded={open} aria-controls="business-menu" onClick={() => setOpen((o) => !o)}>
        <span className="tx">
          <span className="t-cap muted">Business account</span>
          <span className="t-sub">{name || 'Your business'}</span>
        </span>
        <Icon name="chevron" />
      </button>
      {open && (
        <div className="menu" id="business-menu">
          <button type="button" onClick={onSignOut} autoFocus>
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

export function Workspace({ active, routeKey, children }: { active: NavKey; routeKey: string; children: ReactNode }) {
  const { claim, totals, setSession, session } = useClaim();
  const [animate] = useState(() => !prefersReducedMotion());
  const signOut = () => {
    setSession({ ...session, signedIn: false });
    navigate('sign-in');
  };
  return (
    <div className="ws">
      <aside className="sidebar">
        <BusinessMenu name={claim.business.name} onSignOut={signOut} />
        <nav className="nav" aria-label="Claim">
          {NAV.map((n) => {
            const href = n.key === 'package' && claim.sentOn ? 'tracking' : n.key;
            return (
              <a
                key={n.key}
                href={`#/${href}`}
                aria-current={n.key === active ? 'page' : undefined}
              >
                <Icon name={n.icon} />
                <span>{n.label}</span>
                {n.key === 'costs' && totals.receiptsToReview > 0 && (
                  <em className="badge" aria-label={`${totals.receiptsToReview} to review`}>
                    {totals.receiptsToReview}
                  </em>
                )}
              </a>
            );
          })}
        </nav>
        <div className="sb-foot">
          <Logo />
          <ThemeToggle email={claim.owner.email} />
        </div>
      </aside>
      <main className={`main ${animate ? 'enter-rise' : ''}`} key={routeKey}>
        {children}
      </main>
    </div>
  );
}

/** Counts a figure up once on arrival (600ms, cubic ease out). Later changes show instantly. */
export function useCountUp(target: number): number {
  const [value, setValue] = useState(() => (prefersReducedMotion() ? target : 0));
  const done = useRef(prefersReducedMotion());
  useEffect(() => {
    if (done.current) {
      setValue(target);
      return;
    }
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / 600);
      const e = 1 - Math.pow(1 - k, 3);
      setValue(Math.round(target * e));
      if (k < 1) raf = requestAnimationFrame(tick);
      else done.current = true;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return value;
}
