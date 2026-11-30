import type { Claim } from '../types';

let chain: Promise<unknown> = Promise.resolve();
let activeEmail = '';

export async function checked(response: Response) {
  if (!response.ok) throw new Error(`Demo storage returned ${response.status}`);
  return response;
}

/** Serialize session changes and writes so a delayed PUT cannot undo a reset. */
export function withDemoSession<T>(email: string, action: () => Promise<T>): Promise<T> {
  const run = chain.catch(() => undefined).then(async () => {
    if (!email) throw new Error('Open the demo email link first.');
    if (activeEmail !== email) {
      await checked(await fetch('/api/demo-session', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      }));
      activeEmail = email;
    }
    return action();
  });
  chain = run;
  return run;
}

export function loadSavedClaim(email: string): Promise<Claim | null> {
  return withDemoSession(email, async () => {
    const response = await checked(await fetch(`/api/claim?email=${encodeURIComponent(email)}`));
    return ((await response.json()) as { claim: Claim | null }).claim;
  });
}

export function persistClaim(claim: Claim): Promise<void> {
  return withDemoSession(claim.owner.email, async () => {
    await checked(await fetch('/api/claim', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: claim }),
    }));
  });
}

export function removeSavedClaim(email: string): Promise<void> {
  return withDemoSession(email, async () => {
    await checked(await fetch('/api/claim', { method: 'DELETE' }));
  });
}
