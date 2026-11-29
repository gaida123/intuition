// Resonance field: sand on a vibrating plate, the whole landing page is the plate. Ported from the prototype.
// Grains drift to the nodal lines of the current mode; the pointer (or a finger) scatters them.
// Colours come from CSS variables at draw time, so light and dark both work.

type Square = [number, number, number];
type Circle = { c: 1; n: number; k: number };
type Mode = Square | Circle;

export type Section = 'hero' | 's3' | 's4' | 's5' | 's6' | 's7';

export const MODES: Record<Section, Mode[]> = {
  hero: [[3, 5, -1], [2, 7, 1], [4, 7, -1], [3, 8, 1]],
  s3: [[5, 7, -1], [4, 9, 1]],
  s4: [[3, 4, -1], [2, 5, 1]],
  s5: [{ c: 1, n: 4, k: 15 }, { c: 1, n: 6, k: 19 }, { c: 1, n: 2, k: 23 }],
  s6: [[1, 6, 1], [3, 7, -1]],
  s7: [[2, 5, -1], [3, 7, 1], [4, 5, -1]],
};

// Grains by state: resting, in the passing band of light, moving fast.
const COLOURS = ['--stroke-control', '--chart-highlight', '--text-primary'];
const ALPHA = [0.4, 0.55, 0.8];
const MAX_DPR = 1.5;
const MAX_GRAINS = 14000;
const MAX_GRAINS_PHONE = 5000;

export class Field {
  cv: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null = null;
  w = 0;
  h = 0;
  N = 0;
  p = new Float32Array(0);
  v = new Float32Array(0);
  cur: Mode = MODES.hero[0];
  prev: Mode = MODES.hero[0];
  mix = 1;
  sec: Section = 'hero';
  mi = 0;
  tMode = 0;
  /** Loudness multiplier; the intro starts it high. */
  drive = 1;
  dim = 1;
  dimT = 1;
  alpha = 1;
  boost = 0;
  px = -1e4;
  py = -1e4;
  t0 = performance.now();
  last = 0;
  raf = 0;
  running = false;

  constructor(cv: HTMLCanvasElement) {
    this.cv = cv;
    this.fit(true);
  }

  fit(force = false) {
    const w = innerWidth, h = innerHeight;
    // Mobile browsers resize the viewport when the URL bar hides; ignore small height changes.
    if (!force && w === this.w && Math.abs(h - this.h) < 120) return;
    const d = Math.min(devicePixelRatio || 1, MAX_DPR);
    this.w = w;
    this.h = h;
    this.cv.width = Math.round(w * d);
    this.cv.height = Math.round(h * d);
    this.ctx = this.cv.getContext('2d');
    this.ctx?.setTransform(d, 0, 0, d, 0, 0);
    const N = Math.min(w < 860 ? MAX_GRAINS_PHONE : MAX_GRAINS, Math.round((w * h) / 80));
    if (N !== this.N) {
      this.N = N;
      this.p = new Float32Array(N * 2);
      this.v = new Float32Array(N * 2);
      this.scatter();
    }
  }

  scatter() {
    for (let i = 0; i < this.N; i++) {
      this.p[2 * i] = Math.random() * this.w;
      this.p[2 * i + 1] = Math.random() * this.h;
      this.v[2 * i] = this.v[2 * i + 1] = 0;
    }
  }

  /** Plate displacement for one mode: square-plate Chladni modes, or a circular plate (Bessel J_n, far-field form). */
  ps(M: Mode, x: number, y: number) {
    const { w, h } = this;
    if (!Array.isArray(M)) {
      const R = Math.max(w, h) * 0.5, dx = (x - w / 2) / R, dy = (y - h / 2) / R, r = Math.hypot(dx, dy) + 1e-4, th = Math.atan2(dy, dx), kr = M.k * r;
      return (Math.cos(kr - (M.n * Math.PI) / 2 - Math.PI / 4) / Math.sqrt(1 + kr * 0.35)) * Math.cos(M.n * th) * 1.6;
    }
    const S = Math.max(w, h), u = ((x - (w - S) / 2) / S) * Math.PI, v = ((y - (h - S) / 2) / S) * Math.PI, [n, m, s] = M;
    return Math.cos(n * u) * Math.cos(m * v) + s * Math.cos(m * u) * Math.cos(n * v);
  }

  psi(x: number, y: number) {
    return this.mix >= 1 ? this.ps(this.cur, x, y) : this.ps(this.prev, x, y) * (1 - this.mix) + this.ps(this.cur, x, y) * this.mix;
  }

  setSec(sec: Section) {
    if (sec === this.sec) return;
    this.sec = sec;
    this.mi = 0;
    this.go(MODES[sec][0]);
  }

