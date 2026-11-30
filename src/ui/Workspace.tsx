// Workspace frame: 248px sidebar plus the main column. The sidebar never moves; the main column rises in.

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { navigate, prefersReducedMotion } from '../lib/router';
import { useClaim } from '../lib/store';
import { currentPreference, resolve, revealing, switchTheme, type Preference } from '../lib/theme';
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

const THEMES: { value: Preference; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System theme' },
];

/** "Change theme" with a submenu: Light, Dark, System theme, a tick on the current one (like Figma's account menu).
 *  Picking one reveals the new theme from that row: dark grows out, light closes back in (lib/theme.ts). */
function ThemeMenu({ email }: { email: string }) {
  const [open, setOpen] = useState(false);
  const [pref, setPref] = useState<Preference>(currentPreference);
  const [said, setSaid] = useState('');
  const row = useRef<HTMLButtonElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  // Leaving by mouse closes after a short grace period (so a diagonal move into the submenu doesn't close it),
  // and never mid-reveal, when the transition layer covers the page and hover can't be trusted.
  const leaveTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(leaveTimer.current), []);
  const enter = () => {
    window.clearTimeout(leaveTimer.current);
    setOpen(true);
  };
  const leave = () => {
    window.clearTimeout(leaveTimer.current);
    // The reveal's transition layer fires mouse-outs of its own; those never close the submenu.
    if (revealing()) return;
    leaveTimer.current = window.setTimeout(() => {
      if (!revealing()) setOpen(false);
    }, 250);
  };
  const focusAt = (i: number) => items.current[(i + THEMES.length) % THEMES.length]?.focus();
  const openAndFocus = () => {
    setOpen(true);
    // After the submenu renders: focus the current choice.
    requestAnimationFrame(() => focusAt(Math.max(0, THEMES.findIndex((t) => t.value === currentPreference()))));
  };
  const close = () => {
    setOpen(false);
    row.current?.focus();
  };
  const choose = (value: Preference, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    setPref(value);
    switchTheme(resolve(value), { x: r.left + r.width / 2, y: r.top + r.height / 2 }, email, value);
    setSaid(value === 'system' ? 'Following your system theme' : value === 'dark' ? 'Dark mode on' : 'Light mode on');
  };
  return (
    <div className="mi-w" onMouseEnter={enter} onMouseLeave={leave}>
      <button
        ref={row}
        type="button"
        role="menuitem"
        className="mi"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => (open ? setOpen(false) : openAndFocus())}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            openAndFocus();
          }
        }}
      >
        <span>Change theme</span>
        <span className="chev-r" aria-hidden="true">
          <Icon name="chevron" />
        </span>
      </button>
      {open && (
        <div className="sub-w">
          <div
            className="menu sub"
            role="menu"
            aria-label="Theme"
            onKeyDown={(e) => {
              const i = items.current.findIndex((el) => el === document.activeElement);
              if (e.key === 'ArrowDown') { e.preventDefault(); focusAt(i + 1); }
              if (e.key === 'ArrowUp') { e.preventDefault(); focusAt(i - 1); }
              if (e.key === 'ArrowLeft' || e.key === 'Escape') {
                // Close only the submenu; the account menu stays open.
                e.preventDefault();
                e.stopPropagation();
                close();
              }
            }}
          >
            {THEMES.map((t, i) => (
              <button
                key={t.value}
                ref={(el) => {
                  items.current[i] = el;
                }}
                type="button"
                role="menuitemradio"
                aria-checked={pref === t.value}
                className="mi"
                onClick={(e) => choose(t.value, e.currentTarget)}
              >
                <span className="tick" aria-hidden="true">{pref === t.value && <Icon name="check" />}</span>
                <span className="grow">{t.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      <p className="sr-only" role="status" aria-live="polite">
        {said}
      </p>
    </div>
  );
}

function BusinessMenu({ name, email, onSignOut }: { name: string; email: string; onSignOut: () => void }) {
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
      <button ref={btn} type="button" className="acct" aria-haspopup="menu" aria-expanded={open} aria-controls="business-menu" onClick={() => setOpen((o) => !o)}>
        <span className="tx">
          <span className="t-cap muted">Business account</span>
          <span className="t-sub">{name || 'Your business'}</span>
        </span>
        <Icon name="chevron" />
      </button>
      {open && (
        <div className="menu" id="business-menu" role="menu" aria-label="Business account">
          <ThemeMenu email={email} />
          <hr className="rule" />
          <button type="button" role="menuitem" className="mi" onClick={onSignOut}>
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
        <BusinessMenu name={claim.business.name} email={claim.owner.email} onSignOut={signOut} />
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
