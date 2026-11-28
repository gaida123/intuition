import { useEffect, useMemo, useState } from 'react';
import { useClaim } from './lib/store';
import { computeTotals } from './lib/claimTotals';
import { aiAvailable } from './lib/ai';
import Setup from './components/Setup';
import Home from './components/Home';
import Costs from './components/Costs';
import LostIncome from './components/LostIncome';
import Payments from './components/Payments';
import Package from './components/Package';
import ClaimDetails from './components/ClaimDetails';
import Wizard from './components/Wizard';

export type Screen = 'home' | 'costs' | 'income' | 'payments' | 'package' | 'details';

const NAV: { id: Screen; label: string }[] = [
  { id: 'home', label: 'Dashboard' },
  { id: 'costs', label: 'Costs and receipts' },
  { id: 'income', label: 'Lost income' },
  { id: 'payments', label: 'Payments' },
  { id: 'package', label: 'Claim package' },
  { id: 'details', label: 'Claim details' },
];

export default function App() {
  const { claim, setClaim, update } = useClaim();
  const [screen, setScreen] = useState<Screen>('home');
  const [ai, setAi] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    aiAvailable().then(setAi);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const totals = useMemo(() => (claim ? computeTotals(claim) : null), [claim]);

  if (!claim || !totals) {
    return <Setup onCreate={(c) => { setClaim(c); setScreen('home'); }} />;
  }

  const notify = (msg: string) => setToast(msg);
  const toastEl = toast && <div className="toast" role="status">{toast}</div>;

  if (claim.onboarding !== undefined) {
    return (
      <>
        <Wizard
          claim={claim}
          totals={totals}
          update={update}
          ai={ai}
          notify={notify}
          finish={() => { update({ onboarding: undefined }); setScreen('home'); window.scrollTo({ top: 0 }); }}
        />
        {toastEl}
      </>
    );
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="logo">
          <span className="logo-mark">i</span> Intuition
        </div>
        <div className="biz">
          <strong>{claim.businessName || 'Your business'}</strong>
          {claim.claimNumber ? `Claim ${claim.claimNumber}` : 'No claim number yet'}
        </div>
        {NAV.map((n) => (
          <button key={n.id} className={`nav-btn ${screen === n.id ? 'active' : ''}`} onClick={() => setScreen(n.id)}>
            {n.label}
            {n.id === 'costs' && totals.unconfirmedCount > 0 && <span className="nav-badge">{totals.unconfirmedCount}</span>}
          </button>
        ))}
        <div className="sidebar-foot">
          <span>
            AI reading: <span className={`pill ${ai ? 'good' : 'quiet'}`}>{ai ? 'on' : 'off'}</span>
          </span>
          {claim.isDemo && <span className="pill brand">Demo data</span>}
          <span>Prototype · data stays in this browser</span>
        </div>
      </aside>

      <main className="main">
        {screen === 'home' && <Home claim={claim} totals={totals} go={setScreen} update={update} />}
        {screen === 'costs' && <Costs claim={claim} totals={totals} update={update} ai={ai} notify={notify} />}
        {screen === 'income' && <LostIncome claim={claim} totals={totals} update={update} notify={notify} />}
        {screen === 'payments' && <Payments claim={claim} totals={totals} update={update} ai={ai} notify={notify} />}
        {screen === 'package' && <Package claim={claim} totals={totals} update={update} notify={notify} />}
        {screen === 'details' && (
          <ClaimDetails
            claim={claim}
            update={update}
            notify={notify}
            onReset={() => { setClaim(null); setScreen('home'); }}
          />
        )}
      </main>
      {toastEl}
    </div>
  );
}
