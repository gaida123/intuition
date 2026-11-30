// Guided setup, 7 steps. No sidebar. Progress saves on every change.
// Return mode: a step opened from an Edit link on Review shows Cancel and Save, and both go back to Review.

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { parseSalesCsv } from '../lib/csv';
import { demoAfterTotal } from '../lib/demo';
import { count, dayRange, fullDate, money, shortInsurer } from '../lib/format';
import { addReceipts, fileStem, readPolicyFile } from '../lib/ingest';
import { parseToCents } from '../lib/money';
import { navigate, prefersReducedMotion, SETUP_PATHS } from '../lib/router';
import { buildSales } from '../lib/sales';
import { useClaim } from '../lib/store';
import { closedUntil } from '../lib/totals';
import { BUSINESS_TYPES, LOSS_CAUSES, type Claim, type PolicyField } from '../types';
import { Button, Checkbox, DateField, FileRow, Money, MoneyField, Options, Pill, SelectField, TextArea, TextField, TextLink, Upload, useFilePicker } from '../ui/controls';
import { FieldBackdrop } from '../ui/FieldBackdrop';
import { Logo } from '../ui/icons';

type Step = (typeof SETUP_PATHS)[number];

const backPath = (to: string) => ((SETUP_PATHS as readonly string[]).includes(to) ? `setup/${to}` : to);

const TITLES: Record<Step, [string, string]> = {
  business: ['Tell us about your business', 'This goes on the cover of your claim.'],
  policy: ['Add your insurance policy', 'Upload your policy or declarations page and we will fill in what we can. You can also type it, or skip and add it later.'],
  'what-happened': ['Tell us what happened', 'A few sentences is enough. We use this to match your costs to the right part of your policy.'],
  receipts: ['Add your receipts', 'Repairs, replacement stock, rentals, anything you paid because of the damage. We read each one and match it to your policy.'],
  sales: ['Add your past sales', 'We compare what you would normally have sold while closed with what you actually sold. Export a sales report from your point of sale and drop it here.'],
  payments: ['Payments from your insurer', 'Advances count toward your claim and lower what is still owed.'],
  review: ['Here is your claim so far', 'Check the numbers. Anything marked can be finished from your workspace.'],
};

// One sand pattern per step, so the backdrop shifts as the owner moves through setup.
const BACKDROP = ['hero', 's3', 's4', 's5', 's6', 's7', 'hero'] as const;

