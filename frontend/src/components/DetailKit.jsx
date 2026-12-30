/* Shared building blocks for record detail pages (budget request, purchase order).
   Styles: the "prd-" and "act-" sections of styles.css. */
import { useState } from 'react';
import { useApp } from '../state/AppState.jsx';
import { DrawerHead } from './ui.jsx';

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

/** One linked record (shipment, DO, GRN…) as a clickable row with its status; `empty` when it doesn't exist yet. */
export function LinkRow({ label, rec, refText, status, tone, meta, onOpen, empty }) {
  if (!rec) return <div className="prd-link empty"><span className="prd-link-label">{label}</span><span className="muted">{empty}</span></div>;
  return (
    <button className="prd-link" onClick={onOpen}>
      <span className="prd-link-label">{label}</span>
      <span className="prd-link-main"><b>{refText}</b><small>{meta}</small></span>
      <span className={`status ${tone}`}>{status}</span>
      <span className="prd-link-go" aria-hidden="true">›</span>
    </button>
  );
}

/** Side drawer for a workflow action — same drawer as "New budget request".
    children: the context to check (and any inputs); field: optional/required reason box.
    onConfirm(text) → { ok, error?, next } — an error stays in the drawer; success closes it, toasts `next` and refreshes.
    onDone(result): optional, runs after success (e.g. reopen the details drawer); onCancel replaces the default close. */
export function ActionDrawer({ eyebrow, title, sub, children, field, confirm, danger, onConfirm, onDone, onCancel, cancelLabel = 'Cancel' }) {
  const { actions } = useApp();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const go = () => {
    const r = onConfirm(text);
    if (!r.ok) { setError(r.error); return; }
    actions.closeDrawer();
    actions.showToast(r.next);
    actions.rerender();
    if (onDone) onDone(r);
  };
  return (
    <>
      <DrawerHead eyebrow={eyebrow} title={title} sub={sub} />
      <div className="drawer-body act-drawer">
        {children}
        {field && (
          <div className="field-row">
            <label>{field.label}{field.required ? ' *' : ' (optional)'}</label>
            <textarea rows={4} value={text} autoFocus onChange={e => { setText(e.target.value); setError(''); }} placeholder={field.placeholder || ''} />
            {field.hint && <small className="act-hint">{field.hint}</small>}
          </div>
        )}
        {error && <p className="act-error" role="alert">{error}</p>}
        <div className="act-buttons">
          <button type="button" className={`btn ${danger ? 'danger' : 'primary'}`} onClick={go}>{confirm}</button>
          <button type="button" className="btn" onClick={onCancel || actions.closeDrawer}>{cancelLabel}</button>
        </div>
      </div>
    </>
  );
}

/** Header buttons for the actions that are yours: [{ label, primary?, danger?, onClick }] */
export function HeadActions({ status, tone, buttons = [], children }) {
  return (
    <div className="prd-head-actions">
      {children}
      {status && <span className={`status prd-status ${tone}`}>{status}</span>}
      {buttons.map(b => <button key={b.label} type="button" className={`btn${b.primary ? ' primary' : ''}${b.danger ? ' danger' : ''}`} onClick={b.onClick}>{b.label}</button>)}
    </div>
  );
}

/** One-line "what happens next" callout under the progress bar. tone: warn | bad | good | info */
export function NextStep({ tone = 'info', label = 'Next step', quote, quoteBy, children }) {
  return (
    <div className={`prd-next ${tone}`}>
      <b>{label}</b>
      <span>{children}{quote && <span className="prd-next-quote"><q>{quote}</q>{quoteBy && <cite> — {quoteBy}</cite>}</span>}</span>
    </div>
  );
}
