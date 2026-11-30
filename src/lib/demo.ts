// Builds the Ruben's Store demo claim from src/data/rubens-store.json (the handoff's demo-data.json).
// Every number comes from the JSON; nothing here is typed twice.

import data from '../data/rubens-store.json';
import type { Claim, CostAnswer } from '../types';
import { fullDate } from './format';

const c = (dollars: number) => Math.round(dollars * 100);

export const DEMO_EMAIL = data.owner.email;
export const DEMO_NAME = data.owner.name;

export function demoClaim(): Claim {
  const src = data.policy.sources as Record<string, string>;
  return {
    version: 2,
    owner: { name: data.owner.name, email: data.owner.email },
    business: { ...data.business },
    policy: {
      insurer: data.insurer.name,
      number: data.policy.number,
      deductibleCents: c(data.policy.deductible),
      interruptionLimitCents: c(data.policy.businessInterruptionLimit),
      propertyLimitCents: c(data.policy.propertyDamageLimit),
      proofOfLossDue: data.policy.proofOfLossDue,
      file: data.policy.file,
      pagesRead: data.policy.pagesRead,
      sources: {
        insurer: src['Insurance company'],
        number: src['Policy number'],
        deductibleCents: src['Deductible'],
        interruptionLimitCents: src['Business interruption limit'],
        propertyLimitCents: src['Property damage limit'],
        proofOfLossDue: src['Proof of loss due'],
      },
    },
    claimNumber: data.claim.number,
    adjuster: { ...data.claim.adjuster },
    incident: {
      cause: data.incident.cause,
      dateOfLoss: data.incident.dateOfLoss,
      description: data.incident.description,
      closed: true,
      closedFrom: data.incident.closedFrom,
      reopened: data.incident.reopened,
      stillClosed: false,
      photos: [],
    },
    receipts: data.receipts.map((r) => ({
      id: `r${r.id}`,
      date: r.date,
      description: r.description,
      amountCents: r.amount === null ? null : c(r.amount),
      file: r.file,
      category: r.category,
      policyMatch: r.policyMatch,
      why: r.why,
      confirmed: r.confirmed,
    })),
    paidYet: true,
    payments: data.payments.map((p, i) => ({
      id: `p${i + 1}`,
      date: p.date,
      from: p.from,
      forWhat: p.for,
      amountCents: c(p.amount),
    })),
    sales: {
      file: data.sales.file,
      daysImported: data.sales.daysImported,
      range: data.sales.range,
      growth: data.sales.growthVsLastYear,
      normalWeekCents: c(data.sales.normalWeek),
      daily: data.sales.daily.map((d) => {
        const usual = (d as { usual?: number }).usual;
        return usual === undefined
          ? { date: d.date, actualCents: c(d.actual) }
          : { date: d.date, actualCents: c(d.actual), usualCents: c(usual) };
      }),
    },
    costQuestions: data.costQuestions.map((q) => ({ ...q })),
    costAnswers: data.costQuestionsAnswered.map((a) => a.answer as CostAnswer),
    requests: data.insurerRequests.map((r, i) => {
      const x = r as typeof r & { due?: string; draftAnswer?: string; answer?: string; attachments?: string[]; sentOn?: string };
      return {
        id: `q${i + 1}`,
        question: x.question,
        askedBy: x.askedBy,
        askedOn: x.askedOn,
        why: x.why,
        due: x.due ?? null,
        status: x.status as 'open' | 'answered',
        answer: x.answer ?? x.draftAnswer ?? '',
        attachments: x.attachments ?? [],
        sentOn: x.sentOn ?? null,
      };
    }),
    setupStep: 0,
    sentOn: null,
    stage: 'sent',
    emailDelivery: null,
    followUps: [],
    demoToday: data.today,
  };
}

/** What receipt-0412 turns out to be once its total is typed, from the demo data. */
export function demoAfterTotal(file: string): { description: string; category: string } | null {
  const r = data.receipts.find((x) => x.file === file) as { afterTotalEntered?: { description: string; category: string } } | undefined;
  return r?.afterTotalEntered ?? null;
}

/** A fresh claim for someone who signs up with their own details. */
export function emptyClaim(name: string, email: string): Claim {
  return {
    version: 2,
    owner: { name, email },
    business: { name: '', type: 'Grocery store', hours: '', address: '', phone: '' },
    policy: {
      insurer: '',
      number: '',
      deductibleCents: null,
      interruptionLimitCents: null,
      propertyLimitCents: null,
      proofOfLossDue: '',
      file: null,
      pagesRead: null,
      sources: {},
    },
    claimNumber: '',
    adjuster: { name: '', email: '' },
    incident: { cause: 'Water, burst pipe', dateOfLoss: '', description: '', closed: true, closedFrom: '', reopened: '', stillClosed: false, photos: [] },
    receipts: [],
    paidYet: false,
    payments: [],
    sales: null,
    costQuestions: data.costQuestions.map((q) => ({ ...q })),
    costAnswers: [],
    requests: [],
    setupStep: 0,
    sentOn: null,
    stage: 'sent',
    followUps: [],
    emailDelivery: null,
  };
}

export const DEMO_SUMMARY = `${data.business.name}, ${fullDate(data.incident.dateOfLoss)}`;
