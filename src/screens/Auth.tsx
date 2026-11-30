// Create account, Sign in, Check your email. Passwordless: we email a magic link.
// In this prototype "Open email" stands in for clicking the link.

import { useState, type FormEvent, type ReactNode } from 'react';
import { DEMO_EMAIL, DEMO_NAME, demoClaim, emptyClaim } from '../lib/demo';
import { navigate, SETUP_PATHS } from '../lib/router';
import { useStore } from '../lib/store';
import { Button, TextField, TextLink } from '../ui/controls';
import { Logo, Rings } from '../ui/icons';

const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className="auth">
      <div className="art" aria-hidden="true">
        <Rings />
        <p className="t-head">You own your data. We work for you, not the insurer.</p>
      </div>
      <div className="side-form">
        <div className="top">
          <Logo />
        </div>
        <div className="form enter-rise">{children}</div>
      </div>
    </div>
  );
}

export function CreateAccount() {
  const { session, setSession } = useStore();
  const [name, setName] = useState(session.name || DEMO_NAME);
  const [email, setEmail] = useState(session.email || DEMO_EMAIL);
  const [error, setError] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!isEmail(email)) return setError('Type the email address you want the link sent to.');
    setSession({ signedIn: false, name: name.trim(), email: email.trim() });
    navigate('check-email');
  };
  return (
    <AuthFrame>
      <h1 className="t-title">Save your claim</h1>
      <p className="muted">Fictional demo only. Use the simulated email link to open your claim. Do not upload real documents or personal information.</p>
      <form className="stack" style={{ gap: 24 }} onSubmit={submit} noValidate>
        <TextField label="Your name" value={name} onChange={setName} autoComplete="name" />
        <TextField label="Email" type="email" value={email} onChange={(v) => { setEmail(v); setError(''); }} autoComplete="email" inputMode="email" error={error} />
        <div>
          <Button primary type="submit">Email me a link</Button>
        </div>
      </form>
      <p className="muted">
        Already have an account? <TextLink tone="quiet" onClick={() => navigate('sign-in')}>Sign in</TextLink>
      </p>
    </AuthFrame>
  );
}

export function SignIn() {
  const { session, claim, setSession } = useStore();
  const [email, setEmail] = useState(session.email || claim?.owner.email || DEMO_EMAIL);
  const [error, setError] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!isEmail(email)) return setError('Type the email address you signed up with.');
    setSession({ signedIn: false, name: session.name || claim?.owner.name || '', email: email.trim() });
    navigate('check-email');
  };
  return (
    <AuthFrame>
      <h1 className="t-title">Sign in</h1>
      <p className="muted">Fictional demo only. No password needed, and no real email is sent. Do not upload real documents or personal information.</p>
      <form className="stack" style={{ gap: 24 }} onSubmit={submit} noValidate>
        <TextField label="Email" type="email" value={email} onChange={(v) => { setEmail(v); setError(''); }} autoComplete="email" inputMode="email" error={error} />
        <div>
          <Button primary type="submit">Email me a link</Button>
        </div>
      </form>
      <p className="muted">
        New to Intuition? <TextLink tone="quiet" onClick={() => navigate('create')}>Create account</TextLink>
      </p>
    </AuthFrame>
  );
}

export function CheckEmail() {
  const { session, claim, setSession, setClaim, toast } = useStore();
  const email = session.email || DEMO_EMAIL;
  const openLink = () => {
    let c = claim;
    if (!c || c.owner.email.toLowerCase() !== email.toLowerCase()) {
      c = email.toLowerCase() === DEMO_EMAIL ? demoClaim() : emptyClaim(session.name, email);
      setClaim(c);
    }
    setSession({ signedIn: true, name: c.owner.name, email });
    navigate(c.setupStep === null ? 'dashboard' : `setup/${SETUP_PATHS[c.setupStep]}`);
  };
  return (
    <AuthFrame>
      <h1 className="t-title">Check your email</h1>
      <p className="muted">We sent a link to {email}. Open it on this device and you will land back on your claim.</p>
      <div>
        <Button primary onClick={openLink}>Open email</Button>
      </div>
      <div className="row" style={{ gap: 24 }}>
        <TextLink onClick={() => toast(`We sent a new link to ${email}`)}>Resend link</TextLink>
        <TextLink onClick={() => navigate('create')}>Change email</TextLink>
      </div>
    </AuthFrame>
  );
}
