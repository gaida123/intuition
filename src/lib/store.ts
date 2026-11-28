// Claim state for the prototype, saved in localStorage. The shape matches supabase/schema.sql
// so this module is the only place to change when moving to Supabase.

import { useCallback, useEffect, useState } from 'react';
import type { Claim } from '../types';
import { todayIso } from './dates';

const STORAGE_KEY = 'intuition-claim-v1';

export function emptyClaim(): Claim {
  return {
    businessName: '',
    ownerName: '',
    industry: '',
    insurer: '',
    policyNumber: '',
    claimNumber: '',
    adjusterName: '',
    adjusterEmail: '',
    adjusterPhone: '',
    deductibleCents: null,
    propertyLimitCents: null,
    biLimitCents: null,
    proofOfLossDays: null,
    cause: '',
    description: '',
    lossDate: '',
    closedFrom: '',
    closedTo: '',
    costs: [],
    sales: [],
    stoppedCosts: [],
    growthOverride: null,
    growthNote: '',
    payments: [],
    requests: [],
    createdAt: todayIso(),
  };
}

function load(): Claim | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return { ...emptyClaim(), ...(JSON.parse(raw) as Partial<Claim>) };
  } catch {
    return null;
  }
}

export function useClaim() {
  const [claim, setClaim] = useState<Claim | null>(load);

  useEffect(() => {
    try {
      if (claim) localStorage.setItem(STORAGE_KEY, JSON.stringify(claim));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Storage full or blocked: the app keeps working in memory.
    }
  }, [claim]);

  const update = useCallback((patch: Partial<Claim> | ((c: Claim) => Partial<Claim>)) => {
    setClaim((current) => {
      const base = current ?? emptyClaim();
      const next = typeof patch === 'function' ? patch(base) : patch;
      return { ...base, ...next };
    });
  }, []);

  return { claim, setClaim, update };
}
