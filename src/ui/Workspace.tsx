// Workspace frame: 248px sidebar plus the main column. The sidebar never moves; the main column rises in.

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { navigate, prefersReducedMotion } from '../lib/router';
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

const THEME_KEY = 'intuition-theme';
const THEMES = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System theme' },
] as const;
type ThemePreference = (typeof THEMES)[number]['value'];

export function ThemeToggle() {
  // index.html sets data-theme before first paint
  const [dark, setDark] = useState(() => typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark');
  const toggle = () => {
    const next = dark ? 'light' : 'dark';
    localStorage.setItem(THEME_KEY, next);
    document.documentElement.dataset.theme = next;
    setDark(!dark);
  };
  return (
    <button type="button" className="theme-tg" aria-label="Dark mode" aria-pressed={dark} onClick={toggle}>
      <Icon name={dark ? 'sun' : 'moon'} />
    </button>
  );
}

function readThemePreference(): ThemePreference {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'light' || saved === 'dark' ? saved : 'system';
  } catch {
    return 'system';
  }
}

function ThemeMenu() {
  const [open, setOpen] = useState(false);
  const [preference, setPreference] = useState(readThemePreference);
  const trigger = useRef<HTMLButtonElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const leaveTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(leaveTimer.current), []);

  const openMenu = () => {
    window.clearTimeout(leaveTimer.current);
    setOpen(true);
  };
  const openAndFocus = () => {
    openMenu();
    const current = THEMES.findIndex(({ value }) => value === preference);
    requestAnimationFrame(() => items.current[current]?.focus());
  };
  const choose = (value: ThemePreference) => {
    try {
      // The page's existing theme listener follows the OS when the saved choice is absent.
      if (value === 'system') localStorage.removeItem(THEME_KEY);
      else localStorage.setItem(THEME_KEY, value);
    } catch {
      // The selection can still take effect for this visit.
    }
    const systemIsDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.dataset.theme = value === 'system' ? (systemIsDark ? 'dark' : 'light') : value;
    setPreference(value);
  };

  return (
    <div
      className="sb-theme"
      onMouseEnter={openMenu}
      onMouseLeave={() => {
        window.clearTimeout(leaveTimer.current);
        leaveTimer.current = window.setTimeout(() => {
          if (!items.current.some((item) => item === document.activeElement)) setOpen(false);
        }, 250);
      }}
    >
      <button
        ref={trigger}
        type="button"
        role="menuitem"
        className="sb-theme-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={openAndFocus}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight') {
            event.preventDefault();
            openAndFocus();
          }
        }}
        autoFocus
      >
        Change theme
        <Icon name="chevron" />
      </button>
      {open && (
        <div className="sb-theme-flyout">
          <div
            className="menu sb-theme-options"
            role="menu"
            aria-label="Theme"
            onKeyDown={(event) => {
              if (event.key === 'ArrowLeft' || event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                setOpen(false);
                trigger.current?.focus();
              } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
                event.preventDefault();
                const current = items.current.findIndex((item) => item === document.activeElement);
                const step = event.key === 'ArrowDown' ? 1 : -1;
                items.current[(current + step + THEMES.length) % THEMES.length]?.focus();
              }
            }}
          >
            {THEMES.map(({ value, label }, index) => (
              <button
                key={value}
                ref={(item) => { items.current[index] = item; }}
                type="button"
                role="menuitemradio"
                aria-checked={preference === value}
                onClick={() => choose(value)}
              >
                <span className="sb-theme-check" aria-hidden="true">
                  {preference === value && <Icon name="check" />}
                </span>
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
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
      <button ref={btn} type="button" className="acct" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="tx">
          <span className="t-cap muted">Business account</span>
          <span className="t-sub">{name || 'Your business'}</span>
        </span>
        <Icon name="chevron" />
      </button>
      {open && (
        <div className="menu" role="menu" aria-label="Business account">
          <ThemeMenu />
          <hr className="rule" />
          <button type="button" role="menuitem" onClick={onSignOut}>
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
        <div className="sb-foot" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
          <a className="link t-cap sb-join-link" href="#/join">Join the founding owners list</a>
          <Logo />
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
