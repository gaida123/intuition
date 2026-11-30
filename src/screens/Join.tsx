import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Button, Options, TextField } from '../ui/controls';
import { Logo, Rings } from '../ui/icons';

type ClaimResponse = 'yes' | 'no' | '';
type FieldErrors = Partial<Record<'name' | 'business' | 'city' | 'email' | 'claim', string>>;

const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

function JoinFrame({ children }: { children: ReactNode }) {
  return (
    <div className="auth">
      <div className="art" aria-hidden="true">
        <Rings />
        <p className="t-head">Built with the people who run Canada’s small food businesses.</p>
      </div>
      <div className="side-form">
        <div className="top"><Logo /></div>
        <div className="form enter-rise">{children}</div>
      </div>
    </div>
  );
}

export function Join() {
  const [name, setName] = useState('');
  const [business, setBusiness] = useState('');
  const [city, setCity] = useState('');
  const [email, setEmail] = useState('');
  const [hadClaim, setHadClaim] = useState<ClaimResponse>('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState('');
  const [pending, setPending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const submitting = useRef(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting.current || submitted) return;

    const trimmed = {
      name: name.trim(),
      business: business.trim(),
      city: city.trim(),
      email: email.trim(),
    };
    const nextErrors: FieldErrors = {};
    if (!trimmed.name) nextErrors.name = 'Enter your name.';
    if (!trimmed.business) nextErrors.business = 'Enter your business name.';
    if (!trimmed.city) nextErrors.city = 'Enter your city.';
    if (!trimmed.email) nextErrors.email = 'Enter your email address.';
    else if (!isEmail(trimmed.email)) nextErrors.email = 'Enter a valid email address.';
    if (!hadClaim) nextErrors.claim = 'Choose Yes or No.';

    setErrors(nextErrors);
    setFailure('');
    if (Object.keys(nextErrors).length) return;

    submitting.current = true;
    setPending(true);
    try {
      const response = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...trimmed,
          had_claim: hadClaim === 'yes',
        }),
      });

      if (response.status === 201) {
        setSubmitted(true);
        return;
      }

      let apiMessage = '';
      try {
        const body: unknown = await response.json();
        if (body && typeof body === 'object') {
          const data = body as { message?: unknown; error?: unknown };
          if (typeof data.message === 'string') apiMessage = data.message;
          else if (typeof data.error === 'string') apiMessage = data.error;
        }
      } catch {
        // The response may not include a JSON body.
      }

      if (response.status === 409) {
        setFailure(apiMessage || 'That email is already on the founding owners list.');
      } else {
        setFailure(apiMessage || 'We couldn’t add you just now. Please try again.');
      }
    } catch {
      setFailure('We couldn’t reach Intuition. Check your connection and try again.');
    } finally {
      submitting.current = false;
      setPending(false);
    }
  };

  return (
    <JoinFrame>
      {submitted ? (
        <>
          <h1 className="t-title">You’re on the list</h1>
          <p className="muted" role="status" aria-live="polite">
            Thank you for helping shape Intuition. We’ll let you know when you can try it on a real claim.
          </p>
          <p><a href="#/">Back to Intuition</a></p>
        </>
      ) : (
        <>
          <h1 className="t-title">Join the founding owners list</h1>
          <p className="muted">
            Intuition is in early testing with small food businesses in Canada. Join the founding owners list and we&apos;ll let you know when you can try it on a real claim.
          </p>
          <form className="stack" style={{ gap: 20 }} onSubmit={submit} noValidate>
            <TextField
              label="Your name"
              value={name}
              onChange={(value) => { setName(value); setErrors((current) => ({ ...current, name: undefined })); }}
              autoComplete="name"
              error={errors.name}
            />
            <TextField
              label="Business name"
              value={business}
              onChange={(value) => { setBusiness(value); setErrors((current) => ({ ...current, business: undefined })); }}
              autoComplete="organization"
              error={errors.business}
            />
            <TextField
              label="City"
              value={city}
              onChange={(value) => { setCity(value); setErrors((current) => ({ ...current, city: undefined })); }}
              autoComplete="address-level2"
              error={errors.city}
            />
            <TextField
              label="Email"
              type="email"
              value={email}
              onChange={(value) => { setEmail(value); setErrors((current) => ({ ...current, email: undefined })); }}
              autoComplete="email"
              inputMode="email"
              error={errors.email}
            />
            <div className="field">
              <p className="lb">Have you made an insurance claim for your business before?</p>
              <Options
                label="Have you made an insurance claim for your business before?"
                value={hadClaim}
                options={[
                  { value: 'yes', label: 'Yes' },
                  { value: 'no', label: 'No' },
                ]}
                onChange={(value) => {
                  setHadClaim(value);
                  setErrors((current) => ({ ...current, claim: undefined }));
                }}
              />
              {errors.claim && <p className="err" role="alert">{errors.claim}</p>}
            </div>
            {failure && <p className="err" role="status" aria-live="polite">{failure}</p>}
            <div>
              <Button primary type="submit" disabled={pending}>
                {pending ? 'Joining…' : 'Join the list'}
              </Button>
            </div>
          </form>
          <p className="muted">Already using Intuition? <a href="#/">Back to Intuition</a></p>
        </>
      )}
    </JoinFrame>
  );
}
