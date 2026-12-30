/* Shared building blocks for the Settings sections: section header, save bar, toggles,
   form fields with inline errors, the details drawer and change history. */
import { useState } from 'react';
import { CONFIG, DEFAULTS, canEditSection } from '@shared/settings.js';
import { useApp } from '../../state/AppState.jsx';
import { useAuth } from '../../state/AuthState.jsx';
import { roleCode } from '../../lib/access.js';
import { DrawerHead } from '../../components/ui.jsx';
import { auditLog, isCustomised, lastChange, resetSection, saveSection } from '../../lib/settingsStore.js';
import { ActionDrawer } from '../../components/DetailKit.jsx';

const clone = v => JSON.parse(JSON.stringify(v));
export const rm = n => 'RM' + Number(n || 0).toLocaleString('en-MY', { maximumFractionDigits: 0 });

export function useCanEdit(section) {
  const { user } = useAuth();
  return canEditSection(roleCode(user), section);
}

/** Section title + what it controls + who last changed it + view-only / reset. */
export function SectionHead({ section, title, desc, children, resettable }) {
  const { actions } = useApp();
  const { user } = useAuth();
  const canEdit = useCanEdit(section);
  const last = lastChange(section);
  const reset = () => actions.openModal(
    <ActionDrawer eyebrow="Reset to defaults" title={title} danger confirm="Reset to defaults"
      sub="Puts every value in this section back to SupplyTrace's defaults. It applies straight away."
      onConfirm={() => resetSection(user, section)} />,
  );
  return (
    <header className="set-head">
      <div>
        <h2>{title}</h2>
        <p>{desc}</p>
        <div className="set-meta">
          {!canEdit && <span className="status">View only — managed by Administrators</span>}
          {last ? <span>Last changed by <b>{last.by}</b> · {last.at}</span> : <span>Using SupplyTrace defaults</span>}
        </div>
      </div>
      <div className="set-head-actions">
        {children}
        {resettable && canEdit && isCustomised(section) && <button type="button" className="btn sm" onClick={reset}>Reset to defaults</button>}
      </div>
    </header>
  );
}

/** Draft copy of a CONFIG section with dirty state, validation errors and save/discard. */
export function useSectionForm(section, summarise) {
  const { actions } = useApp();
  const { user } = useAuth();
  const [draft, setDraft] = useState(() => clone(CONFIG[section]));
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const dirty = JSON.stringify(draft) !== JSON.stringify(CONFIG[section]);
  const set = patch => { setDraft(d => ({ ...d, ...(typeof patch === 'function' ? patch(d) : patch) })); setErrors({}); setError(''); };
  const save = () => {
    const r = saveSection(user, section, draft, summarise ? summarise(CONFIG[section], draft) : 'Updated');
    if (!r.ok) { setErrors(r.errors || {}); setError(r.error); return; }
    actions.showToast(r.next);
    actions.rerender();
  };
  const discard = () => { setDraft(clone(CONFIG[section])); setErrors({}); setError(''); };
  return { draft, set, errors, error, dirty, save, discard, defaults: DEFAULTS[section] };
}

/** Sticky bar that appears while a section has unsaved changes. */
export function SaveBar({ form, canEdit }) {
  if (!canEdit || (!form.dirty && !form.error)) return null;
  return (
    <div className="set-savebar" role="region" aria-label="Unsaved changes">
      <span>{form.error ? <b className="neg">{form.error}</b> : 'You have unsaved changes.'}</span>
      <button type="button" className="btn" onClick={form.discard}>Discard</button>
      <button type="button" className="btn primary" onClick={form.save} disabled={!form.dirty}>Save changes</button>
    </div>
  );
}

export function Toggle({ checked, onChange, disabled, label, id }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} id={id} disabled={disabled}
      className={`set-toggle${checked ? ' on' : ''}`} onClick={() => onChange(!checked)}>
      <span />
    </button>
  );
}

/** One setting row: label + help on the left, control on the right, error below. */
export function SettingRow({ label, help, error, children, locked }) {
  return (
    <div className={`set-row${error ? ' has-error' : ''}`}>
      <div className="set-row-text"><b>{label}{locked && <span className="set-lock" title={locked}>Always on</span>}</b>{help && <small>{help}</small>}</div>
      <div className="set-row-control">{children}</div>
      {error && <p className="set-error" role="alert">{error}</p>}
    </div>
  );
}

export function MoneyInput({ value, onChange, disabled, label, min = 0 }) {
  return (
    <span className="set-money">
      <em>RM</em>
      <input type="number" inputMode="numeric" aria-label={label} min={min} step="100" value={Number.isFinite(value) ? value : ''} disabled={disabled}
        onChange={e => onChange(e.target.value === '' ? NaN : Number(e.target.value))} />
    </span>
  );
}

/** A list row that opens the details drawer (click or Enter). */
export function DetailRow({ onOpen, className = '', children, label }) {
  return (
    <div role="button" tabIndex={0} aria-label={label} className={`set-item ${className}`} onClick={onOpen}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(); } }}>
      {children}
      <span className="set-item-go" aria-hidden="true">›</span>
    </div>
  );
}

/** Details drawer: every field of one item, sub-lists, change history and the actions you may take. */
export function SettingsDetail({ eyebrow, title, sub, rows = [], children, buttons = [], history }) {
  return (
    <>
      <DrawerHead eyebrow={eyebrow} title={title} sub={sub} />
      <div className="drawer-body set-detail">
        {rows.filter(Boolean).length > 0 && (
          <dl className="prd-rows">{rows.filter(Boolean).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        )}
        {children}
        {history && <History entries={history} />}
        {buttons.length > 0 && (
          <div className="act-buttons set-detail-actions">
            {buttons.map(b => <button key={b.label} type="button" className={`btn${b.primary ? ' primary' : ''}${b.danger ? ' danger' : ''}`} onClick={b.onClick}>{b.label}</button>)}
          </div>
        )}
      </div>
    </>
  );
}

export function DetailBlock({ title, children, empty }) {
  return (
    <section className="set-block">
      <h4>{title}</h4>
      {children || <p className="set-empty">{empty}</p>}
    </section>
  );
}

export function History({ entries }) {
  return (
    <DetailBlock title="Change history" empty="No changes yet — using the defaults.">
      {entries.length > 0 && (
        <ol className="set-history">
          {entries.slice(0, 8).map((a, i) => <li key={i}><b>{a.summary}</b><small>{a.by} · {a.at}</small></li>)}
        </ol>
      )}
    </DetailBlock>
  );
}

export const historyFor = (section, target) => auditLog({ section, target });
