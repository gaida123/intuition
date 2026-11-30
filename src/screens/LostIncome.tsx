// Lost income: the headline figure, the shared chart with the long legend, and the costs-while-closed questions.

import { useState } from 'react';
import { parseSalesCsv } from '../lib/csv';
import { downloadWorksheet } from '../lib/download';
import { buildSales } from '../lib/sales';
import { closedUntil } from '../lib/totals';
import { useClaim } from '../lib/store';
import type { CostAnswer } from '../types';
import { Button, Money, PageHeader, TextLink, Upload } from '../ui/controls';
import { ChartLegend, LostIncomeChart } from '../ui/LostIncomeChart';
import { useCountUp } from '../ui/Workspace';

/** "Ingredients and card fees: stopped, Rent: kept paying" */
function summarise(keys: string[], answers: CostAnswer[]): string {
  const groups = new Map<CostAnswer, string[]>();
  answers.forEach((a, i) => groups.set(a, [...(groups.get(a) ?? []), keys[i]]));
  return [...groups.entries()]
    .map(([a, ks]) => {
      const list = ks.length > 1 ? `${ks.slice(0, -1).join(', ')} and ${ks[ks.length - 1].toLowerCase()}` : ks[0];
      return `${list}: ${a.toLowerCase()}`;
    })
    .join(', ');
}

export function LostIncome() {
  const { claim, totals, update, toast } = useClaim();
  const shown = useCountUp(totals.lostIncomeCents);
  const [error, setError] = useState('');
  const qs = claim.costQuestions;
  const answers = claim.costAnswers;
  const done = answers.length >= qs.length;
  const q = qs[answers.length];

  const answer = (a: CostAnswer) => update((c) => ({ ...c, costAnswers: [...c.costAnswers, a].slice(0, qs.length) }));

  const importSales = async (files: File[]) => {
    const f = files[0];
    const r = buildSales(f.name, parseSalesCsv(await f.text()), claim.incident, totals.today);
    if (!r.ok) return setError(r.reason);
    setError('');
    update((c) => ({ ...c, sales: r.sales }));
    toast(`Added ${f.name}`);
  };

  return (
    <>
      <PageHeader title="Lost income" action={claim.sales ? <Button onClick={() => downloadWorksheet(claim)}>Download worksheet</Button> : undefined} />
      <section className="card">
        <p className="t-label">Lost while you were closed</p>
        <Money cents={shown} />
        {claim.sales ? (
          <>
            <p style={{ maxWidth: 760 }}>The blue area is what you would normally have sold while closed, minus what you did sell.</p>
            <LostIncomeChart daily={claim.sales.daily} closedFrom={claim.incident.closed ? claim.incident.closedFrom : undefined} closedTo={claim.incident.closed ? closedUntil(claim) : undefined} />
            <ChartLegend long growth={claim.sales.growth} />
          </>
        ) : (
          <>
            <p className="muted" style={{ maxWidth: 760 }}>Export a sales report from your point of sale. We compare the days you were closed with the same days last year.</p>
            <Upload title="Drop your sales report here, or browse your files" caption="A CSV with a date and a sales amount for each day" accept=".csv,text/csv" onFiles={(f) => void importSales(f)} />
            {error && <p className="err">{error}</p>}
          </>
        )}
      </section>
      <section className="card">
        {done ? (
          <>
            <p className="t-label">Costs while you were closed</p>
            <p className="t-head">All {qs.length} answered</p>
            <p className="t-cap muted">{summarise(qs.map((x) => x.key), answers)}</p>
            <div>
              <TextLink onClick={() => update((c) => ({ ...c, costAnswers: [] }))}>Change answers</TextLink>
            </div>
          </>
        ) : (
          <>
            <p className="t-label">
              Costs while you were closed, {answers.length + 1} of {qs.length}
            </p>
            <p className="t-head" aria-live="polite">{q.q}</p>
            {q.detail && <p className="muted">{q.detail}</p>}
            <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
              <Button width={160} onClick={() => answer('Kept paying')}>Kept paying</Button>
              <Button width={160} onClick={() => answer('Stopped')}>Stopped</Button>
            </div>
            {answers.length > 0 && <p className="t-cap muted">{summarise(qs.map((x) => x.key), answers)}</p>}
          </>
        )}
      </section>
    </>
  );
}
