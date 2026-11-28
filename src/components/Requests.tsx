import { useState } from 'react';
import type { Claim } from '../types';
import { prettyDate, todayIso } from '../lib/dates';
import { newId } from '../lib/files';
import type { Update } from './common';

/** What the insurer asked for, with due dates. Used on the dashboard and in guided setup. */
export default function Requests({ claim, update }: { claim: Claim; update: Update }) {
  const [text, setText] = useState('');
  const [due, setDue] = useState('');

  const add = () => {
    if (!text.trim()) return;
    update((c) => ({ requests: [...c.requests, { id: newId(), description: text.trim(), dueDate: due || todayIso(), done: false }] }));
    setText('');
    setDue('');
  };

  return (
    <div className="card">
      <h2 style={{ marginBottom: 14 }}>What the insurer asked for</h2>
      {claim.requests.length === 0 && <p className="note">Add each thing your adjuster asks for so nothing slips.</p>}
      <ul className="checklist">
        {[...claim.requests].sort((a, b) => a.dueDate.localeCompare(b.dueDate)).map((r) => {
          const overdue = !r.done && r.dueDate < todayIso();
          return (
            <li key={r.id}>
              <button
                className={`check ${r.done ? 'done' : ''}`}
                style={{ cursor: 'pointer', background: r.done ? undefined : '#fff' }}
                onClick={() => update((c) => ({ requests: c.requests.map((x) => (x.id === r.id ? { ...x, done: !x.done } : x)) }))}
                aria-label={r.done ? 'Mark as not done' : 'Mark as done'}
              >
                {r.done ? '✓' : ''}
              </button>
              <span style={{ flex: 1, textDecoration: r.done ? 'line-through' : 'none', color: r.done ? 'var(--ink-2)' : 'var(--ink)' }}>{r.description}</span>
              <span className={`pill ${r.done ? 'quiet' : overdue ? 'bad' : 'warn'}`}>{overdue ? 'Overdue' : prettyDate(r.dueDate)}</span>
            </li>
          );
        })}
      </ul>
      <div className="row" style={{ marginTop: 14 }}>
        <input style={{ flex: 1 }} aria-label="What they asked for" placeholder="e.g. Contractor's repair estimate" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
        <input type="date" aria-label="Due date" value={due} onChange={(e) => setDue(e.target.value)} />
        <button className="btn" onClick={add}>Add</button>
      </div>
    </div>
  );
}
