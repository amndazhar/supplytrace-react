/* Shared building blocks for record detail pages (budget request, purchase order).
   Styles: the "prd-" and "act-" sections of styles.css. */
import { useState } from 'react';

const STEP_ICON = { done: '✓', blocked: '✕', returned: '!', skipped: '–' };

/** Horizontal progress: steps = [{ label, sub, state: done|current|blocked|returned|upcoming|skipped }] */
export function Journey({ steps, label = 'Progress' }) {
  return (
    <ol className="prd-journey" style={{ gridTemplateColumns: `repeat(${steps.length},1fr)` }} aria-label={label}>
      {steps.map((s, i) => (
        <li key={i} className={`prd-step ${s.state}`} aria-current={s.state === 'current' ? 'step' : undefined}>
          <span className="prd-dot" aria-hidden="true">{STEP_ICON[s.state] || i + 1}</span>
          <span className="prd-step-text"><b>{s.label}</b><small>{s.sub}</small></span>
        </li>
      ))}
    </ol>
  );
}

export function Fact({ label, children, strong }) {
  return <div className="prd-fact"><small>{label}</small><div className={strong ? 'strong' : ''}>{children}</div></div>;
}

export function Facts({ children }) {
  const n = Array.isArray(children) ? children.filter(Boolean).length : 1;
  return <section className="prd-facts" style={{ gridTemplateColumns: `1.3fr repeat(${n - 1},1fr)` }}>{children}</section>;
}

export function Card({ title, aside, children, className = '', wide }) {
  return (
    <section className={`prd-card ${className}${wide ? ' wide' : ''}`}>
      <header><b>{title}</b>{aside != null && <span>{aside}</span>}</header>
      <div className="prd-card-body">{children}</div>
    </section>
  );
}

/** Label / value rows inside a card. rows = [[label, value], …] (falsy rows skipped) */
export function KeyRows({ rows }) {
  return (
    <dl className="prd-rows">
      {rows.filter(Boolean).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
    </dl>
  );
}

/** "Whose turn is it?" panel under a record's header.
    mine: it's the signed-in user's turn → orange "Your action" + the action controls (children).
    otherwise: "Waiting on …" so nobody wonders whether they should be doing something. */
export function ActionPanel({ mine, waitingOn, verb, done, bad, quote, quoteBy, note, children }) {
  const head = done
    ? <span className={`act-who ${bad ? 'bad' : 'done'}`}>{bad ? '✕' : '✓'} {done}</span>
    : mine
      ? <span className="act-who mine">Your action{verb ? ` — ${verb}` : ''}</span>
      : <span className="act-who">Waiting on <b>{waitingOn}</b>{verb ? ` to ${verb}` : ''}</span>;
  return (
    <section className={`act-panel${mine ? ' mine' : ''}${done ? (bad ? ' bad' : ' done') : ''}`} aria-label="Next action">
      <div className="act-head">{head}</div>
      {quote && <blockquote className="act-quote">“{quote}”{quoteBy && <cite>— {quoteBy}</cite>}</blockquote>}
      {note && <p className="act-note">{note}</p>}
      {children && <div className="act-body">{children}</div>}
    </section>
  );
}

/** Buttons for a decision. An option with `ask` opens a required text box before it confirms.
    options: [{ key, label, primary?, danger?, ask?: 'Reason for returning' }]
    onSubmit(key, text) → { ok, error } — an error is shown inline and the form stays open. */
export function DecisionForm({ options, onSubmit, children }) {
  const [open, setOpen] = useState(null);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const go = (o, t) => {
    const r = onSubmit(o.key, t);
    if (r && !r.ok) setError(r.error);
  };
  const pick = o => {
    setError('');
    if (o.ask) { setOpen(o); setText(''); return; }
    go(o, '');
  };
  return (
    <div className="act-form">
      {children}
      {!open && (
        <div className="act-buttons">
          {options.map(o => <button key={o.key} type="button" className={`btn${o.primary ? ' primary' : ''}${o.danger ? ' danger' : ''}`} onClick={() => pick(o)}>{o.label}</button>)}
        </div>
      )}
      {open && (
        <div className="act-ask">
          <label>{open.ask}<span aria-hidden="true"> *</span>
            <textarea rows={3} value={text} autoFocus onChange={e => setText(e.target.value)} placeholder={open.placeholder || ''} />
          </label>
          <div className="act-buttons">
            <button type="button" className={`btn${open.danger ? ' danger' : ' primary'}`} onClick={() => go(open, text)}>{open.confirm || open.label}</button>
            <button type="button" className="btn" onClick={() => { setOpen(null); setError(''); }}>Cancel</button>
          </div>
        </div>
      )}
      {error && <p className="act-error" role="alert">{error}</p>}
    </div>
  );
}

/** One-line "what happens next" callout under the progress bar. tone: warn | bad | good | info */
export function NextStep({ tone = 'info', children }) {
  return <div className={`prd-next ${tone}`}><b>Next step</b><span>{children}</span></div>;
}
