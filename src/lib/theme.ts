// Light and dark mode (handoff/theme-switch/PRD.md).
// index.html applies the theme before first paint: the saved choice (Light, Dark or System theme), else dark.
// A press on the toggle reveals dark as a circle growing from the button, and light as the dark closing back into
// it, with a ring of halftone blue dots riding the circle's edge. Anything else (restore on load, OS change, sign-in) switches instantly.

import { useSyncExternalStore } from 'react';
import { prefersReducedMotion } from './router';

export type Theme = 'light' | 'dark';
/** What the owner picked. 'system' follows the computer's setting, live. Nothing picked yet means dark. */
export type Preference = Theme | 'system';

const DEVICE_KEY = 'intuition-theme';
const accountKey = (email: string) => `intuition-theme:${email.trim().toLowerCase()}`;

const DURATION = 500;
const RING = 40;
const DOT = 2;
const PITCH = 4;
const FADE_IN = 60;

export function currentTheme(): Theme {
  return typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme;
}

const isPreference = (v: unknown): v is Preference => v === 'light' || v === 'dark' || v === 'system';

export function currentPreference(): Preference {
  try {
    const v = localStorage.getItem(DEVICE_KEY);
    return isPreference(v) ? v : 'dark';
  } catch {
    return 'dark';
  }
}

