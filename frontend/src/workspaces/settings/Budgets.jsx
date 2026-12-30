/* Settings › Budgets — cost-centre allocations and the over-budget policy. */
import { useRef, useState } from 'react';
import { BUDGETS, EXCEPTIONS, PRS, budgetAvailable, money, prTotal } from '@shared/data.js';
import { CONFIG, SEVERITIES } from '@shared/settings.js';
import { useApp } from '../../state/AppState.jsx';
import { useAuth } from '../../state/AuthState.jsx';
import { saveSection } from '../../lib/settingsStore.js';
import { ActionDrawer } from '../../components/DetailKit.jsx';
import { DetailBlock, DetailRow, MoneyInput, SaveBar, SectionHead, SettingRow, SettingsDetail, historyFor, rm, useCanEdit, useSectionForm } from './kit.jsx';

const summariseBudgets = (b, a) => [
  ...Object.keys(a.allocations).filter(d => b.allocations[d] !== a.allocations[d]).map(d => `${d} allocation ${rm(b.allocations[d])} → ${rm(a.allocations[d])}`),
  b.overBudget !== a.overBudget && `Over-budget policy: ${a.overBudget === 'block' ? 'block approval' : 'allow with override reason'}`,
].filter(Boolean).join(' · ') || 'Updated';

function EditAllocation({ dept }) {
  const { actions } = useApp();
  const { user } = useAuth();
  const val = useRef(CONFIG.budgets.allocations[dept]);
  const [v, setV] = useState(val.current);
  const b = budgetAvailable(dept);
  const back = () => actions.openModal(<CostCentreDetail dept={dept} />);
  return (
    <ActionDrawer eyebrow="Edit allocation" title={dept} confirm="Save allocation" onDone={back} onCancel={back} cancelLabel="Back"
      sub={`Committed ${money(b.committed)} · spent ${money(b.actualSpend)}`}
      onConfirm={() => {
        const next = { ...CONFIG.budgets, allocations: { ...CONFIG.budgets.allocations, [dept]: val.current } };
        return saveSection(user, 'budgets', next, summariseBudgets(CONFIG.budgets, next));
      }}>
      <div className="field-row"><label>Allocation *</label><MoneyInput label="Allocation" value={v} onChange={n => { val.current = n; setV(n); }} /></div>
      {Number.isFinite(v) && v < b.committed + b.actualSpend && <p className="act-check warn">That’s below what’s already committed and spent ({money(b.committed + b.actualSpend)}) — {dept} will show as over allocation and new requests will be over budget.</p>}
    </ActionDrawer>
  );
}

function CostCentreDetail({ dept }) {
  const { actions } = useApp();
  const canEdit = useCanEdit('budgets');
  const b = budgetAvailable(dept);
  const used = b.committed + b.actualSpend;
  const pending = PRS.filter(p => p.dept === dept && p.status === 'Pending Approval');
  const approved = PRS.filter(p => p.dept === dept && p.status === 'Approved');
  return (
    <SettingsDetail eyebrow="Cost centre" title={dept} sub={`${b.allocated ? Math.round(used / b.allocated * 100) : 0}% used`}
      history={historyFor('budgets').filter(h => h.summary.includes(dept) || h.summary.includes('policy'))}
      buttons={canEdit ? [{ label: 'Edit allocation', primary: true, onClick: () => actions.openModal(<EditAllocation dept={dept} />) }] : []}
      rows={[
        ['Allocated', money(b.allocated)], ['Committed', `${money(b.committed)} · held by pending and approved requests`],
        ['Actual spend', money(b.actualSpend)],
        ['Available', <b className={b.available < 0 ? 'neg' : ''}>{money(b.available)}</b>],
        ['Over-budget policy', CONFIG.budgets.overBudget === 'block' ? 'Approvals over budget are blocked' : 'Manager may approve with an override reason'],
      ]}>
      <DetailBlock title={`Requests holding budget (${pending.length + approved.length})`} empty="No open requests against this cost centre.">
        {pending.length + approved.length > 0 && <ul className="set-list">{[...pending, ...approved].map(p => <li key={p.ref}><b>{p.ref}</b> · {money(prTotal(p))} · {p.status} · {p.requester}</li>)}</ul>}
      </DetailBlock>
    </SettingsDetail>
  );
}

