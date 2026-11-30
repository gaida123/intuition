// Resonance field: sand on a vibrating plate. Ported from the prototype.
// Grains drift to the nodal lines of the current mode; the pointer (or a finger) scatters them.
// By default the plate is the whole viewport and colours come from CSS variables at draw time, so light and dark
// both work. Pass a host element to size the plate to that element instead (the start screens' brand panel), and a
// fixed palette to draw in set colours.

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

export interface FieldOptions {
  /** Size the plate to this element (with a ResizeObserver). Default: the viewport. */
  host?: HTMLElement;
  /** Fixed colours and alphas for resting, lit and fast grains. Default: theme colours from CSS variables. */
  palette?: { colours: [string, string, string]; alpha: [number, number, number] };
  maxDpr?: number;
  maxGrains?: number;
  maxGrainsPhone?: number;
  /** Grain size in px. Default: 1.4, or 1.2 when the plate is under 860px wide. */
  grain?: number;
  /**
   * How the pointer meets the sand. 'scatter' (the landing): grains near it are pushed out and shaken.
   * 'body': the pointer is a solid fingertip moving through the sand: grains cannot sit inside it, are knocked
   * aside with its velocity (inelastic contact with surface friction), and the air it drags pulls nearby grains
   * into a wake. A resting pointer exerts no force; friction and the plate then settle the sand back.
   */
  touch?: 'scatter' | 'body';
}