export function Setup({ step, returnTo }: { step: Step; returnTo: string | null }) {
  const { claim, update, setClaim, setSession, session } = useClaim();
  const n = SETUP_PATHS.indexOf(step);
  const [moved, setMoved] = useState({ n, dir: 'rise' as 'rise' | 'fwd' | 'back', grow: false });
  if (moved.n !== n) setMoved({ n, dir: n > moved.n ? 'fwd' : 'back', grow: n > moved.n && !returnTo });
  const { dir, grow } = moved;

  // Remember where the owner is, so the magic link brings them back here.
  useEffect(() => {
    if (!returnTo && claim.setupStep !== null && claim.setupStep !== n) update((c) => ({ ...c, setupStep: n }));
  }, [n, returnTo, claim.setupStep, update]);

  // Return mode keeps a copy so Cancel can undo.
  const snapshot = useRef<Claim | null>(null);
  useEffect(() => {
    // Taken only when entering the step, not on every edit.
    snapshot.current = returnTo ? claim : null;
  }, [step, returnTo]); // eslint-disable-line react-hooks/exhaustive-deps

  const animate = !prefersReducedMotion();
  const anim = animate ? `enter-${dir}` : '';
  const go = (s: Step) => navigate(`setup/${s}`);
  const exit = () => {
    setSession({ ...session, signedIn: false });
    navigate('sign-in');
  };
  const finish = () => {
    update((c) => ({ ...c, setupStep: null }));
    navigate('dashboard');
  };

  const [title, help] = TITLES[step];
  const back = n > 0 ? SETUP_PATHS[n - 1] : null;

  return (
    <div className="setup">
      <FieldBackdrop section={BACKDROP[n]} />
      <div className="top">
        <Logo homeLink />
        <TextLink tone="quiet" onClick={exit}>Exit setup</TextLink>
      </div>
      <div className="col">
        <div className="steps">
          <p className="t-cap">Step {n + 1} of 7</p>
          <div className="bars" aria-hidden="true">
            {SETUP_PATHS.map((s, i) => (
              <i key={s} className={`${i <= n ? 'on' : ''} ${grow && animate && i === n ? 'grow' : ''}`} />
            ))}
          </div>
        </div>
        <div className={`q ${anim}`} key={`q-${step}`}>
          <h1 className="t-title">{title}</h1>
          <p className="muted">{help}</p>
          {['policy', 'receipts', 'sales'].includes(step) && (
            <p className="muted">Demo version: please don't upload real documents yet.</p>
          )}
        </div>
        <div className={`stack ${anim}`} style={{ gap: 32 }} key={`b-${step}`}>
          {step === 'business' && <BusinessStep />}
          {step === 'policy' && <PolicyStep />}
          {step === 'what-happened' && <WhatHappenedStep />}
          {step === 'receipts' && <ReceiptsStep />}
          {step === 'sales' && <SalesStep />}
          {step === 'payments' && <PaymentsStep />}
          {step === 'review' && <ReviewStep />}
        </div>
        <div className={`actions ${!back && !returnTo ? 'end' : ''}`}>
          {returnTo ? (
            <Button width={160} onClick={() => { if (snapshot.current) setClaim(snapshot.current); navigate(backPath(returnTo)); }}>Cancel</Button>
          ) : (
            back && <Button width={160} onClick={() => go(back)}>Back</Button>
          )}
          {(back || returnTo) && <p className="t-cap muted saved">Saved as you go</p>}
          {returnTo ? (
            <Button primary width={160} onClick={() => navigate(backPath(returnTo))}>Save</Button>
          ) : step === 'review' ? (
            <Button primary width={160} onClick={finish}>Open my workspace</Button>
          ) : (
            <Button primary width={160} onClick={() => go(SETUP_PATHS[n + 1])}>Continue</Button>
          )}
        </div>
      </div>
    </div>
  );
}

function Chunk({ title, children, tight }: { title?: string; children: ReactNode; tight?: boolean }) {
  return (
    <div className={`chunk ${tight ? 'tight' : ''}`}>
      {title && <h2 className="t-sub">{title}</h2>}
      {children}
    </div>
  );
}

function BusinessStep() {
  const { claim, update } = useClaim();
  const set = (k: keyof Claim['business']) => (v: string) => update((c) => ({ ...c, business: { ...c.business, [k]: v } }));
  return (
    <>
      <Chunk title="Your business">
        <div className="pair">
          <TextField label="Business name" value={claim.business.name} onChange={set('name')} autoComplete="organization" />
          <SelectField label="Type of business" value={claim.business.type} options={BUSINESS_TYPES} onChange={set('type')} />
        </div>
        <TextField label="Usual opening hours" value={claim.business.hours} onChange={set('hours')} />
      </Chunk>
      <Chunk title="How the insurer reaches you">
        <div className="pair">
          <TextField label="Your name" value={claim.owner.name} onChange={(v) => update((c) => ({ ...c, owner: { ...c.owner, name: v } }))} autoComplete="name" />
          <TextField label="Phone" value={claim.business.phone} onChange={set('phone')} autoComplete="tel" inputMode="tel" />
        </div>
        <TextField label="Business address" value={claim.business.address} onChange={set('address')} autoComplete="street-address" />
      </Chunk>
    </>
  );
}