  go(M: Mode) {
    this.prev = this.cur;
    this.cur = M;
    this.mix = 0;
    this.tMode = 0;
    this.boost = 1;
  }

  step(dt: number) {
    const { p, v, N, w, h } = this, e = 1.5;
    this.tMode += dt;
    if (this.mix < 1) this.mix = Math.min(1, this.mix + dt / 1.4);
    const L = MODES[this.sec];
    if (L.length > 1 && this.tMode > 6.5) {
      this.mi = (this.mi + 1) % L.length;
      this.go(L[this.mi]);
    }
    this.boost *= Math.pow(0.35, dt);
    // The tone: a steady hum with a soft beat on top, louder while the frequency glides to a new mode.
    const T = (performance.now() - this.t0) / 1000, beat = Math.pow(Math.max(0, Math.sin(T * Math.PI * 1.25)), 6);
    const drive = (0.32 + 0.5 * beat + 1.3 * this.boost) * this.drive;
    const K = 2.6 * drive, G = 0.9 * Math.min(1, drive * 1.4) * 14, px = this.px, py = this.py;
    for (let i = 0; i < N; i++) {
      const j = 2 * i;
      let x = p[j], y = p[j + 1];
      const a = this.psi(x, y), a2 = a * a, gx = (this.psi(x + e, y) ** 2 - a2) / e, gy = (this.psi(x, y + e) ** 2 - a2) / e;
      // Grains are thrown where the plate moves, and drift to the still nodal lines.
      const amp = Math.abs(a);
      let vx = v[j] * 0.82 - gx * G + (Math.random() - 0.5) * K * amp;
      let vy = v[j + 1] * 0.82 - gy * G + (Math.random() - 0.5) * K * amp;
      // Touch: grains near the pointer are pushed out and shaken.
      const dx = x - px, dy = y - py, d2 = dx * dx + dy * dy;
      if (d2 < 6400) {
        const f = (1 - d2 / 6400) * 1.6 / (Math.sqrt(d2) + 1);
        vx += dx * f + (Math.random() - 0.5) * 3;
        vy += dy * f + (Math.random() - 0.5) * 3;
      }
      x += vx;
      y += vy;
      if (x < 0) { x = -x; vx = -vx; } else if (x > w) { x = 2 * w - x; vx = -vx; }
      if (y < 0) { y = -y; vy = -vy; } else if (y > h) { y = 2 * h - y; vy = -vy; }
      p[j] = x; p[j + 1] = y; v[j] = vx; v[j + 1] = vy;
    }
  }

  draw() {
    const c = this.ctx;
    if (!c) return;
    const { p, v, N, w, h } = this;
    c.clearRect(0, 0, w, h);
    const T = (performance.now() - this.t0) / 1000;
    // A slow band of light passing over the sand.
    const lx = w * (0.5 + 0.55 * Math.sin(T * 0.13)), ly = h * (0.5 + 0.45 * Math.cos(T * 0.09)), LR = Math.max(w, h) * 0.7;
    const buckets: number[][] = [[], [], []];
    for (let i = 0; i < N; i++) {
      const j = 2 * i, x = p[j], y = p[j + 1], sp = Math.abs(v[j]) + Math.abs(v[j + 1]);
      const ld = 1 - Math.min(1, Math.hypot(x - lx, y - ly) / LR);
      buckets[sp > 1.2 ? 2 : ld > 0.55 ? 1 : 0].push(x, y);
    }
    const css = getComputedStyle(document.documentElement);
    const q = w < 860 ? 1.2 : 1.4, al = this.alpha * this.dim;
    for (let b = 0; b < 3; b++) {
      const B = buckets[b];
      c.fillStyle = css.getPropertyValue(COLOURS[b]).trim() || 'currentColor';
      c.globalAlpha = ALPHA[b] * al;
      for (let k = 0; k < B.length; k += 2) c.fillRect(B[k], B[k + 1], q, q);
    }
    c.globalAlpha = 1;
  }

  /** Static frame: let the sand find the current pattern without animating. Used for reduced motion. */
  settle() {
    this.mix = 1;
    this.boost = 0;
    this.dim = this.dimT;
    const d = this.drive;
    this.drive = 0.6;
    for (let k = 0; k < 160; k++) this.step(1 / 60);
    this.drive = d;
    this.v.fill(0);
    this.draw();
  }

  private loop = (n: number) => {
    if (!this.running) return;
    const dt = Math.min(0.05, (n - this.last) / 1000);
    this.last = n;
    this.fit();
    this.dim += (this.dimT - this.dim) * Math.min(1, dt * 4);
    this.step(dt);
    this.draw();
    this.raf = requestAnimationFrame(this.loop);
  };

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }
}