/** Fingertip contact for touch: 'body'. Lengths in px, velocities in px per step. */
const BODY_R = 17;        // radius of the fingertip
const WAKE_R = 90;        // reach of the air it drags
const RESTITUTION = 0.25; // grains keep a quarter of their speed into the finger as bounce
const FRICTION = 0.35;    // share of sliding speed along the finger's surface lost to friction
const DRAG = 0.22;        // how strongly the wake pulls grains toward the finger's velocity
const MAX_PV = 40;        // fastest the finger is taken to move, per step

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
  /** Pointer velocity (px per step), measured from its movement; used by touch: 'body'. */
  private pvx = 0;
  private pvy = 0;
  private lpx = -1e4;
  private lpy = -1e4;
  t0 = performance.now();
  last = 0;
  raf = 0;
  running = false;
  opts: FieldOptions;
  private ro: ResizeObserver | null = null;

  constructor(cv: HTMLCanvasElement, opts: FieldOptions = {}) {
    this.cv = cv;
    this.opts = opts;
    this.fit(true);
    if (opts.host) {
      // Follow the host's size. A paused plate (reduced motion, hidden tab) is settled again so it never shows stretched.
      this.ro = new ResizeObserver(() => {
        if (this.fit() && !this.running) this.settle();
      });
      this.ro.observe(opts.host);
    }
  }

  /** Resize to the host or viewport. Returns true when the size changed. */
  fit(force = false): boolean {
    const host = this.opts.host;
    const w = host ? host.clientWidth : innerWidth, h = host ? host.clientHeight : innerHeight;
    // Mobile browsers resize the viewport when the URL bar hides; ignore small height changes.
    if (!force && w === this.w && (host ? h === this.h : Math.abs(h - this.h) < 120)) return false;
    const d = Math.min(devicePixelRatio || 1, this.opts.maxDpr ?? MAX_DPR);
    this.w = w;
    this.h = h;
    this.cv.width = Math.round(w * d);
    this.cv.height = Math.round(h * d);
    this.ctx = this.cv.getContext('2d');
    this.ctx?.setTransform(d, 0, 0, d, 0, 0);
    const cap = w < 860 ? (this.opts.maxGrainsPhone ?? MAX_GRAINS_PHONE) : (this.opts.maxGrains ?? MAX_GRAINS);
    const N = Math.min(cap, Math.round((w * h) / 80));
    if (N !== this.N) {
      this.N = N;
      this.p = new Float32Array(N * 2);
      this.v = new Float32Array(N * 2);
      this.scatter();
    }
    return true;
  }

  /** Pointer position from client coordinates, relative to the host. */
  pointAt(clientX: number, clientY: number) {
    const r = this.opts.host?.getBoundingClientRect();
    this.px = clientX - (r?.left ?? 0);
    this.py = clientY - (r?.top ?? 0);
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
    if (this.grid) return this.sampleGrid(x, y);
    return this.mix >= 1 ? this.ps(this.cur, x, y) : this.ps(this.prev, x, y) * (1 - this.mix) + this.ps(this.cur, x, y) * this.mix;
  }

  /** While settling the plate holds one mode, so its shape is sampled once onto a grid and interpolated. */
  private grid: { a: Float32Array; cols: number; rows: number } | null = null;
  private static readonly CELL = 2;

  private buildGrid() {
    const c = Field.CELL, cols = Math.ceil(this.w / c) + 3, rows = Math.ceil(this.h / c) + 3;
    const a = new Float32Array(cols * rows);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) a[j * cols + i] = this.ps(this.cur, (i - 1) * c, (j - 1) * c);
    this.grid = { a, cols, rows };
  }

  private sampleGrid(x: number, y: number) {
    const g = this.grid!, c = Field.CELL;
    const fx = Math.min(Math.max(x / c + 1, 0), g.cols - 1.001), fy = Math.min(Math.max(y / c + 1, 0), g.rows - 1.001);
    const i = fx | 0, j = fy | 0, tx = fx - i, ty = fy - j, k = j * g.cols + i, a = g.a;
    const top = a[k] + (a[k + 1] - a[k]) * tx, bottom = a[k + g.cols] + (a[k + g.cols + 1] - a[k + g.cols]) * tx;
    return top + (bottom - top) * ty;
  }

  setSec(sec: Section) {
    if (sec === this.sec) return;
    this.sec = sec;
    this.mi = 0;
    this.go(MODES[sec][0]);
  }

  /** Travel to one mode of a section's list; the cycle then carries on from there. */
  play(sec: Section, index: number) {
    if (sec === this.sec && index === this.mi) return;
    this.sec = sec;
    this.mi = index;
    this.go(MODES[sec][index]);
  }

  /** Start on a mode with no travel (pair with settle() for an already formed first frame). */
  jumpTo(sec: Section, index: number) {
    this.sec = sec;
    this.mi = index;
    this.cur = this.prev = MODES[sec][index];
    this.mix = 1;
    this.tMode = 0;
    this.boost = 0;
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
    const body = this.opts.touch === 'body';
    // The finger's velocity this step, smoothed over a couple of steps so a jittery mouse reads as one motion.
    if (px > -1e3 && this.lpx > -1e3) {
      const clamp = (n: number) => Math.max(-MAX_PV, Math.min(MAX_PV, n));
      this.pvx = this.pvx * 0.5 + clamp(px - this.lpx) * 0.5;
      this.pvy = this.pvy * 0.5 + clamp(py - this.lpy) * 0.5;
    } else {
      this.pvx = this.pvy = 0;
    }
    this.lpx = px;
    this.lpy = py;
    const pvx = this.pvx, pvy = this.pvy;
    for (let i = 0; i < N; i++) {
      const j = 2 * i;
      let x = p[j], y = p[j + 1];
      const a = this.psi(x, y), a2 = a * a, gx = (this.psi(x + e, y) ** 2 - a2) / e, gy = (this.psi(x, y + e) ** 2 - a2) / e;
      // Grains are thrown where the plate moves, and drift to the still nodal lines.
      const amp = Math.abs(a);
      let vx = v[j] * 0.82 - gx * G + (Math.random() - 0.5) * K * amp;
      let vy = v[j + 1] * 0.82 - gy * G + (Math.random() - 0.5) * K * amp;
      const dx = x - px, dy = y - py, d2 = dx * dx + dy * dy;
      if (body) {
        if (d2 < WAKE_R * WAKE_R) {
          const d = Math.sqrt(d2) + 1e-6, nx = dx / d, ny = dy / d;
          if (d < BODY_R) {
            // Contact: the grain is moved to the finger's surface, and its velocity relative to the finger loses
            // the part heading into it (bouncing back with some restitution) and some of its sliding speed.
            x = px + nx * BODY_R;
            y = py + ny * BODY_R;
            const rvx = vx - pvx, rvy = vy - pvy, vn = rvx * nx + rvy * ny;
            if (vn < 0) {
              vx -= (1 + RESTITUTION) * vn * nx;
              vy -= (1 + RESTITUTION) * vn * ny;
            }
            const vt = (vx - pvx) * -ny + (vy - pvy) * nx;
            vx -= FRICTION * vt * -ny;
            vy -= FRICTION * vt * nx;
          } else {
            // Wake: the air the finger drags pulls grains toward its velocity, fading with distance.
            const k = 1 - (d - BODY_R) / (WAKE_R - BODY_R), c = DRAG * k * k;
            vx += (pvx - vx) * c;
            vy += (pvy - vy) * c;
          }
        }
      } else if (d2 < 6400) {
        // Touch (landing): grains near the pointer are pushed out and shaken.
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
    const pal = this.opts.palette;
    // Read from the canvas so a scoped theme (the always-dark landing) applies.
    const css = pal ? null : getComputedStyle(this.cv);
    const q = this.opts.grain ?? (w < 860 ? 1.2 : 1.4), al = this.alpha * this.dim;
    for (let b = 0; b < 3; b++) {
      const B = buckets[b];
      c.fillStyle = pal ? pal.colours[b] : css!.getPropertyValue(COLOURS[b]).trim() || 'currentColor';
      c.globalAlpha = (pal ? pal.alpha[b] : ALPHA[b]) * al;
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
    // Most of the travel on the sampled plate (fast), then the last steps on the exact plate to sharpen the lines.
    this.buildGrid();
    for (let k = 0; k < 120; k++) this.step(1 / 60);
    this.grid = null;
    for (let k = 0; k < 40; k++) this.step(1 / 60);
    this.drive = d;
    // Settling is not playing time: the next pattern change is a full cycle away.
    this.tMode = 0;
    this.v.fill(0);
    this.draw();
  }

  private loop = (n: number) => {
    if (!this.running) return;
    const dt = Math.min(0.05, (n - this.last) / 1000);
    this.last = n;
    if (!this.opts.host) this.fit();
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

  destroy() {
    this.stop();
    this.ro?.disconnect();
    this.ro = null;
  }
}
