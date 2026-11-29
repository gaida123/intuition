// Insurer requests: the open one with an answer box and attachments, then everything already answered.

import { useState } from 'react';
import { count, day } from '../lib/format';
import { useClaim } from '../lib/store';
import type { InsurerRequest } from '../types';
import { Button, FileRow, PageHeader, Pill, TextArea, useFilePicker } from '../ui/controls';

function OpenRequest({ r }: { r: InsurerRequest }) {
  const { update, toast, totals } = useClaim();
  const [answer, setAnswer] = useState(r.answer);
  const [files, setFiles] = useState(r.attachments);
  const picker = useFilePicker((f) => setFiles((x) => [...x, ...f.map((y) => y.name)]), { multiple: true });

  const save = (patch: Partial<InsurerRequest>) => update((c) => ({ ...c, requests: c.requests.map((x) => (x.id === r.id ? { ...x, ...patch } : x)) }));
  const send = () => {
    save({ answer, attachments: files, status: 'answered', sentOn: totals.today });
    toast(`Your answer went to ${r.askedBy}`);
  };

  return (
    <section className="panel req" aria-label={r.question}>
      <div className="hd">
        <div className="tx">
          <h2 className="t-sub">{r.question}</h2>
          <p className="t-cap muted">
            Asked by {r.askedBy} on {day(r.askedOn)}. {r.why}
          </p>
        </div>
        <Pill tone="warn">Waiting on you</Pill>
      </div>
      <div className="bd">
        <TextArea label="Your answer" value={answer} onChange={(v) => { setAnswer(v); save({ answer: v }); }} />
        {files.length > 0 && (
          <div className="filelist">
            {files.map((f) => (
              <FileRow key={f} name={f} caption={`Goes to ${r.askedBy} with your answer`} pill={<Pill tone="ok">Attached</Pill>} />
            ))}
          </div>
        )}
        <div className="row" style={{ gap: 12, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <Button onClick={picker.open}>Attach a file</Button>
          <Button primary onClick={send}>Send answer</Button>
        </div>
        {picker.input}
      </div>
    </section>
  );
}

export function Requests() {
  const { claim } = useClaim();
  const open = claim.requests.filter((r) => r.status === 'open');
  const answered = claim.requests.filter((r) => r.status === 'answered').sort((a, b) => (b.sentOn ?? '').localeCompare(a.sentOn ?? ''));
  const total = claim.requests.length;
  const nextDue = open.map((r) => r.due).filter(Boolean).sort()[0];

  const line =
    total === 0
      ? 'Nothing from your adjuster yet.'
      : open.length === 0
        ? total === 1
          ? 'Answered.'
          : total === 2
            ? 'Both answered.'
            : `All ${total} answered.`
        : `${answered.length} of ${total} answered. ${open.length === 1 ? `The open one is${nextDue ? ` due ${day(nextDue)}` : ' waiting on you'}.` : `${open.length} are open${nextDue ? `, the next due ${day(nextDue)}` : ''}.`}`;

  return (
    <>
      <PageHeader title="Insurer requests" count={total} />
      <p>{line}</p>
      {open.map((r) => (
        <OpenRequest key={r.id} r={r} />
      ))}
      {answered.length > 0 && (
        <div className="section">
          <h2 className="t-sub">Answered</h2>
          {answered.map((r) => (
            <section className="panel req" key={r.id} aria-label={r.question}>
              <div className="hd">
                <div className="tx">
                  <h3 className="t-sub">{r.question}</h3>
                  <p className="t-cap muted">
                    Asked by {r.askedBy} on {day(r.askedOn)}. {r.why}
                  </p>
                </div>
                <Pill tone="ok">Answered</Pill>
              </div>
              <div className="bd">
                <div className="given">
                  <p>{r.answer}</p>
                  <p className="t-cap muted">
                    Sent {day(r.sentOn ?? '')}
                    {r.attachments.length ? `, with ${count(r.attachments.length, 'file')}` : ''}
                  </p>
                </div>
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
