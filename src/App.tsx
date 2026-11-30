// Routing with guards. Signed out: Create account, Sign in, Check your email.
// Signed in with setup unfinished: the setup step. Otherwise the workspace.

import { useEffect } from 'react';
import { navigate, SETUP_PATHS, useRoute } from './lib/router';
import { StoreProvider, useStore } from './lib/store';
import { CheckEmail, CreateAccount, SignIn } from './screens/Auth';
import { Landing } from './screens/Landing';
import { Join } from './screens/Join';
import { ClaimDetails } from './screens/ClaimDetails';
import { Costs } from './screens/Costs';
import { Dashboard } from './screens/Dashboard';
import { LostIncome } from './screens/LostIncome';
import { Package } from './screens/Package';
import { Payments } from './screens/Payments';
import { Requests } from './screens/Requests';
import { Sent, Tracking } from './screens/Sent';
import { Setup } from './screens/Setup';
import { AuthLayout } from './ui/AuthLayout';
import { Toast } from './ui/Toast';
import { Workspace, type NavKey } from './ui/Workspace';
import type { Claim } from './types';

const PUBLIC = ['', 'landing', 'join', 'create', 'sign-in', 'check-email'];
const WORKSPACE: Record<string, NavKey> = {
  dashboard: 'dashboard',
  costs: 'costs',
  'lost-income': 'lost-income',
  payments: 'payments',
  requests: 'dashboard',
  details: 'details',
  package: 'package',
  sent: 'dashboard',
  tracking: 'package',
};

/** Where a route should send the owner instead, or null to render it. */
function redirectFor(path: string, query: URLSearchParams, signedIn: boolean, claim: Claim | null): string | null {
  if (path === 'reset') return 'create';
  if (PUBLIC.includes(path)) return null;
  if (!signedIn || !claim) return path === '' ? 'landing' : claim ? 'sign-in' : 'create';
  const setupHome = claim.setupStep === null ? null : `setup/${SETUP_PATHS[claim.setupStep]}`;
  if (path.startsWith('setup/')) {
    const step = path.slice(6);
    if (!(SETUP_PATHS as readonly string[]).includes(step)) return setupHome ?? 'dashboard';
    if (claim.setupStep === null && !query.get('return')) return 'dashboard';
    return null;
  }
  if (path in WORKSPACE) {
    if (setupHome) return setupHome;
    if ((path === 'sent' || path === 'tracking') && !claim.sentOn) return 'package';
    return null;
  }
  return setupHome ?? 'dashboard';
}

function Routes() {
  const { path, query } = useRoute();
  const { session, claim, setClaim, setSession } = useStore();
  const target = redirectFor(path, query, session.signedIn, claim);

  useEffect(() => {
    if (path === 'reset') {
      setClaim(null);
      setSession({ signedIn: false, name: '', email: '' });
    }
    if (target) navigate(target, { replace: true });
  }, [path, target, setClaim, setSession]);

  useEffect(() => {
    const titles: Record<string, string> = {
      join: 'Join the founding owners list', create: 'Create account', 'sign-in': 'Sign in', 'check-email': 'Check your email', dashboard: 'Dashboard', costs: 'Costs and receipts',
      'lost-income': 'Lost income', payments: 'Payments', requests: 'Insurer requests', details: 'Claim details', package: 'Claim package',
      sent: 'Claim sent', tracking: 'Where your claim is',
    };
    const t = path.startsWith('setup/') ? 'Setup' : titles[path];
    document.title = t ? `${t}, Intuition` : 'Intuition';
  }, [path]);

  if (target) return null;

  if (path === '' || path === 'landing') return <Landing />;
  // One layout for the three start screens, so the sand panel keeps running between them.
  if (path === 'join' || path === 'create' || path === 'sign-in' || path === 'check-email') {
    return (
      <AuthLayout route={path}>
        {path === 'join' ? <Join /> : path === 'create' ? <CreateAccount /> : path === 'sign-in' ? <SignIn /> : <CheckEmail />}
      </AuthLayout>
    );
  }
  if (path.startsWith('setup/')) {
    return <Setup step={path.slice(6) as (typeof SETUP_PATHS)[number]} returnTo={query.get('return')} />;
  }

  const screen = (() => {
    switch (path) {
      case 'dashboard': return <Dashboard />;
      case 'costs': return <Costs key={query.get('from') ?? ''} fromPackage={query.get('from') === 'package'} />;
      case 'lost-income': return <LostIncome />;
      case 'payments': return <Payments />;
      case 'requests': return <Requests />;
      case 'details': return <ClaimDetails />;
      case 'package': return <Package />;
      case 'sent': return <Sent />;
      case 'tracking': return <Tracking />;
      default: return null;
    }
  })();
  return (
    <Workspace active={WORKSPACE[path]} routeKey={path}>
      {screen}
    </Workspace>
  );
}

export default function App({ initialClaim }: { initialClaim?: Claim | null }) {
  return (
    <StoreProvider initialClaim={initialClaim}>
      <Routes />
      <Toast />
    </StoreProvider>
  );
}