export function BudgetsSection() {
  const { actions } = useApp();
  const canEdit = useCanEdit('budgets');
  const form = useSectionForm('budgets', summariseBudgets);
  const d = form.draft;
  return (
    <>
      <SectionHead section="budgets" resettable title="Budgets" desc="Each cost centre’s allocation. Requests hold budget from submission; approvals check what’s left." />
      <section className="set-card">
        <h3>Over-budget requests</h3>
        <SettingRow label="When a request is over budget" error={form.errors.overBudget} help="What a Manager can do when approving would take a cost centre over its allocation.">
          <select value={d.overBudget} disabled={!canEdit} onChange={e => form.set({ overBudget: e.target.value })} aria-label="Over-budget policy">
            <option value="override">Allow with an override reason</option>
            <option value="block">Block the approval</option>
          </select>
        </SettingRow>
      </section>
      <section className="set-card flush">
        <h3 className="pad">Cost centres <small>{Object.keys(BUDGETS).length}</small></h3>
        <div className="set-budget-head" aria-hidden="true"><span>Cost centre</span><span>Allocation</span><span>Committed + spent</span><span>Available</span><span /></div>
        {Object.keys(BUDGETS).map(dept => {
          const b = BUDGETS[dept], used = b.committed + b.actualSpend;
          const alloc = d.allocations[dept];
          const avail = (Number.isFinite(alloc) ? alloc : 0) - used;
          const pct = alloc > 0 ? Math.min(100, used / alloc * 100) : 100;
          return (
            <div key={dept} className={`set-budget${form.errors['alloc:' + dept] ? ' has-error' : ''}`}>
              <button type="button" className="set-budget-name" onClick={() => actions.openModal(<CostCentreDetail dept={dept} />)}>
                <b>{dept}</b><span className="set-bar"><i style={{ width: pct + '%', background: avail < 0 ? 'var(--red)' : pct > 85 ? 'var(--amber)' : 'var(--green)' }} /></span>
              </button>
              <MoneyInput label={`${dept} allocation`} value={alloc} disabled={!canEdit} onChange={n => form.set(x => ({ allocations: { ...x.allocations, [dept]: n } }))} />
              <span className="num">{money(used)}</span>
              <span className={`num${avail < 0 ? ' neg' : ''}`}>{money(avail)}</span>
              <button type="button" className="set-item-go link-btn" aria-label={`${dept} details`} onClick={() => actions.openModal(<CostCentreDetail dept={dept} />)}>›</button>
              {form.errors['alloc:' + dept] && <p className="set-error">{form.errors['alloc:' + dept]}</p>}
            </div>
          );
        })}
      </section>
      <SaveBar form={form} canEdit={canEdit} />
    </>
  );
}

/* ---------- Exception policy ---------- */

const SEV_HELP = { Low: 'Minor paperwork or labelling issues', Medium: 'Small shortages or substitutions', High: 'Significant shortages, damage or price variance', Critical: 'Safety, fraud or large financial exposure' };

function SeverityDetail({ sev }) {
  const open = EXCEPTIONS.filter(e => e.severity === sev && e.status !== 'Resolved');
  const signoff = CONFIG.exceptions.signoff.includes(sev);
  return (
    <SettingsDetail eyebrow="Exception severity" title={sev} sub={SEV_HELP[sev]} history={historyFor('exceptions')}
      rows={[
        ['Resolution', signoff ? 'Procurement proposes → Manager authorizes' : 'Procurement or a Manager resolves directly'],
        ['Open now', `${open.length} exception${open.length === 1 ? '' : 's'}`],
      ]}>
      <DetailBlock title="Open exceptions" empty={`No open ${sev.toLowerCase()} exceptions.`}>
        {open.length > 0 && <ul className="set-list">{open.map(e => <li key={e.ref}><b>{e.ref}</b> · {e.category} · {e.status}{e.assignedTo ? ` · ${e.assignedTo}` : ''}</li>)}</ul>}
      </DetailBlock>
    </SettingsDetail>
  );
}

export function ExceptionsSection() {
  const { actions } = useApp();
  const canEdit = useCanEdit('exceptions');
  const form = useSectionForm('exceptions', (b, a) => `Manager sign-off: ${a.signoff.join(', ')} (was ${b.signoff.join(', ')})`);
  const flip = s => form.set(x => ({ signoff: x.signoff.includes(s) ? x.signoff.filter(v => v !== s) : SEVERITIES.filter(v => v === s || x.signoff.includes(v)) }));
  return (
    <>
      <SectionHead section="exceptions" resettable title="Exception policy" desc="Which delivery exceptions need a Manager’s sign-off before they close. For the others, Procurement resolves them directly." />
      <section className="set-card flush">
        {form.errors.signoff && <p className="set-error pad" role="alert">{form.errors.signoff}</p>}
        {SEVERITIES.map(s => {
          const n = EXCEPTIONS.filter(e => e.severity === s && e.status !== 'Resolved').length;
          const on = form.draft.signoff.includes(s);
          return (
            <div key={s} className="set-sev">
              <label className="set-check"><input type="checkbox" checked={on} disabled={!canEdit} onChange={() => flip(s)} aria-label={`${s} needs Manager sign-off`} /></label>
              <DetailRow label={`${s} details`} onOpen={() => actions.openModal(<SeverityDetail sev={s} />)}>
                <span className="set-item-main"><b>{s}</b><small>{SEV_HELP[s]}</small></span>
                <span className="set-item-col">{n}<small>open</small></span>
                <span className={`status ${on ? 'warn' : 'good'}`}>{on ? 'Manager sign-off' : 'Resolve directly'}</span>
              </DetailRow>
            </div>
          );
        })}
      </section>
      <SaveBar form={form} canEdit={canEdit} />
    </>
  );
}
