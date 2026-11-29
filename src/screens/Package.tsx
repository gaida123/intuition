// Claim package: what still blocks sending, what is in the package, and the final block that sends it.
// Nothing goes to the insurer without the owner ticking "I confirm these details are true".

import { useState } from 'react';
import { addDays } from '../lib/dates';
import { downloadPackage } from '../lib/download';
import { count, day, firstName, money, moneyWhole, shortInsurer } from '../lib/format';
import { navigate } from '../lib/router';
import { useClaim } from '../lib/store';
import { Button, Checkbox, Money, PageHeader, Pill, TextLink } from '../ui/controls';
import { Icon } from '../ui/icons';
import { askedFor } from '../ui/KeyDates';
import { Dialog, useOverlay } from '../ui/overlay';

export const FOLLOW_UP_DAYS = 14;
const SECTIONS_IN_PACKAGE = 6;

export function Package() {
  const { claim, totals, update, toast } = useClaim();
  const confirm = useOverlay();
  const [ticked, setTicked] = useState(false);
  const [showError, setShowError] = useState(false);
  const insurer = shortInsurer(claim.policy.insurer) || 'your insurer';
  const p = claim.policy;
  const n = totals.receiptsToReview;
  const fixes = totals.blockers;
  const ready = fixes.length === 0;
  const pays = claim.paidYet ? claim.payments : [];
  const allAdvances = pays.length > 0 && pays.every((x) => /advance/i.test(x.forWhat));
  const i = claim.incident;
  const policyReady = Boolean(p.insurer && p.number);
  const sent = Boolean(claim.sentOn);

  const toCosts = () => navigate('costs?from=package');
  const download = async () => {
    try {
      await downloadPackage(claim, sent ? 'sent' : 'draft');
    } catch {
      toast('We could not build the PDF. Try again.');
    }
  };

  const send = () => {
    if (!ticked) return setShowError(true);
    update((c) => ({ ...c, sentOn: totals.today, stage: 'sent' }));
    confirm.close(() => navigate('sent'));
  };

  const reminder = addDays(totals.today, FOLLOW_UP_DAYS);

  return (
    <>
      <PageHeader title="Claim package" action={<Button onClick={() => void download()}>{sent ? 'Download' : 'Download draft PDF'}</Button>} />

      {!ready && (
        <div className="section">
          <h2 className="t-head">{count(fixes.length, 'thing')} to fix before sending</h2>
          <div className="todo">
            {fixes.map((f, k) =>
              f.kind === 'request' ? (
                <div className="it" key={f.request.id}>
                  <span className="num">{k + 1}</span>
                  <span className="tx">
                    <span className="t-sub">Send your answer to {firstName(f.request.askedBy)}</span>
                    <span className="muted">
                      About your {askedFor(f.request.question) ?? 'request'}.{f.request.due ? ` Due ${day(f.request.due)}.` : ''}
                    </span>
                  </span>
                  <Button primary width={184} onClick={() => navigate('requests')}>Open request</Button>
                </div>
              ) : (
                <div className="it" key="receipts">
                  <span className="num">{k + 1}</span>
                  <span className="tx">
                    <span className="t-sub">Review {count(f.count, 'receipt')}</span>
                    <span className="muted">Confirm the policy match on each one.</span>
                  </span>
                  <Button primary width={184} onClick={toCosts}>Review receipts</Button>
                </div>
              ),
            )}
          </div>
        </div>
      )}

      <div className="section">
        <h2 className="t-head">In the package</h2>
        <div className="pkg">
          <div className="bx">
            <div className="top">
              <Icon name="receipts" />
              <p className="t-sub">Costs and receipts</p>
              {n ? <Pill tone="warn">{n} to review</Pill> : <Pill tone="ok">Ready</Pill>}
            </div>
            <Money cents={totals.costsCents} size="m" />
            <p className="muted">{count(claim.receipts.length, 'receipt')}, {n ? `${n} still to review.` : 'all confirmed by you.'}</p>
            <TextLink tone="blue" onClick={toCosts}>{n ? `Review ${count(n, 'receipt')}` : 'View receipts'}</TextLink>
          </div>
          <div className="bx">
            <div className="top">
              <Icon name="lost" />
              <p className="t-sub">Lost income</p>
              {claim.sales ? <Pill tone="ok">Ready</Pill> : <Pill tone="warn">Add sales</Pill>}
            </div>
            <Money cents={totals.lostIncomeCents} size="m" />
            <p className="muted">
              {i.closed && i.closedFrom ? `${count(totals.daysClosed, 'day')} closed, ${day(i.closedFrom)} to ${i.stillClosed ? 'today' : i.reopened.slice(0, 7) === i.closedFrom.slice(0, 7) ? String(Number(i.reopened.slice(8))) : day(i.reopened)}.` : 'Your business did not close.'}
            </p>
            <TextLink tone="blue" onClick={() => navigate('lost-income')}>Review lost income</TextLink>
          </div>
          <div className="bx">
            <div className="top">
              <Icon name="payments" />
              <p className="t-sub">Payments received</p>
              <Pill tone="ok">Ready</Pill>
            </div>
            <Money cents={totals.paidCents} size="m" />
            <p className="muted">{pays.length ? `${count(pays.length, allAdvances ? 'advance' : 'payment')}, not taken off the total.` : 'None yet.'}</p>
            <TextLink tone="blue" onClick={() => navigate('payments')}>Review payments</TextLink>
          </div>
          <div className="bx">
            <div className="top">
              <Icon name="shield" />
              <p className="t-sub">Business and policy</p>
              {policyReady ? <Pill tone="ok">Ready</Pill> : <Pill tone="warn">Add details</Pill>}
            </div>
            <p className="whole">{p.interruptionLimitCents !== null ? moneyWhole(p.interruptionLimitCents) : 'No limit added'}</p>
            <p className="muted">Interruption limit{p.deductibleCents !== null ? `, ${moneyWhole(p.deductibleCents)} deductible` : ''}.</p>
            <TextLink tone="blue" onClick={() => navigate('details')}>Edit policy details</TextLink>
          </div>
        </div>
      </div>

      <section className="final on-deep" aria-label="Send">
        <div className="col">
          <p>Total being claimed</p>
          <Money cents={totals.totalClaimedCents} />
          <div className="rows">
            <div className="r"><span>Costs and receipts</span><span>{money(totals.costsCents)}</span></div>
            <div className="r"><span>Lost income</span><span>{money(totals.lostIncomeCents)}</span></div>
          </div>
        </div>
        <div className="col">
          <h2 className="t-head">Sends to {insurer}</h2>
          <div className="rows">
            <div className="r"><span>Adjuster</span><span>{claim.adjuster.name || 'Not assigned yet'}</span></div>
            <div className="r"><span>Claim number</span><span>{claim.claimNumber || 'Not assigned yet'}</span></div>
            <div className="r"><span>Policy</span><span>{p.number || 'Not added'}</span></div>
            <div className="r"><span>Includes</span><span>{SECTIONS_IN_PACKAGE} sections, {count(claim.receipts.length, 'receipt')}</span></div>
          </div>
          {sent ? (
            <>
              <p>Sent {day(claim.sentOn!)}. Anything you add now goes as a follow-up.</p>
              <div>
                <Button inverse onClick={() => navigate('tracking')}>See where your claim is</Button>
              </div>
            </>
          ) : ready ? (
            <>
              <p>Everything is ready to send.</p>
              <div>
                <Button inverse onClick={() => { setTicked(false); setShowError(false); confirm.open(true); }}>Review and send</Button>
              </div>
            </>
          ) : (
            <p>You can send once {fixes.length === 1 ? 'the fix is' : `the ${fixes.length} fixes are`} done.</p>
          )}
        </div>
      </section>

      {confirm.isOpen && (
        <Dialog
          title="Send your claim"
          caption={`${insurer[0].toUpperCase()}${insurer.slice(1)} usually confirms receipt by email. If nothing arrives, we remind you to follow up on ${day(reminder)}.`}
          closing={confirm.closing}
          onClose={() => confirm.close()}
          footer={
            <>
              <Button width={160} onClick={() => confirm.close()}>Cancel</Button>
              <Button primary width={160} onClick={send}>Send claim</Button>
            </>
          }
        >
          <div className="r"><span className="muted">To</span><span>{[claim.adjuster.name, insurer].filter(Boolean).join(', ')}</span></div>
          <div className="r"><span className="muted">Claim</span><span>{[claim.claimNumber, p.number && `policy ${p.number}`].filter(Boolean).join(', ') || 'Not assigned yet'}</span></div>
          <div className="r" style={{ borderBottom: 0 }}><span className="muted">Total claim</span><span>{money(totals.totalClaimedCents)}</span></div>
          <div style={{ padding: '12px 0 20px' }}>
            <TextLink onClick={() => confirm.close()}>Preview the package</TextLink>
          </div>
          <div className="stack" style={{ borderTop: '1px solid var(--stroke-subtle)', padding: '16px 0 12px', gap: 6 }}>
            <Checkbox checked={ticked} onChange={(v) => { setTicked(v); if (v) setShowError(false); }}>I confirm these details are true</Checkbox>
            {showError && !ticked && <p className="err" role="alert">Tick the box to confirm before you send.</p>}
          </div>
        </Dialog>
      )}
    </>
  );
}
