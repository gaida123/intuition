// Dashboard next step: the first open item, with the rest of the list one link away. Shows an all-done line when nothing is left.

import { useState } from 'react';
import { navigate } from '../lib/router';
import { todoItems } from '../lib/todo';
import type { Totals } from '../lib/totals';
import type { Claim } from '../types';
import { Button, TextLink } from './controls';

export function TodoList({ claim, totals, startOpen = false }: { claim: Claim; totals: Totals; startOpen?: boolean }) {
  const items = todoItems(claim, totals);
  const [open, setOpen] = useState(startOpen);
  const shown = open ? items : items.slice(0, 1);
  const more = items.length - 1;
  return (
    <section className="section" aria-labelledby="todo-title">
      <h2 className="t-head" id="todo-title">Your next step</h2>
      {items.length ? (
        <>
          <div className="todo">
            {shown.map((it, k) => (
              <div className="it" key={it.key}>
                <span className="num">{k + 1}</span>
                <span className="tx">
                  <span className="t-sub">{it.title}</span>
                  <span className="muted">{it.note}</span>
                </span>
                <Button primary={k === 0} width={184} onClick={() => navigate(it.to)}>{it.action}</Button>
              </div>
            ))}
          </div>
          {more > 0 && (
            <p>
              <TextLink tone="blue" onClick={() => setOpen(!open)}>{open ? 'Show less' : `See everything left (${more} more)`}</TextLink>
            </p>
          )}
        </>
      ) : (
        <p className="muted">You are all done for now. We will tell you if anything new comes up.</p>
      )}
    </section>
  );
}