const POLICY_ROWS: { key: PolicyField; label: string; kind: 'text' | 'money' | 'date' }[] = [
  { key: 'insurer', label: 'Insurance company', kind: 'text' },
  { key: 'number', label: 'Policy number', kind: 'text' },
  { key: 'deductibleCents', label: 'Deductible', kind: 'money' },
  { key: 'interruptionLimitCents', label: 'Business interruption limit', kind: 'money' },
  { key: 'propertyLimitCents', label: 'Property damage limit', kind: 'money' },
  { key: 'proofOfLossDue', label: 'Proof of loss due', kind: 'date' },
];

function policyValue(claim: Claim, key: PolicyField): string {
  const v = claim.policy[key];
  if (v === null || v === '') return '';
  if (key === 'proofOfLossDue') return fullDate(v as string);
  if (typeof v === 'number') return money(v);
  return String(v);
}

function PolicyStep() {
  const { claim, update, toast } = useClaim();
  const [editing, setEditing] = useState<PolicyField | null>(null);
  const [draft, setDraft] = useState('');
  const [reading, setReading] = useState(false);
  const p = claim.policy;
  const found = Object.keys(p.sources).length;

  const onFile = async (files: File[]) => {
    const f = files[0];
    toast(`Added ${f.name}`);
    update((c) => ({ ...c, policy: { ...c.policy, file: f.name, pagesRead: null } }));
    setReading(true);
    try {
      const n = await readPolicyFile(f, claim, update);
      if (n === null) toast('Demo reading does not recognise this policy. Type the details below.');
    } catch {
      toast('Could not store the policy. Please try again.');
    } finally { setReading(false); }
  };

  const save = (key: PolicyField, kind: 'text' | 'money' | 'date') => {
    const value = kind === 'money' ? parseToCents(draft) : draft.trim();
    update((c) => {
      const sources = { ...c.policy.sources };
      delete sources[key];
      return { ...c, policy: { ...c.policy, [key]: value, sources } };
    });
    setEditing(null);
  };

  return (
    <>
      <div className="stack" style={{ gap: 16 }}>
        <Upload title="Drop your policy here, or browse your files" caption="PDF or photos of each page" accept="application/pdf,image/*" onFiles={onFile} />
        {p.file && (
          <FileRow
            boxed
            name={p.file}
            caption={reading ? 'Reading your policy' : p.pagesRead ? `Read ${count(p.pagesRead, 'page')}, found ${count(found, 'detail')}` : found ? `Found ${count(found, 'detail')}` : 'Type the details below'}
            pill={found > 0 && !reading ? <Pill tone="ok">Read</Pill> : undefined}
          />
        )}
      </div>
      <Chunk title={found ? 'What we read from your policy' : 'Your policy'} tight>
        <div className="panel">
          {POLICY_ROWS.map(({ key, label, kind }) => (
            <div className="kv" key={key}>
              <span className="k">{label}</span>
              {editing === key ? (
                <>
                  <span className="v">
                    <span className={`inp ${kind === 'money' ? 'money-inp' : ''}`}>
                      {kind === 'money' && <span aria-hidden="true">$</span>}
                      <input
                        aria-label={label}
                        autoFocus
                        type={kind === 'date' ? 'date' : 'text'}
                        inputMode={kind === 'money' ? 'decimal' : undefined}
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') save(key, kind);
                          if (e.key === 'Escape') setEditing(null);
                        }}
                      />
                    </span>
                  </span>
                  <TextLink onClick={() => save(key, kind)}>Save</TextLink>
                  <TextLink tone="quiet" onClick={() => setEditing(null)}>Cancel</TextLink>
                </>
              ) : (
                <>
                  <span className={`v ${policyValue(claim, key) ? '' : 'muted'}`}>{policyValue(claim, key) || 'Not added'}</span>
                  {p.sources[key] && <span className="src">{p.sources[key]}</span>}
                  <TextLink
                    onClick={() => {
                      const v = p[key];
                      setDraft(v === null ? '' : kind === 'money' ? ((v as number) / 100).toFixed(2) : String(v));
                      setEditing(key);
                    }}
                  >
                    Edit
                  </TextLink>
                </>
              )}
            </div>
          ))}
        </div>
      </Chunk>
      <Chunk title="From your insurer, not your policy" tight>
        <p className="muted">
          Your claim number and adjuster come from {shortInsurer(p.insurer) || 'your insurer'} after you report the loss. Leave them empty if they are not assigned yet.
        </p>
        <div className="pair">
          <TextField label="Claim number" value={claim.claimNumber} onChange={(v) => update((c) => ({ ...c, claimNumber: v }))} />
          <TextField label="Adjuster’s name" value={claim.adjuster.name} onChange={(v) => update((c) => ({ ...c, adjuster: { ...c.adjuster, name: v } }))} />
        </div>
      </Chunk>
    </>
  );
}

