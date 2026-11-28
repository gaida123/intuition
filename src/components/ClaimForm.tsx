import type { Claim } from '../types';
import { LOSS_CAUSES } from '../types';
import { MoneyField } from './common';

export type FormSection = 'business' | 'policy' | 'loss';

type TextKey = {
  [K in keyof Claim]-?: Claim[K] extends string ? K : never;
}[keyof Claim];

const TITLES: Record<FormSection, string> = {
  business: 'Your business',
  policy: 'Insurer and policy',
  loss: 'What happened',
};

export function ClaimForm({ value, onChange, sections = ['business', 'policy', 'loss'], titles = true }: { value: Claim; onChange: (patch: Partial<Claim>) => void; sections?: FormSection[]; titles?: boolean }) {
  const field = (key: TextKey, label: string, type = 'text', placeholder = '') => (
    <label className="field">
      {label}
      <input type={type} value={value[key] as string} placeholder={placeholder} onChange={(e) => onChange({ [key]: e.target.value })} />
    </label>
  );

  return (
    <div className="stack" style={{ gap: 22 }}>
      {sections.map((s) => (
        <div key={s}>
          {titles && <h3 style={{ marginBottom: 12 }}>{TITLES[s]}</h3>}
          {s === 'business' && (
            <div className="form-grid">
              {field('businessName', 'Business name', 'text', "e.g. Maya's Cafe")}
              {field('ownerName', 'Your name')}
              {field('industry', 'Type of business', 'text', 'Cafe, restaurant, retail...')}
            </div>
          )}
          {s === 'policy' && (
            <div className="form-grid">
              {field('insurer', 'Insurance company')}
              {field('policyNumber', 'Policy number')}
              {field('claimNumber', 'Claim number', 'text', 'From your insurer')}
              {field('adjusterName', "Adjuster's name")}
              {field('adjusterEmail', "Adjuster's email", 'email')}
              {field('adjusterPhone', "Adjuster's phone", 'tel')}
              <MoneyField label="Deductible (CAD)" value={value.deductibleCents} onChange={(c) => onChange({ deductibleCents: c })} placeholder="Optional" />
              <MoneyField label="Property damage limit (CAD)" value={value.propertyLimitCents} onChange={(c) => onChange({ propertyLimitCents: c })} placeholder="Optional" />
              <MoneyField label="Business interruption limit (CAD)" value={value.biLimitCents} onChange={(c) => onChange({ biLimitCents: c })} placeholder="Optional" />
              <label className="field">
                Days to send proof of loss
                <input
                  inputMode="numeric"
                  placeholder="Usually 30"
                  value={value.proofOfLossDays ?? ''}
                  onChange={(e) => {
                    const n = Number.parseInt(e.target.value, 10);
                    onChange({ proofOfLossDays: Number.isFinite(n) && n > 0 ? n : null });
                  }}
                />
              </label>
            </div>
          )}
          {s === 'loss' && (
            <div className="form-grid">
              <label className="field">
                What caused the damage?
                <select value={value.cause} onChange={(e) => onChange({ cause: e.target.value })}>
                  <option value="">Choose one</option>
                  {Object.entries(LOSS_CAUSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </label>
              {field('lossDate', 'Date of loss', 'date')}
              {field('closedFrom', 'Closed from', 'date')}
              {field('closedTo', 'Closed until (or expected)', 'date')}
              <label className="field full">
                In a few sentences, what happened?
                <textarea rows={3} value={value.description} placeholder="e.g. A pipe burst overnight and flooded the front of the shop." onChange={(e) => onChange({ description: e.target.value })} />
              </label>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
