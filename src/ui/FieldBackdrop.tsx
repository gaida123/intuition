// The landing page's sand field as a quiet full-screen backdrop (used behind setup).
// Content above it sits on solid panels, so grains never run behind text.
import { useEffect, useRef } from 'react';
import { Field, type Section } from '../screens/landing/field';
import { prefersReducedMotion } from '../lib/router';

export function FieldBackdrop({ section, dim = 0.6 }: { section: Section; dim?: number }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const field = useRef<Field | null>(null);

  useEffect(() => {
    const f = new Field(cv.current!);
    field.current = f;
    f.dim = f.dimT = dim;
    if (prefersReducedMotion()) {
      f.settle();
      const redraw = () => { f.fit(true); f.settle(); };
      const mut = new MutationObserver(() => f.draw());
      mut.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
      addEventListener('resize', redraw);
      return () => { mut.disconnect(); removeEventListener('resize', redraw); field.current = null; };
    }
    const point = (e: PointerEvent) => { f.px = e.clientX; f.py = e.clientY; };
    const away = () => { f.px = f.py = -1e4; };
    const vis = () => (document.hidden ? f.stop() : f.start());
    addEventListener('pointermove', point, { passive: true });
    addEventListener('blur', away);
    document.addEventListener('pointerleave', away);
    document.addEventListener('visibilitychange', vis);
    f.start();
    return () => {
      f.stop();
      removeEventListener('pointermove', point);
      removeEventListener('blur', away);
      document.removeEventListener('pointerleave', away);
      document.removeEventListener('visibilitychange', vis);
      field.current = null;
    };
  }, [dim]);

  // A new pattern for each step; reduced motion redraws it settled.
  useEffect(() => {
    const f = field.current;
    if (!f) return;
    f.setSec(section);
    if (prefersReducedMotion()) f.settle();
  }, [section]);

  return <canvas ref={cv} className="fx-field" aria-hidden="true" />;
}
