// The small set of components the design allows. Buttons: primary and secondary. One card. One pill shape, three tones.

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { fullDate, moneyInput, moneyParts } from '../lib/format';
import { parseToCents } from '../lib/money';
import { CalendarGlyph, Icon, SelectGlyph } from './icons';

type BtnProps = {
  children: ReactNode;
  onClick?: () => void;
  primary?: boolean;
  inverse?: boolean;
  width?: 160 | 184 | 'full';
  type?: 'button' | 'submit';
  ariaLabel?: string;
  disabled?: boolean;
};

export function Button({ children, onClick, primary, inverse, width, type = 'button', ariaLabel, disabled }: BtnProps) {
  const cls = ['btn', primary && 'primary', inverse && 'inverse', width === 'full' ? 'full' : width ? `w${width}` : ''].filter(Boolean).join(' ');
  return (
    <button type={type} className={cls} onClick={onClick} aria-label={ariaLabel} disabled={disabled}>
      {children}
    </button>
  );
}

export function TextLink({ children, onClick, tone }: { children: ReactNode; onClick: () => void; tone?: 'blue' | 'quiet' }) {
  return (
    <button type="button" className={`link ${tone ?? ''}`} onClick={onClick}>
      {children}
    </button>
  );
}

export function TextField({ label, value, onChange, type = 'text', autoFocus, autoComplete, inputMode, error }: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  autoFocus?: boolean;
  autoComplete?: string;
  inputMode?: 'text' | 'email' | 'tel' | 'decimal';
  error?: string;
}) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="inp">
        <input id={id} type={type} value={value} onChange={(e) => onChange(e.target.value)} autoFocus={autoFocus} autoComplete={autoComplete} inputMode={inputMode} aria-invalid={error ? true : undefined} />
      </div>
      {error && <p className="err">{error}</p>}
    </div>
  );
}

export function SelectField({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (v: string) => void }) {
  const id = useId();
  const all = value && !options.includes(value) ? [value, ...options] : options;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="inp">
        <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
          {all.map((o) => (
            <option key={o} value={o}>
              {o || 'Choose one'}
            </option>
          ))}
        </select>
        <SelectGlyph />
      </div>
    </div>
  );
}

/** Shows "Nov 2, 2026" with a calendar glyph; the native date picker opens on click. Value is YYYY-MM-DD. */
export function DateField({ label, value, onChange, max }: { label: string; value: string; onChange: (v: string) => void; max?: string }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="inp date">
        <span className={`shown ${value ? '' : 'empty'}`} aria-hidden="true">
          {value ? fullDate(value) : 'Pick a date'}
        </span>
        <input
          id={id}
          type="date"
          value={value}
          max={max}
          onChange={(e) => onChange(e.target.value)}
          onClick={(e) => {
            try {
              e.currentTarget.showPicker?.();
            } catch {
              // Some browsers only open the picker from the icon; typing still works.
            }
          }}
        />
        <CalendarGlyph />
      </div>
    </div>
  );
}

/** Money input: $ at the left, right aligned, integer cents out. */
export function MoneyField({ label, cents, onChange, autoFocus }: { label: string; cents: number | null; onChange: (cents: number | null) => void; autoFocus?: boolean }) {
  const id = useId();
  const [text, setText] = useState(moneyInput(cents));
  const last = useRef(cents);
  useEffect(() => {
    if (cents !== last.current) {
      last.current = cents;
      setText(moneyInput(cents));
    }
  }, [cents]);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="inp money-inp">
        <span aria-hidden="true">$</span>
        <input
          id={id}
          inputMode="decimal"
          value={text}
          autoFocus={autoFocus}
          onChange={(e) => {
            setText(e.target.value);
            const v = parseToCents(e.target.value);
            last.current = v;
            onChange(v);
          }}
          onBlur={() => setText(moneyInput(last.current))}
        />
      </div>
    </div>
  );
}

export function TextArea({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} className="inp" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

export function Options<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="opts" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" className="opt" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {value === o.value && <Icon name="check" />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Checkbox({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <button type="button" className="chk" role="checkbox" aria-checked={checked} onClick={() => onChange(!checked)}>
      <span className="box">
        <Icon name="check" />
      </span>
      {children}
    </button>
  );
}

export function Pill({ tone, children }: { tone: 'ok' | 'warn' | 'info'; children: ReactNode }) {
  return (
    <span className={`pill ${tone}`}>
      <i aria-hidden="true" />
      {children}
    </span>
  );
}

/** Headline money: $38,684 big, .50 small. size "m" is the 32px Figure. */
export function Money({ cents, size }: { cents: number; size?: 'm' }) {
  const [d, c] = moneyParts(cents);
  return (
    <span className={`money ${size ?? ''}`}>
      <span className="d">{d}</span>
      <span className="c">{c}</span>
    </span>
  );
}

/** Page header: title, optional count, at most one action, then a rule. Nothing above the title. */
export function PageHeader({ title, count, action }: { title: string; count?: number; action?: ReactNode }) {
  return (
    <header className="ph">
      <div className="bar">
        <div className="ttl">
          <h1 className="t-title">{title}</h1>
          {count !== undefined && <p className="t-title muted">{count}</p>}
        </div>
        {action}
      </div>
      <hr className="rule" />
    </header>
  );
}

/** Dashed drop area. Click opens the file picker; files can also be dropped on it. */
export function Upload({ title, caption, accept, multiple, onFiles }: { title: string; caption: string; accept?: string; multiple?: boolean; onFiles: (files: File[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <>
      <button
        type="button"
        className={`upload ${over ? 'over' : ''}`}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const files = [...e.dataTransfer.files];
          if (files.length) onFiles(multiple ? files : files.slice(0, 1));
        }}
      >
        <span>{title}</span>
        <span className="t-cap muted">{caption}</span>
      </button>
      <FileInput ref={input} accept={accept} multiple={multiple} onFiles={onFiles} />
    </>
  );
}

/** A hidden file input that something else opens. */
export function FileInput({ ref, accept, multiple, onFiles }: { ref: React.Ref<HTMLInputElement>; accept?: string; multiple?: boolean; onFiles: (files: File[]) => void }) {
  return (
    <input
      ref={ref}
      type="file"
      hidden
      accept={accept}
      multiple={multiple}
      onChange={(e) => {
        const files = [...(e.target.files ?? [])];
        e.target.value = '';
        if (files.length) onFiles(files);
      }}
    />
  );
}

export function useFilePicker(onFiles: (files: File[]) => void, opts: { accept?: string; multiple?: boolean } = {}) {
  const ref = useRef<HTMLInputElement>(null);
  const input = <FileInput ref={ref} accept={opts.accept} multiple={opts.multiple} onFiles={onFiles} />;
  return { open: () => ref.current?.click(), input };
}

export function FileRow({ name, caption, pill, boxed }: { name: string; caption: string; pill?: ReactNode; boxed?: boolean }) {
  return (
    <div className={`filerow ${boxed ? 'boxed' : ''}`}>
      <span className="thumb" aria-hidden="true" />
      <span className="tx">
        <span>{name}</span>
        <span className="t-cap muted">{caption}</span>
      </span>
      {pill}
    </div>
  );
}
