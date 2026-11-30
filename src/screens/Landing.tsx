// Landing page for signed-out visitors at #/ and #/landing. Ported from the prototype: a particle field behind the page
// that answers to touch, a short intro, pinned scroll sections and product screens that act themselves out.
// With reduced motion it is a calm static page: settled sand, no intro, everything at its final value.

import { useEffect, useRef, useState } from 'react';
import { money } from '../lib/format';
import { navigate, prefersReducedMotion } from '../lib/router';
import { Button, TextLink } from '../ui/controls';
import { Logo } from '../ui/icons';
import { runDemo } from './landing/demos';
import { Field, type Section } from './landing/field';
import { ChartCard, DashboardPreview, PackagePreview, PaymentsPreview, ReceiptsPreview, TOTALS, WhatHappenedPreview } from './landing/Previews';

const TICK1 = [['Receipt matched', '$860.00'], ['Proof of loss due', 'Dec 23'], ['Advance received', '$10,000.00'], ['Insurer answer due', 'Dec 1']];
const TICK2 = [['Lost income worked out', money(TOTALS.lostIncomeCents)], ['Dairy restock', '$412.50'], ['Advance received', '$6,000.00'], ['Days closed', '21']];
const STEPS = [
  ['Tell us what happened', 'A few questions about your business, your policy and the day things went wrong.'],
  ['Add receipts and sales', 'Intuition matches each cost to your policy and works out the income you lost.'],
  ['Send your claim', 'One clean package with everything your adjuster asks for.'],
  ['Get paid', 'Track every payment against what you are still owed.'],
];
const WORDS = 'You own your data. Intuition works for you, not the insurer.'.split(' ');

const clamp = (x: number) => Math.max(0, Math.min(1, x));
/** 0 to 1 through a pinned section's scroll span. */
const prog = (el: HTMLElement) => {
  const r = el.getBoundingClientRect(), span = el.offsetHeight - innerHeight;
  return clamp(span > 0 ? -r.top / span : 0);
};
/** 0 to 1 as an element enters the viewport. */
const enterP = (el: HTMLElement, a = 0.85, b = 0.5) => clamp((innerHeight * a - el.getBoundingClientRect().top) / (innerHeight * b));

function Ticker({ items, dir }: { items: string[][]; dir: 1 | -1 }) {
  const row = items.map(([l, v]) => <span key={l}>{l} <b>{v}</b></span>);
  return (
    <div className="ld-tick" data-tk={dir}>
      <div className="tr">
        <div className="set">{row}</div>
        <div className="set" aria-hidden="true">{row}</div>
      </div>
    </div>
  );
}

function Actions() {
  return (
    <div className="ld-acts">
      <Button primary onClick={() => navigate('create')}>Create account</Button>
      <a className="link" href="#/join">Join the founding owners list</a>
    </div>
  );
}