/** The theme a preference shows right now. */
export function resolve(pref: Preference): Theme {
  if (pref !== 'system') return pref;
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function save(pref: Preference, email?: string) {
  try {
    localStorage.setItem(DEVICE_KEY, pref);
    if (email) localStorage.setItem(accountKey(email), pref);
  } catch {
    // Storage blocked: the theme still applies for this visit.
  }
}

/** On sign-in: bring back the theme this account chose, instantly. Keeps the device's theme if the account never chose. */
export function applyAccountTheme(email: string) {
  try {
    const t = localStorage.getItem(accountKey(email));
    if (isPreference(t)) {
      localStorage.setItem(DEVICE_KEY, t);
      apply(resolve(t));
    }
  } catch {
    // Ignore: the device theme stays.
  }
}

/** React to data-theme changes from anywhere (the control, the OS listener in index.html, sign-in). */
export function useTheme(): Theme {
  return useSyncExternalStore(
    (notify) => {
      const mo = new MutationObserver(notify);
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
      return () => mo.disconnect();
    },
    currentTheme,
    () => 'light',
  );
}

// cubic-bezier(0.55, 0, 0.75, 0.1): ease-in. Slow for the first ~150ms, then speeds up and leaves the screen.
const P1X = 0.55, P1Y = 0, P2X = 0.75, P2Y = 0.1;
function bezier(t: number, a: number, b: number) {
  const u = 1 - t;
  return 3 * u * u * t * a + 3 * u * t * t * b + t * t * t;
}
export function easeIn(x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  let lo = 0, hi = 1, t = x;
  for (let i = 0; i < 24; i++) {
    t = (lo + hi) / 2;
    if (bezier(t, P1X, P2X) < x) lo = t;
    else hi = t;
  }
  return bezier(t, P1Y, P2Y);
}

type VT = { ready: Promise<void>; finished: Promise<void>; skipTransition: () => void };
let active: VT | null = null;

/** True while a reveal is playing. The transition layer covers the page then, so hover can't be trusted. */
export function revealing(): boolean {
  return active !== null;
}

/**
 * Switch theme from a press at (x, y). Reveals the new theme through a growing circle where View Transitions exist
 * and motion is allowed; otherwise switches instantly.
 */
export function switchTheme(next: Theme, origin: { x: number; y: number }, email?: string, pref: Preference = next) {
  save(pref, email);
  // A second press during a reveal: finish the current one at once, then start again from the new press.
  if (active) {
    active.skipTransition();
    active = null;
  }
  if (next === currentTheme()) return;
  const doc = document as Document & { startViewTransition?: (cb: () => void) => VT };
  if (!doc.startViewTransition || prefersReducedMotion()) {
    apply(next);
    return;
  }

  const { innerWidth: w, innerHeight: h } = window;
  // The circle reaches past the far corner by the ring's width, so the edge is fully off screen at the open end.
  const end = Math.hypot(Math.max(origin.x, w - origin.x), Math.max(origin.y, h - origin.y)) + RING;
  // Dark grows out of the button. Going back to light plays it in reverse: the dark closes in from the outside
  // and shrinks back into the button, the old screen on top of the new one.
  const closing = next === 'light';
  const root = document.documentElement;
  root.classList.toggle('theme-closing', closing);
  let ring: HTMLCanvasElement | null = null;
  let clipAnim: Animation | null = null;

  const vt = doc.startViewTransition(() => {
    apply(next);
    ring = makeRing(w, h);
    document.body.appendChild(ring);
  });
  active = vt;

  const at = `at ${origin.x}px ${origin.y}px`;
  vt.ready
    .then(() => {
      const clip = (clipAnim = closing
        ? // Mirror of the opening curve: quick from the edges, slowing as it lands on the button.
          root.animate(
            { clipPath: [`circle(${end}px ${at})`, `circle(0px ${at})`] },
            { duration: DURATION, easing: `cubic-bezier(${1 - P2X}, ${1 - P2Y}, ${1 - P1X}, ${1 - P1Y})`, pseudoElement: '::view-transition-old(root)', fill: 'both' },
          )
        : root.animate(
            { clipPath: [`circle(0px ${at})`, `circle(${end}px ${at})`] },
            { duration: DURATION, easing: `cubic-bezier(${P1X}, ${P1Y}, ${P2X}, ${P2Y})`, pseudoElement: '::view-transition-new(root)', fill: 'both' },
          ));
      // The ring reads the clip animation's own clock, so it always rides the circle's edge.
      const tick = () => {
        if (!ring?.isConnected) return;
        const k = Math.min(1, Number(clip.currentTime ?? 0) / DURATION);
        const ms = k * DURATION;
        const r = end * easeIn(closing ? 1 - k : k);
        // Opening: the ring fades in at the button. Closing: it fades out as it lands on the button.
        const alpha = closing ? Math.min(1, (DURATION - ms) / FADE_IN) : Math.min(1, ms / FADE_IN);
        drawRing(ring, origin.x, origin.y, r, alpha);
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    })
    .catch(() => undefined);

  vt.finished.finally(() => {
    (ring as HTMLCanvasElement | null)?.remove();
    // A filling animation would otherwise outlive this reveal and clip the next one's snapshot.
    (clipAnim as Animation | null)?.cancel();
    if (active === vt) {
      active = null;
      root.classList.remove('theme-closing');
    }
  });
}

export function makeRing(w: number, h: number): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  const d = Math.min(devicePixelRatio || 1, 2);
  cv.width = Math.round(w * d);
  cv.height = Math.round(h * d);
  cv.className = 'theme-ring';
  cv.setAttribute('aria-hidden', 'true');
  cv.getContext('2d')?.setTransform(d, 0, 0, d, 0, 0);
  return cv;
}

// Focus blue in the middle of the band, glowing out to Mist at both sides. The same in both directions.
const BLUE = [0x14, 0x63, 0x81];
const MIST = [0xd8, 0xe8, 0xec];
const SHADES = 6;
const FILLS = Array.from({ length: SHADES }, (_, i) => {
  const k = i / (SHADES - 1); // 0 = Mist edge, 1 = blue core
  const c = MIST.map((m, j) => Math.round(m + (BLUE[j] - m) * k));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
});

/** A 40px ring of square halftone dots just inside radius r: 2px dots on a 4px screen, shrinking toward both sides. */
export function drawRing(cv: HTMLCanvasElement, cx: number, cy: number, r: number, alpha: number) {
  const c = cv.getContext('2d');
  if (!c) return;
  const w = cv.width / Math.min(devicePixelRatio || 1, 2), h = cv.height / Math.min(devicePixelRatio || 1, 2);
  c.clearRect(0, 0, w, h);
  if (r <= 0) return;
  c.globalAlpha = alpha;
  const inner = Math.max(0, r - RING);
  const buckets: number[][] = Array.from({ length: SHADES }, () => []);
  const y0 = Math.max(0, Math.floor((cy - r) / PITCH) * PITCH), y1 = Math.min(h, cy + r);
  for (let y = y0; y <= y1; y += PITCH) {
    const dy = y - cy;
    if (Math.abs(dy) > r) continue;
    const xo = Math.sqrt(r * r - dy * dy), xi = Math.abs(dy) < inner ? Math.sqrt(inner * inner - dy * dy) : 0;
    for (const [a, b] of [[cx - xo, cx - xi], [cx + xi, cx + xo]]) {
      const from = Math.max(0, Math.ceil(a / PITCH) * PITCH), to = Math.min(w, b);
      for (let x = from; x <= to; x += PITCH) {
        const u = (r - Math.hypot(x - cx, y - cy)) / RING; // 0 at the edge, 1 at the inner side
        if (u < 0 || u > 1) continue;
        const p = Math.sin(Math.PI * u); // 1 in the middle of the band, 0 at both sides
        const s = DOT * p;
        if (s < 0.4) continue;
        buckets[Math.min(SHADES - 1, Math.round(p * (SHADES - 1)))].push(x - s / 2, y - s / 2, s);
      }
    }
  }
  for (let b = 0; b < SHADES; b++) {
    const B = buckets[b];
    if (!B.length) continue;
    c.fillStyle = FILLS[b];
    for (let k = 0; k < B.length; k += 3) c.fillRect(B[k], B[k + 1], B[k + 2], B[k + 2]);
  }
  c.globalAlpha = 1;
}
