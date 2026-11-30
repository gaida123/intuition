// PostgreSQL persistence for fictional demo claims, with a local offline fallback.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Claim } from '../types';
import { computeTotals, type Totals } from './totals';
import { loadSavedClaim, persistClaim, removeSavedClaim } from './persistence';

const CLAIM_KEY = 'intuition-claim-v2';
const SESSION_KEY = 'intuition-session-v1';
const SYNC_KEY = 'intuition-claim-synced-v1';
const RESET_KEY = 'intuition-pending-reset-v1';
const DIRTY_KEY = 'intuition-claim-dirty-v1';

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
  const claimRef = useRef(claim);
  const sessionRef = useRef(session);
  const revision = useRef(0);
  const [loadedEmail, setLoadedEmail] = useState('');
  const [reconnect, setReconnect] = useState(0);
  const lastSaved = useRef('');

  useEffect(() => {
    claimRef.current = claim;
    write(CLAIM_KEY, claim);
  }, [claim]);
  useEffect(() => write(SESSION_KEY, session), [session]);
  useEffect(() => {
    const online = () => setReconnect((v) => v + 1);
    window.addEventListener('online', online);
    return () => window.removeEventListener('online', online);
  }, []);

  const toast = useCallback((text: string) => {
    toastId.current += 1;
    setToast({ id: toastId.current, text });
  }, []);

  const setSession = useCallback((next: Session) => {
    if (!next.signedIn || !sessionRef.current.signedIn || sessionRef.current.email !== next.email) setLoadedEmail('');
    sessionRef.current = next;
    write(SESSION_KEY, next);
    setSessionState(next);
  }, []);

  const setClaim = useCallback((next: Claim | null) => {
    revision.current += 1;
    if (next === null && (claimRef.current || sessionRef.current.signedIn)) {
      const email = claimRef.current?.owner.email || sessionRef.current.email;
      write(RESET_KEY, email);
      void removeSavedClaim(email).then(() => write(RESET_KEY, null)).catch(() => {
        toast('Demo reset is saved on this device. Connect again to remove the server copy.');
      });
      write(SYNC_KEY, null);
      write(DIRTY_KEY, null);
      lastSaved.current = '';
      setLoadedEmail('');
    }
    claimRef.current = next;
    write(CLAIM_KEY, next);
    setClaimState(next);
  }, [toast]);

  const update = useCallback((fn: (c: Claim) => Claim) => {
    revision.current += 1;
    setClaimState((c) => {
      const next = c ? fn(c) : c;
      claimRef.current = next;
      write(CLAIM_KEY, next);
      if (next) write(DIRTY_KEY, next.owner.email);
      return next;
    });
  }, []);

  useEffect(() => {
    if (!session.signedIn || !session.email) return;
    let cancelled = false;
    const atRevision = revision.current;
    const email = session.email;
    const hydrate = async () => {
      const pendingReset = read<string>(RESET_KEY);
      if (pendingReset) {
        await removeSavedClaim(pendingReset);
        write(RESET_KEY, null);
      }
      const saved = await loadSavedClaim(email);
      if (cancelled) return;
      const local = claimRef.current;
      const dirty = local?.owner.email === email && read<string>(DIRTY_KEY) === email;
      // Preserve edits made during the load or during an offline session.
      if (saved && atRevision === revision.current && !dirty) {
        claimRef.current = saved;
        setClaimState(saved);
        lastSaved.current = JSON.stringify(saved);
        write(SYNC_KEY, lastSaved.current);
      }
      setLoadedEmail(email);
    };
    void hydrate().catch(() => {
      if (!cancelled) {
        setLoadedEmail(email);
        toast('Using this device’s saved demo claim. Server saving is unavailable.');
      }
    });
    return () => { cancelled = true; };
  }, [session.signedIn, session.email, toast, reconnect]);

  useEffect(() => {
    if (!session.signedIn || loadedEmail !== session.email || !claim || claim.owner.email !== session.email) return;
    const json = JSON.stringify(claim);
    if (lastSaved.current === json) return;
    const timeout = setTimeout(() => {
      void persistClaim(claim).then(() => {
        lastSaved.current = json;
        write(SYNC_KEY, json);
        if (JSON.stringify(claimRef.current) === json) write(DIRTY_KEY, null);
      }).catch(() => {
        write(DIRTY_KEY, claim.owner.email);
        toast('Changes are saved on this device only. Server saving is unavailable.');
      });
    }, 500);
    return () => clearTimeout(timeout);
  }, [claim, session.signedIn, session.email, loadedEmail, toast, reconnect]);

  const totals = useMemo(() => (claim ? computeTotals(claim) : null), [claim]);

  const value = useMemo<Store>(
    () => ({ claim, totals, session, setClaim, update, setSession, toast, toastMessage }),
    [claim, totals, session, setClaim, setSession, update, toast, toastMessage],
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
