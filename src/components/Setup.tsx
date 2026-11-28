import { useState } from 'react';
import type { Claim } from '../types';
import { emptyClaim } from '../lib/store';
import { buildDemoClaim } from '../lib/demoLoader';

const FLOW = [
  ['Tell us about the business and policy', 'Or upload your policy and let AI fill it in.'],
  ['Upload your documents', 'Receipts, invoices, your sales export and any insurer letters.'],
  ['Get your claim dashboard', 'Every number, deadline and next step in one place, plus a PDF for your adjuster.'],
];

export default function Setup({ onCreate }: { onCreate: (c: Claim) => void }) {
  const [loading, setLoading] = useState(false);

  const loadDemo = async () => {
    setLoading(true);
    try {
      onCreate({ ...(await buildDemoClaim()), onboarding: 0 });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="setup">
      <div className="hero">
        <div className="logo" style={{ justifyContent: 'center', padding: 0 }}>
          <span className="logo-mark">i</span> Intuition
        </div>
        <h1>Get your business claim filed, tracked and paid.</h1>
        <p>Answer a few questions, upload your documents, and get one dashboard with everything your claim needs.</p>
      </div>

      <ol className="flow">
        {FLOW.map(([title, text], i) => (
          <li key={title}>
            <span className="step-n">{i + 1}</span>
            <div>
              <strong>{title}</strong>
              <p>{text}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="grid-2">
        <div className="card stack">
          <h2>Start your claim</h2>
          <p style={{ color: 'var(--ink-2)' }}>About 10 minutes with your documents to hand. It saves as you go.</p>
          <button className="btn primary" style={{ alignSelf: 'flex-start' }} onClick={() => onCreate({ ...emptyClaim(), onboarding: 0 })}>
            Start my claim
          </button>
        </div>
        <div className="card stack">
          <h2>Try the demo</h2>
          <p style={{ color: 'var(--ink-2)' }}>Maya's Cafe flooded after a pipe burst and closed for 3 weeks. Walk through each step with her details filled in. Fictional business and numbers.</p>
          <button className="btn" style={{ alignSelf: 'flex-start' }} onClick={loadDemo} disabled={loading}>
            {loading ? 'Loading demo...' : "Open Maya's Cafe demo"}
          </button>
        </div>
      </div>
    </div>
  );
}
