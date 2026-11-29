// Bottom centre, ink fill. Rises in 200ms, leaves after 2.6s.

import { useEffect, useState } from 'react';
import { useStore } from '../lib/store';

function ToastView({ text }: { text: string }) {
  const [phase, setPhase] = useState<'in' | 'out' | 'gone'>('in');
  useEffect(() => {
    const leave = window.setTimeout(() => setPhase('out'), 2600);
    const gone = window.setTimeout(() => setPhase('gone'), 2760);
    return () => {
      window.clearTimeout(leave);
      window.clearTimeout(gone);
    };
  }, []);
  if (phase === 'gone') return null;
  return (
    <div className={`toast ${phase === 'out' ? 'out' : ''}`} role="status" aria-live="polite">
      {text}
    </div>
  );
}

export function Toast() {
  const { toastMessage } = useStore();
  return toastMessage ? <ToastView key={toastMessage.id} text={toastMessage.text} /> : null;
}
