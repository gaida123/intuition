// Shared frame for Create account, Sign in and Check your email (handoff/prd-two.md).
// Left: the live black sand panel, the same plate as the landing's circular section, with no copy. The pointer moves
// through it like a fingertip (see touch: 'body' in field.ts). It stays mounted across
// the three routes, so moving between them sends the sand to a new pattern instead of resetting it.

import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { prefersReducedMotion } from '../lib/router';
import { Field } from '../screens/landing/field';
import { Logo } from './icons';
import { ThemeToggle } from './ThemeToggle';

export type AuthRoute = 'create' | 'sign-in' | 'check-email' | 'join';

/** Which mode of the circular plate (MODES.s5) each screen plays: n:4, n:6, n:2. */
const MODE_INDEX: Record<AuthRoute, number> = { create: 0, 'sign-in': 1, 'check-email': 2, join: 0 };

/** Silver at rest, Mist in the band of light, paper when moving fast. Fixed: the panel is black in both themes. */
const PANEL_PALETTE = { colours: ['#a7acaf', '#d8e8ec', '#f2f2ee'] as [string, string, string], alpha: [0.55, 0.75, 0.95] as [number, number, number] };

/** Below this width (app.css hides the panel at 860px) the panel is hidden and the sand must not run. */
const PANEL_QUERY = '(min-width: 861px)';

function SandPanel({ route }: { route: AuthRoute }) {
  const host = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const field = useRef<Field | null>(null);
  const firstRoute = useRef(route);

  // Before the first paint: start already formed on this screen's mode (no opening shimmer), then run the loop
  // only while the panel is visible, the tab is showing and motion is allowed.
  useLayoutEffect(() => {
    const f = new Field(cv.current!, {
      host: host.current!,
      palette: PANEL_PALETTE,
      maxDpr: 2,
      maxGrains: 18000,
      maxGrainsPhone: 18000,
      // The panel only shows on wide screens, so always the desktop grain.
      grain: 1.4,
      // Hovering moves through the sand like a fingertip (owner's request, overriding "no pointer play").
      touch: 'body',
    });
    field.current = f;
    f.jumpTo('s5', MODE_INDEX[firstRoute.current]);
    f.settle();

    const still = prefersReducedMotion();
    const wide = window.matchMedia(PANEL_QUERY);
    const sync = () => {
      if (still || document.hidden || !wide.matches) f.stop();
      else f.start();
    };
    wide.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    sync();
    // The pointer, relative to the panel. Leaving the panel lifts the finger off the sand.
    const el = host.current!;
    const move = (e: PointerEvent) => f.pointAt(e.clientX, e.clientY);
    const away = () => {
      f.px = f.py = -1e4;
    };
    el.addEventListener('pointermove', move, { passive: true });
    el.addEventListener('pointerdown', move, { passive: true });
    el.addEventListener('pointerleave', away);
    el.addEventListener('pointercancel', away);
    return () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerdown', move);
      el.removeEventListener('pointerleave', away);
      el.removeEventListener('pointercancel', away);
      wide.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
      f.destroy();
      field.current = null;
    };
  }, []);

  // A new screen sends the sand to its pattern. With the loop paused (reduced motion, hidden), show it settled.
  useEffect(() => {
    const f = field.current;
    if (!f) return;
    f.play('s5', MODE_INDEX[route]);
    if (!f.running) f.settle();
  }, [route]);

  return (
    <div className="art" ref={host} aria-hidden="true">
      <canvas ref={cv} className="sand" aria-hidden="true" />
    </div>
  );
}

export function AuthLayout({ route, children }: { route: AuthRoute; children: ReactNode }) {
  return (
    <div className="auth">
      <SandPanel route={route} />
      <div className="side-form">
        <div className="top">
          <Logo homeLink />
          <ThemeToggle />
        </div>
        <div className="form enter-rise" key={route}>
          {children}
        </div>
      </div>
    </div>
  );
}