export function Landing() {
  const root = useRef<HTMLDivElement>(null);
  const [mo] = useState(() => !prefersReducedMotion());
  // Charts mount when they come into view so they draw in front of the visitor.
  const [shotChart, setShotChart] = useState(!mo);
  const [s6Chart, setS6Chart] = useState(!mo);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const $ = <T extends HTMLElement = HTMLElement>(s: string) => el.querySelector<T>(s)!;
    const $$ = (s: string) => [...el.querySelectorAll<HTMLElement>(s)];
    const offs: (() => void)[] = [];
    const on = <K extends keyof WindowEventMap>(t: K, fn: (e: WindowEventMap[K]) => void, o?: AddEventListenerOptions) => {
      addEventListener(t, fn, o);
      offs.push(() => removeEventListener(t, fn, o));
    };

    // Product screens are laid out at a fixed size and scaled to fit their box.
    const fit = (box: HTMLElement) => {
      const m = innerWidth < 860, W = m ? 420 : 1280, H = m ? 560 : 800, sc = box.clientWidth / W;
      box.querySelectorAll<HTMLElement>('.inner').forEach((n) => {
        n.style.width = `${W}px`;
        n.style.height = `${H}px`;
        n.style.transform = `scale(${sc})`;
      });
    };
    const boxes = $$('.ld-shot, .ld-scr');
    const ro = new ResizeObserver(() => boxes.forEach(fit));
    boxes.forEach((b) => { fit(b); ro.observe(b); });

    const field = new Field($<HTMLCanvasElement>('.ld-field'), {
      // Glass look: the headline block and the top bar keep their fringes quiet.
      glass: { quiet: () => [...document.querySelectorAll('.ld-h1, .ld-nav')] },
    });

    if (!mo) {
      // Calm static page: one settled frame, redrawn when the theme or size changes.
      field.settle();
      const mut = new MutationObserver(() => field.draw());
      mut.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class', 'style'] });
      on('resize', () => { field.fit(true); field.settle(); });
      return () => { ro.disconnect(); mut.disconnect(); offs.forEach((f) => f()); };
    }

    // Touch and pointer scatter the sand.
    const point = (x: number, y: number) => { field.px = x; field.py = y; };
    const away = () => point(-1e4, -1e4);
    on('pointermove', (e) => point(e.clientX, e.clientY), { passive: true });
    on('pointerdown', (e) => point(e.clientX, e.clientY), { passive: true });
    on('touchmove', (e) => { const t = e.touches[0]; if (t) point(t.clientX, t.clientY); }, { passive: true });
    on('touchend', away, { passive: true });
    on('blur', away);
    document.addEventListener('pointerleave', away);
    offs.push(() => document.removeEventListener('pointerleave', away));
    // Pause the plate when the tab is hidden.
    const vis = () => (document.hidden ? field.stop() : field.start());
    document.addEventListener('visibilitychange', vis);
    offs.push(() => document.removeEventListener('visibilitychange', vis));
    field.start();

    const st = { introHide: false, shot: false, s6: false, k: -1, cancelDemo: () => {}, boost: 0, lastY: scrollY, tk: [0, 0] };

    const onScroll = () => {
      // Which part of the page is on screen sets the tone the plate is played at.
      const mid = $$('[data-sec]').find((s) => { const r = s.getBoundingClientRect(); return r.top <= innerHeight * 0.5 && r.bottom > innerHeight * 0.5; });
      if (mid) { field.setSec(mid.dataset.sec as Section); field.dimT = +(mid.dataset.dim || 1); }

      // Hero, then the dashboard rising in.
      const t = clamp((prog($('.ld-s12')) - 0.5) / 0.5);
      if (mid?.dataset.sec === 'hero') field.dimT = 1 - 0.45 * Math.min(1, t * 2);
      const h1 = $('.ld-h1');
      h1.style.opacity = String(Math.max(0, 1 - t * 5) * (st.introHide ? 0 : 1));
      h1.style.pointerEvents = t > 0.1 ? 'none' : '';
      $('.ld-s2h').style.opacity = String(clamp((t - 0.2) / 0.2));
      const sh = $('.ld-shot'), e2 = clamp((t - 0.2) / 0.6), ee = 1 - Math.pow(1 - e2, 3);
      sh.style.opacity = String(Math.min(1, e2 * 2));
      sh.style.transform = `translate(-50%,${200 * (1 - ee)}px) scale(${0.9 + 0.1 * ee})`;
      if (e2 > 0.3 && !st.shot) {
        st.shot = true;
        setShotChart(true);
        const pb = sh.querySelector<HTMLElement>('.pbar i');
        if (pb) { pb.style.transition = 'none'; pb.style.width = '0'; void pb.offsetWidth; pb.style.transition = 'width 1200ms var(--ease) 200ms'; pb.style.width = pb.dataset.w ?? ''; }
      }
      if (e2 < 0.05) st.shot = false;

      // 20 hours down to 2.
      $('[data-h]').textContent = String(Math.round(20 - 18 * enterP($('[data-hrs]'))));

      // How it works: one step per quarter of the pinned span.
      const s4 = $('.ld-s4'), k = Math.min(3, Math.floor(prog(s4) * 4 * 0.999)), r4 = s4.getBoundingClientRect(), visible = r4.top < innerHeight && r4.bottom > 0;
      $$('.ld-steps li').forEach((e, i) => e.classList.toggle('on', i === k));
      const panels = $$('.ld-scr .pn');
      panels.forEach((e, i) => e.classList.toggle('on', i === k));
      $('.ld-steps .rail i').style.height = `${(k + 1) * 25}%`;
      if (visible && k !== st.k) {
        st.cancelDemo();
        st.k = k;
        st.cancelDemo = runDemo(k, panels[k], $('.ld-scr'), $('.ld-cur'));
      } else if (!visible && st.k !== -1) {
        st.cancelDemo();
        st.k = -1;
      }

      // Word by word.
      const s5 = $('.ld-s5'), p5 = prog(s5), ws = s5.querySelectorAll('span');
      ws.forEach((e, i) => e.classList.toggle('on', i < p5 * 1.15 * ws.length));

      // Lost income: chart draws and the total counts up, once.
      if (!st.s6 && enterP($('[data-s6]'), 0.8, 0.2) > 0) {
        st.s6 = true;
        setS6Chart(true);
        const tot = $('[data-tot]'), t0 = performance.now(), target = TOTALS.lostIncomeCents;
        const f = (n: number) => {
          if (!tot.isConnected) return;
          const qq = Math.min(1, (n - t0) / 1200);
          tot.textContent = money(Math.round(target * (1 - Math.pow(1 - qq, 3))));
          if (qq < 1) raf.count = requestAnimationFrame(f);
        };
        raf.count = requestAnimationFrame(f);
      }
    };

    // Tickers drift, faster while the page scrolls.
    const raf = { tick: 0, intro: 0, count: 0 };
    const tick = () => {
      const dy = Math.abs(scrollY - st.lastY);
      st.lastY = scrollY;
      st.boost = Math.max(st.boost * 0.92, dy * 2);
      $$('.ld-tick').forEach((e, i) => {
        const tr = e.firstElementChild as HTMLElement, W = tr.scrollWidth / 2;
        st.tk[i] += (40 + st.boost * 60) / 60;
        const off = st.tk[i] % W;
        tr.style.transform = `translateX(${+e.dataset.tk! < 0 ? -off : off - W}px)`;
      });
      raf.tick = requestAnimationFrame(tick);
    };
    raf.tick = requestAnimationFrame(tick);
    on('scroll', onScroll, { passive: true });
    on('resize', onScroll);

    // Intro: the plate starts loud, the sand is everywhere and shimmering, then the tone settles and the first
    // pattern forms. About 2.4 s, skipped by any input.
    const h1 = $('.ld-h1'), nav = $('.ld-nav');
    field.scatter();
    st.introHide = true;
    h1.style.opacity = '0';
    nav.style.opacity = '0';
    let done = false;
    const t0 = performance.now();
    const show = () => {
      st.introHide = false;
      h1.style.opacity = '';
      h1.classList.remove('ld-in');
      void h1.offsetWidth;
      h1.classList.add('ld-in');
      nav.style.transition = 'opacity 900ms var(--ease)';
      nav.style.opacity = '1';
      onScroll();
    };
    const finish = () => {
      if (done) return;
      done = true;
      field.drive = 1;
      field.alpha = 1;
      cancelAnimationFrame(raf.intro);
      if (st.introHide) show();
    };
    on('wheel', finish, { passive: true });
    on('keydown', finish);
    on('pointerdown', finish);
    on('touchstart', finish, { passive: true });
    const intro = (n: number) => {
      if (done) return;
      const t = (n - t0) / 1000;
      field.alpha = Math.min(1, t / 0.7);
      field.drive = t < 0.5 ? 4 : Math.max(1, 4 - 3 * Math.min(1, (t - 0.5) / 1.3));
      if (t > 1.5 && st.introHide) show();
      if (t >= 2.4) return finish();
      raf.intro = requestAnimationFrame(intro);
    };
    raf.intro = requestAnimationFrame(intro);
    onScroll();

    return () => {
      field.stop();
      st.cancelDemo();
      cancelAnimationFrame(raf.tick);
      cancelAnimationFrame(raf.intro);
      cancelAnimationFrame(raf.count);
      ro.disconnect();
      offs.forEach((f) => f());
    };
  }, [mo]);

  return (
    <div className="ld" ref={root}>
      <canvas className="ld-field" aria-hidden="true" />
      <header className="ld-nav">
        <Logo homeLink />
        <div className="ld-navr">
          <TextLink onClick={() => navigate('sign-in')}>Sign in</TextLink>
        </div>
      </header>

      <section className="ld-pin ld-s12" data-sec="hero">
        <div className="ld-stick">
          <div className="ld-h1">
            <h1 className="ld-xl">Get paid for the days you were closed</h1>
            <Actions />
          </div>
          <p className="ld-m ld-s2h">Receipts, sales and deadlines settle into one claim</p>
          <div className="ld-shot"><DashboardPreview chart={shotChart} /></div>
        </div>
      </section>

      <section className="ld-s3" data-sec="s3" data-dim=".45">
        <Ticker items={TICK1} dir={-1} />
        <Ticker items={TICK2} dir={1} />
        <div className="ld-hrs" data-hrs>
          <p className="muted">About 20 hours of paperwork.</p>
          <p>About <span data-h>2</span> with Intuition.</p>
        </div>
      </section>

      <section className="ld-pin ld-s4" data-sec="s4" data-dim=".55">
        <div className="ld-stick">
          <h2 className="ld-m">From a closed door to a paid claim</h2>
          <div className="cols">
            <div className="ld-steps">
              <span className="rail" aria-hidden="true"><i /></span>
              <ol>
              {STEPS.map(([t, d], i) => (
                <li key={t} className={i ? '' : 'on'}>
                  <span className="h"><span>0{i + 1}</span><span>{t}</span></span>
                  <p className="d">{d}</p>
                </li>
              ))}
              </ol>
            </div>
            <div className="ld-scr">
              <div className="pn on"><WhatHappenedPreview /></div>
              <div className="pn"><ReceiptsPreview /></div>
              <div className="pn"><PackagePreview /></div>
              <div className="pn"><PaymentsPreview /></div>
              <span className="ld-cur" aria-hidden="true">
                <svg viewBox="0 0 16 16" width="18" height="18"><path d="M2 1l11 7-5 1.2L5.6 14z" /></svg>
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="ld-pin ld-s5" data-sec="s5">
        <div className="ld-stick">
          <p>{WORDS.map((w, i) => <span key={i}>{w} </span>)}</p>
        </div>
      </section>

      <section className="ld-s6" data-s6 data-sec="s6" data-dim=".45">
        <div className="top">
          <p className="ld-m">Intuition works out what you lost, day by day</p>
          <p className="tot" data-tot>{money(TOTALS.lostIncomeCents)}</p>
        </div>
        <ChartCard show={s6Chart} />
      </section>

      <section className="ld-s7" data-sec="s7">
        <div className="in">
          <h2 className="ld-l">Start your claim</h2>
          <p className="muted">Create an account with your email and fill in your claim at your own pace.</p>
          <Button primary onClick={() => navigate('create')}>Create account</Button>
        </div>
        <footer className="ld-foot">
          <Logo />
          <span className="t-cap muted">© 2026 Intuition</span>
        </footer>
      </section>
    </div>
  );
}
