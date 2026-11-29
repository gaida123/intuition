// The product screens in "how it works" act themselves out: a fake cursor types, taps and confirms.
// Each script resets its panel first, so it can loop. Returns a cancel function that clears every timer.

type Step = [number, () => void];
interface Cursor { to: (el: Element | null | undefined, ax?: number, ay?: number) => void; tap: () => void }

const q = (f: HTMLElement, s: string) => f.querySelector<HTMLElement>(s);
const qa = (f: HTMLElement, s: string) => [...f.querySelectorAll<HTMLElement>(s)];

function setPill(p: HTMLElement | null, ok: boolean) {
  if (!p) return;
  p.className = `pill ${ok ? 'ok' : 'warn'}`;
  p.lastChild!.textContent = ok ? 'Confirmed' : 'Review';
}

const SCRIPTS: ((f: HTMLElement, c: Cursor) => Step[])[] = [
  // Tell us what happened
  (f, c) => {
    const ta = q(f, 'textarea') as HTMLTextAreaElement | null, yes = q(f, '.opt');
    if (!ta) return [];
    const txt = ta.dataset.txt ?? (ta.dataset.txt = ta.value);
    ta.value = '';
    yes?.setAttribute('aria-pressed', 'false');
    const T = 700 + txt.length * 15;
    return [
      [300, () => c.to(ta, 0.3, 0.5)],
      ...Array.from({ length: Math.ceil(txt.length / 3) }, (_, i): Step => [700 + i * 45, () => { ta.value = txt.slice(0, (i + 1) * 3); }]),
      [T + 300, () => c.to(yes)],
      [T + 900, () => { c.tap(); yes?.setAttribute('aria-pressed', 'true'); }],
      [T + 1600, () => c.to(q(f, '.btn.primary'))],
      [T + 2200, () => c.tap()],
    ];
  },
  // Add receipts and sales
  (f, c) => {
    const rows = qa(f, '.filerow'), tot = q(f, '[data-total]');
    rows.forEach((r, i) => { r.style.opacity = '0'; r.style.transform = 'translateY(12px)'; if (i) setPill(q(r, '.pill'), false); });
    if (tot) tot.textContent = '4 receipts so far, 3 to review';
    return [
      [200, () => c.to(q(f, '.upload'))],
      [600, () => c.tap()],
      ...rows.map((r, i): Step => [900 + i * 320, () => { r.style.opacity = '1'; r.style.transform = 'none'; }]),
      [2700, () => c.to(rows[1] && q(rows[1], '.pill'))],
      [3200, () => { c.tap(); setPill(rows[1] && q(rows[1], '.pill'), true); if (tot) tot.textContent = '4 receipts so far, 2 to review'; }],
      [3800, () => c.to(rows[2] && q(rows[2], '.pill'))],
      [4300, () => { c.tap(); setPill(rows[2] && q(rows[2], '.pill'), true); if (tot) tot.textContent = '4 receipts so far, 1 to review'; }],
    ];
  },
  // Send your claim
  (f, c) => {
    const its = qa(f, '.todo .it'), bx = qa(f, '.bx');
    bx.forEach((b) => { b.style.opacity = '0'; b.style.transform = 'translateY(16px)'; });
    its.forEach((it) => { it.style.opacity = '1'; });
    return [
      ...bx.map((b, i): Step => [300 + i * 220, () => { b.style.opacity = '1'; b.style.transform = 'none'; }]),
      [1500, () => c.to(its[0] && q(its[0], '.btn'))],
      [2000, () => { c.tap(); if (its[0]) its[0].style.opacity = '.35'; }],
      [2700, () => c.to(its[1] && q(its[1], '.btn'))],
      [3200, () => { c.tap(); if (its[1]) its[1].style.opacity = '.35'; }],
      [3900, () => c.to(q(f, '.ph .btn'))],
    ];
  },
  // Get paid
  (f, c) => {
    const bar = q(f, '.track i'), w = bar?.dataset.w ?? '0%';
    if (bar) { bar.style.transition = 'none'; bar.style.width = '0%'; void bar.offsetWidth; }
    return [
      [300, () => { if (bar) { bar.style.transition = 'width 1400ms var(--ease)'; bar.style.width = w; } }],
      [2100, () => c.to(q(f, '.card .btn.primary'))],
      [2700, () => c.tap()],
      [3300, () => c.to(q(f, '.ph .btn'))],
    ];
  },
];

export function runDemo(k: number, panel: HTMLElement, scr: HTMLElement, cur: HTMLElement): () => void {
  const timers: number[] = [];
  const c: Cursor = {
    to: (el, ax = 0.5, ay = 0.5) => {
      if (!el) return;
      const a = el.getBoundingClientRect(), b = scr.getBoundingClientRect();
      cur.style.opacity = '1';
      cur.style.transform = `translate(${a.left - b.left + a.width * ax}px,${a.top - b.top + a.height * ay}px)`;
    },
    tap: () => { cur.classList.remove('tap'); void cur.offsetWidth; cur.classList.add('tap'); },
  };
  const play = () => {
    const steps = SCRIPTS[k]?.(panel, c) ?? [];
    let end = 0;
    for (const [t, fn] of steps) { end = Math.max(end, t); timers.push(window.setTimeout(fn, t)); }
    timers.push(window.setTimeout(play, end + 2600));
  };
  play();
  return () => { timers.forEach(clearTimeout); cur.style.opacity = '0'; };
}
