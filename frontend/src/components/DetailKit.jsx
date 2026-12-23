/* Shared building blocks for record detail pages (budget request, purchase order).
   Styles: the "prd-" section of styles.css. */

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

/** One-line "what happens next" callout under the progress bar. tone: warn | bad | good | info */
export function NextStep({ tone = 'info', children }) {
  return <div className={`prd-next ${tone}`}><b>Next step</b><span>{children}</span></div>;
}
