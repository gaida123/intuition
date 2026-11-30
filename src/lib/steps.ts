// The claim from start to finish in plain words. Steps finish in order: the first one not done is where the claim is now.

import type { Claim, TrackingStage } from '../types';
import { count, day, shortInsurer } from './format';
import type { Totals } from './totals';

export type StepState = 'done' | 'now' | 'later';

export interface ClaimStep {
  title: string;
  note: string;
  state: StepState;
}

const STAGE_ORDER: TrackingStage[] = ['sent', 'received', 'review', 'decision', 'paid'];

export function claimSteps(claim: Claim, totals: Totals): ClaimStep[] {
  const name = shortInsurer(claim.policy.insurer);
  const sent = Boolean(claim.sentOn);
  const at = sent ? STAGE_ORDER.indexOf(claim.stage) : -1;
  const fixes = totals.blockers.length;
  const ready = sent || (fixes === 0 && totals.totalClaimedCents > 0);

  const steps = [
    {
      title: 'Get your claim ready',
      note: ready ? 'All ready.' : fixes ? `${count(fixes, 'thing')} left to fix.` : 'Add your receipts and sales.',
      done: ready,
    },
    {
      title: `Send your claim to ${name || 'your insurer'}`,
      note: sent
        ? `Sent ${day(claim.sentOn ?? '')}.`
        : claim.policy.proofOfLossDue
          ? `Send it by ${day(claim.policy.proofOfLossDue)}.`
          : 'Send it when it is ready.',
      done: sent,
    },
    {
      title: `${name || 'Your insurer'} gets your claim`,
      note: 'We tell you when it arrives.',
      done: at >= 1,
    },
    {
      title: `${name || 'Your insurer'} checks it and decides`,
      note: 'They may ask you a few questions.',
      done: at >= 3,
    },
    {
      title: 'You get paid',
      note: totals.paidCents > 0 ? 'They send you the rest of the money.' : 'They send you the money.',
      done: at >= 4,
    },
  ];

  const now = steps.findIndex((s) => !s.done);
  return steps.map((s, k) => ({
    title: s.title,
    note: s.note,
    state: now === -1 || k < now ? 'done' : k === now ? 'now' : 'later',
  }));
}
