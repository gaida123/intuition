// The round light and dark toggle: beside the sidebar logo in the app, and in the landing's top bar.
// Dark grows out of the button; light closes back into it (lib/theme.ts).

import { useState } from 'react';
import { switchTheme, useTheme } from '../lib/theme';
import { Icon } from './icons';

/** email: remember the choice for this account too (signed-in screens only). */
export function ThemeToggle({ email }: { email?: string }) {
  const theme = useTheme();
  const [said, setSaid] = useState('');
  const dark = theme === 'dark';
  return (
    <>
      <button
        type="button"
        className="theme-tg"
        aria-label="Dark mode"
        aria-pressed={dark}
        title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const next = dark ? 'light' : 'dark';
          switchTheme(next, { x: r.left + r.width / 2, y: r.top + r.height / 2 }, email);
          setSaid(next === 'dark' ? 'Dark mode on' : 'Light mode on');
        }}
      >
        <Icon name={dark ? 'sun' : 'moon'} />
      </button>
      <p className="sr-only" role="status" aria-live="polite">
        {said}
      </p>
    </>
  );
}