function WhatHappenedStep() {
  const { claim, update, toast, totals } = useClaim();
  const i = claim.incident;
  const set = <K extends keyof Claim['incident']>(k: K) => (v: Claim['incident'][K]) => update((c) => ({ ...c, incident: { ...c.incident, [k]: v } }));
  const photos = useFilePicker(
    (files) => {
      update((c) => ({ ...c, incident: { ...c.incident, photos: [...c.incident.photos, ...files.map((f) => f.name)] } }));
      toast(`Added ${files.map((f) => f.name).join(', ')}`);
    },
    { accept: 'image/*', multiple: true },
  );
  return (
    <>
      <div className="stack" style={{ gap: 16 }}>
        <SelectField label="What caused the damage" value={i.cause} options={LOSS_CAUSES} onChange={set('cause')} />
        <DateField label="Date of loss" value={i.dateOfLoss} onChange={set('dateOfLoss')} max={totals.today} />
        <TextArea label="What happened" value={i.description} onChange={set('description')} />
        <div>
          <TextLink onClick={photos.open}>{i.photos.length ? `Add photos (${count(i.photos.length, 'photo')} so far)` : 'Add photos (optional)'}</TextLink>
          {photos.input}
        </div>
      </div>
      <hr className="rule" />
      <Chunk title="Did your business close?" tight>
        <Options label="Did your business close?" value={i.closed ? 'yes' : 'no'} options={[{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]} onChange={(v) => set('closed')(v === 'yes')} />
      </Chunk>
      {i.closed && (
        <>
          <div className="pair">
            <DateField label="Date you closed" value={i.closedFrom} onChange={set('closedFrom')} />
            {i.stillClosed ? <div /> : <DateField label="Date you reopened" value={i.reopened} onChange={set('reopened')} />}
          </div>
          <div>
            <Checkbox checked={i.stillClosed} onChange={set('stillClosed')}>Still closed</Checkbox>
          </div>
        </>
      )}
    </>
  );
}

/** Inline "Total on receipt-0412" field for a receipt we could not read. */
export function TotalFix({ receiptId, file, inline }: { receiptId: string; file: string; inline?: boolean }) {
  const { update, toast } = useClaim();
  const [cents, setCents] = useState<number | null>(null);
  const save = () => {
    if (!cents) return toast('Type the total first');
    const after = demoAfterTotal(file);
    update((c) => ({
      ...c,
      receipts: c.receipts.map((r) =>
        r.id === receiptId
          ? {
              ...r,
              amountCents: cents,
              description: after?.description ?? r.description,
              category: after?.category ?? (r.category === 'Not read yet' ? 'Other' : r.category),
              // The "add the total" hint has done its job once the total is in.
              why: r.why.replace(/\s*Add the total[^.]*\.$/, '').trim() || r.why,
            }
          : r,
      ),
    }));
  };
  return (
    <div className={inline ? 'row' : 'fix'} style={inline ? { gap: 12, alignItems: 'flex-end' } : undefined}>
      <div className="field" style={inline ? { flex: 1 } : undefined}>
        <MoneyField label={`Total on ${fileStem(file)}`} cents={cents} onChange={setCents} />
      </div>
      <Button onClick={save}>Save</Button>
    </div>
  );
}

function ReceiptsStep() {
  const { claim, totals, update, toast } = useClaim();
  return (
    <>
      <Upload
        title="Drop receipts here, or browse your files"
        caption="PDF, photos and screenshots up to 20 MB"
        accept="application/pdf,image/*"
        multiple
        onFiles={(files) => void addReceipts(files.filter((f) => f.size <= 20 * 1024 * 1024), totals.today, update).catch(() => toast('Could not store the receipt. Please try again.'))}
      />
      {claim.receipts.length > 0 && (
        <div className="filelist">
          {claim.receipts.map((r) => (
            <div key={r.id}>
              <FileRow
                name={r.file}
                caption={r.amountCents === null ? 'We could not read the total. Type it in below.' : `${r.description}, ${money(r.amountCents)}, ${r.confirmed ? 'match confirmed by you' : 'suggested policy match'}`}
                pill={r.confirmed ? <Pill tone="ok">Confirmed</Pill> : <Pill tone="warn">To review</Pill>}
              />
              {r.demoReading && <p className="t-cap muted">Demo reading</p>}
              {r.amountCents === null && <TotalFix receiptId={r.id} file={r.file} />}
            </div>
          ))}
        </div>
      )}
      <div className="total-line">
        <p className="muted">{count(claim.receipts.length, 'receipt')} so far, {totals.receiptsToReview} to review</p>
        <p className="fig">{money(totals.costsCents)}</p>
      </div>
    </>
  );
}

function SalesStep() {
  const { claim, totals, update, toast } = useClaim();
  const [error, setError] = useState('');
  const onFile = async (files: File[]) => {
    const f = files[0];
    const text = await f.text();
    const result = buildSales(f.name, parseSalesCsv(text), claim.incident, totals.today);
    if (!result.ok) return setError(result.reason);
    setError('');
    update((c) => ({ ...c, sales: result.sales }));
    toast(`Added ${f.name}`);
  };
  const picker = useFilePicker((files) => void onFile(files), { accept: '.csv,text/csv' });
  const s = claim.sales;
  const i = claim.incident;
  return (
    <>
      {s ? (
        <div className="stack" style={{ gap: 8 }}>
          <FileRow boxed name={s.file} caption={`${s.daysImported} days imported, ${s.range}`} pill={<Pill tone="ok">Imported</Pill>} />
          <div>
            <TextLink tone="quiet" onClick={picker.open}>Import a different file</TextLink>
            {picker.input}
          </div>
        </div>
      ) : (
        <Upload title="Drop your sales report here, or browse your files" caption="A CSV with a date and a sales amount for each day" accept=".csv,text/csv" onFiles={(f) => void onFile(f)} />
      )}
      {error && <p className="err">{error}</p>}
      {s && (
        <div className="card" style={{ padding: 24, gap: 12 }}>
          <p className="t-label">Lost while you were closed</p>
          <Money cents={totals.lostIncomeCents} />
          <p>
            A normal week brings in about {money(s.normalWeekCents).replace(/\.\d\d$/, '')}.
            {i.closed && i.closedFrom ? ` You were closed ${count(totals.daysClosed, 'day')}, ${i.stillClosed ? `since ${fullDate(i.closedFrom)}` : dayRange(i.closedFrom, closedUntil(claim))}.` : ''}
          </p>
        </div>
      )}
    </>
  );
}

function PaymentsStep() {
  const { claim, totals, update, toast } = useClaim();
  const [date, setDate] = useState(totals.today);
  const [what, setWhat] = useState('');
  const [cents, setCents] = useState<number | null>(null);
  const insurer = shortInsurer(claim.policy.insurer) || 'your insurer';
  const add = () => {
    if (!cents) return toast('Add an amount first');
    update((c) => ({
      ...c,
      payments: [...c.payments, { id: crypto.randomUUID(), date: date || totals.today, from: c.policy.insurer || 'Your insurer', forWhat: what.trim() || 'Payment', amountCents: cents }],
    }));
    setWhat('');
    setCents(null);
  };
  return (
    <>
      <Chunk title={`Has ${insurer} paid you anything yet?`} tight>
        <Options label="Paid yet" value={claim.paidYet ? 'yes' : 'no'} options={[{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'Not yet' }]} onChange={(v) => update((c) => ({ ...c, paidYet: v === 'yes' }))} />
      </Chunk>
      {claim.paidYet && (
        <div className="panel">
          {claim.payments.map((p) => (
            <div className="prow" key={p.id}>
              <span className="d">{fullDate(p.date).replace(/, \d{4}$/, '')}</span>
              <span className="w">{p.forWhat}</span>
              <span>{money(p.amountCents)}</span>
              <TextLink
                tone="quiet"
                onClick={() => {
                  update((c) => ({ ...c, payments: c.payments.filter((x) => x.id !== p.id) }));
                  toast(`Removed ${p.forWhat.toLowerCase()}`);
                }}
              >
                Remove
              </TextLink>
            </div>
          ))}
          <div className="addrow">
            <div style={{ width: 200 }}>
              <DateField label="Date paid" value={date} onChange={setDate} />
            </div>
            <div style={{ flex: 1, minWidth: 180 }}>
              <TextField label="What it was for" value={what} onChange={setWhat} />
            </div>
            <div style={{ width: 180 }}>
              <MoneyField label="Amount" cents={cents} onChange={setCents} />
            </div>
            <Button onClick={add}>Add</Button>
          </div>
        </div>
      )}
      <div className="total-line">
        <p className="muted">Paid so far</p>
        <p className="fig">{money(totals.paidCents)}</p>
      </div>
    </>
  );
}

function ReviewStep() {
  const { claim, totals } = useClaim();
  const i = claim.incident;
  const city = claim.business.address.split(',').slice(-1)[0]?.trim();
  const cause = i.cause.split(',').slice(-1)[0]?.trim() ?? '';
  const causeText = cause ? cause[0].toUpperCase() + cause.slice(1) : '';
  const pays = claim.paidYet ? claim.payments : [];
  const allAdvances = pays.length > 0 && pays.every((p) => /advance/i.test(p.forWhat));
  const rows: [string, string, Step, string][] = [
    ['Business', [claim.business.name, city].filter(Boolean).join(', ') || 'Not added', 'business', 'Edit'],
    ['Policy', [shortInsurer(claim.policy.insurer), claim.policy.number].filter(Boolean).join(', ') || 'Not added', 'policy', 'Edit'],
    [
      'What happened',
      [causeText, i.closed && i.closedFrom ? `closed ${i.stillClosed ? `since ${fullDate(i.closedFrom)}` : dayRange(i.closedFrom, closedUntil(claim))}` : ''].filter(Boolean).join(', ') || 'Not added',
      'what-happened',
      'Edit',
    ],
    ['Receipts', claim.receipts.length ? `${count(claim.receipts.length, 'receipt')}, ${totals.receiptsToReview} to review` : 'None yet', 'receipts', totals.receiptsToReview ? `Review ${totals.receiptsToReview}` : 'Edit'],
    ['Sales', claim.sales ? `Lost income ${money(totals.lostIncomeCents)}` : 'Not imported yet', 'sales', 'Edit'],
    ['Payments', pays.length ? `${count(pays.length, allAdvances ? 'advance' : 'payment')}, ${money(totals.paidCents)}` : 'None yet', 'payments', 'Edit'],
  ];
  return (
    <>
      <div className="stack" style={{ gap: 4 }}>
        <p className="t-label">What you can claim so far</p>
        <Money cents={totals.totalClaimedCents} />
        <p className="t-cap muted">Costs and lost income. Payments are subtracted on your dashboard.</p>
      </div>
      <div className="panel">
        {rows.map(([k, v, to, l]) => (
          <div className="kv" key={k}>
            <span className="k">{k}</span>
            <span className="v">{v}</span>
            <TextLink onClick={() => navigate(`setup/${to}?return=review`)}>{l}</TextLink>
          </div>
        ))}
      </div>
    </>
  );
}
