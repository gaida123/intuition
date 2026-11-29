// One store for the claim, the session and toasts. The claim lives in localStorage (prototype);
// swap load/save for Supabase later without touching the screens.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Claim } from '../types';
import { computeTotals, type Totals } from './totals';

const CLAIM_KEY = 'intuition-claim-v2';
const SESSION_KEY = 'intuition-session-v1';

export interface Session {
  signedIn: boolean;
  name: string;
  email: string;
}

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be full or blocked; the app keeps working for this visit.
  }
}

function loadClaim(): Claim | null {
  const c = read<Claim>(CLAIM_KEY);
  return c && c.version === 2 ? c : null;
}

interface Store {
  claim: Claim | null;
  totals: Totals | null;
  session: Session;
  setClaim: (claim: Claim | null) => void;
  update: (fn: (claim: Claim) => Claim) => void;
  setSession: (s: Session) => void;
  toast: (message: string) => void;
  toastMessage: { id: number; text: string } | null;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children, initialClaim }: { children: ReactNode; initialClaim?: Claim | null }) {
  const [claim, setClaimState] = useState<Claim | null>(() => (initialClaim !== undefined ? initialClaim : loadClaim()));
  const [session, setSessionState] = useState<Session>(
    () => read<Session>(SESSION_KEY) ?? { signedIn: initialClaim ? true : false, name: '', email: '' },
  );
  const [toastMessage, setToast] = useState<{ id: number; text: string } | null>(null);
  const toastId = useRef(0);

  useEffect(() => write(CLAIM_KEY, claim), [claim]);
  useEffect(() => write(SESSION_KEY, session), [session]);

  const update = useCallback((fn: (c: Claim) => Claim) => setClaimState((c) => (c ? fn(c) : c)), []);
  const toast = useCallback((text: string) => {
    toastId.current += 1;
    setToast({ id: toastId.current, text });
  }, []);

  const totals = useMemo(() => (claim ? computeTotals(claim) : null), [claim]);

  const value = useMemo<Store>(
    () => ({ claim, totals, session, setClaim: setClaimState, update, setSession: setSessionState, toast, toastMessage }),
    [claim, totals, session, update, toast, toastMessage],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside StoreProvider');
  return s;
}

/** For screens that only render once a claim exists (the router guarantees it). */
export function useClaim() {
  const s = useStore();
  if (!s.claim || !s.totals) throw new Error('No claim loaded');
  return { ...s, claim: s.claim, totals: s.totals };
}
