// Dashboard to-do list: each open item links to the screen where it gets done. Shows an all-done line when nothing is left.

import { navigate } from '../lib/router';
import { todoItems } from '../lib/todo';
import type { Totals } from '../lib/totals';
import type { Claim } from '../types';
import { Button } from './controls';

export function TodoList({ claim, totals }: { claim: Claim; totals: Totals }) {
  const items = todoItems(claim, totals);
  return (
    <section className="section" aria-labelledby="todo-title">
      <h2 className="t-head" id="todo-title">What to do next</h2>
      {items.length ? (
        <div className="todo">
          {items.map((it, k) => (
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
      ) : (
        <p className="muted">You are all done for now. We will tell you if anything new comes up.</p>
      )}
    </section>
  );
}
