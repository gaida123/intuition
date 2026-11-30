// Dashboard to-do list: the next things to do, built from the claim. Finished items drop off the list.

import type { Claim } from '../types';
import { count, firstName, inDays, shortInsurer } from './format';
import type { Totals } from './totals';
import { askedFor } from '../ui/KeyDates';

export interface TodoItem {
  key: string;
  title: string;
  note: string;
  action: string;
  to: string;
}

export function todoItems(claim: Claim, totals: Totals): TodoItem[] {
  const items: TodoItem[] = [];
  for (const r of totals.openRequests) {
    const what = askedFor(r.question);
    items.push({
      key: `request-${r.id}`,
      title: `Send your answer to ${firstName(r.askedBy) || 'your insurer'}`,
      note: (what ? `They want your ${what}.` : 'They asked you a question.') + (r.due ? ` Due ${inDays(r.due, totals.today)}.` : ''),
      action: `Answer ${firstName(r.askedBy) || 'your insurer'}`,
      to: 'requests',
    });
  }
  if (totals.receiptsToReview > 0) {
    items.push({
      key: 'receipts',
      title: `Review ${count(totals.receiptsToReview, 'receipt')}`,
      note: 'Check each one is right, then confirm it.',
      action: 'Review receipts',
      to: 'costs',
    });
  }
  if (!(claim.policy.insurer && claim.policy.number)) {
    items.push({
      key: 'policy',
      title: 'Add your insurance policy',
      note: 'Upload it and we fill in the details for you.',
      action: 'Add policy',
      to: 'setup/policy?return=dashboard',
    });
  }
  if (!claim.sales) {
    items.push({
      key: 'sales',
      title: 'Add your past sales',
      note: 'We use them to work out the money you lost while closed.',
      action: 'Add sales',
      to: 'lost-income',
    });
  }
  const left = claim.costQuestions.length - claim.costAnswers.length;
  if (left > 0) {
    items.push({
      key: 'bills',
      title: `Answer ${count(left, 'question')} about your bills`,
      note: 'Tell us which bills you kept paying while closed.',
      action: 'Answer questions',
      to: 'lost-income',
    });
  }
  if (!claim.sentOn) {
    items.push({
      key: 'send',
      title: `Send your claim to ${shortInsurer(claim.policy.insurer) || 'your insurer'}`,
      note: items.length
        ? 'Finish the items above first.'
        : claim.policy.proofOfLossDue
          ? `Everything is ready. Due ${inDays(claim.policy.proofOfLossDue, totals.today)}.`
          : 'Everything is ready to send.',
      action: 'Review and send',
      to: 'package',
    });
  }
  return items;
}
