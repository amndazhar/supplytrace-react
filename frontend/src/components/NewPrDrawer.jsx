import { useState } from 'react';
import { BUDGETS, budgetAvailable, createPR, money } from '@shared/data.js';
import { useApp } from '../state/AppState.jsx';
import { useAuth } from '../state/AuthState.jsx';
import { DrawerHead } from './ui.jsx';

/** New budget request (purchase requisition), raised as the signed-in user and sent for approval. */
export default function NewPrDrawer({ preset = {} }) {
  const { nav, actions } = useApp();
  const { user } = useAuth();
  const [desc, setDesc] = useState(preset.desc || '');
  const [why, setWhy] = useState(preset.justification || '');
  const [dept, setDept] = useState(preset.dept || (BUDGETS[user?.dept] ? user.dept : Object.keys(BUDGETS)[0]));
  const [qty, setQty] = useState(preset.qty || 1);
  const [cost, setCost] = useState(preset.unitCost ?? '');
  const [error, setError] = useState('');
  const total = (Number(qty) || 0) * (Number(cost) || 0);
  const b = budgetAvailable(dept);

  const submit = () => {
    const r = createPR(user, {
      dept, justification: why || desc, supplier: preset.supplier || null,
      items: [{ desc: desc.trim() || 'New request', qty: Number(qty), unit: preset.unit || 'lot', unitCost: Number(cost) }],
    });
    if (!r.ok) { setError(r.error); return; }
    actions.closeDrawer();
    actions.showToast(r.next);
    if (nav.workspace === 'pipeline') actions.rerender();
  };

  return (
    <>
      <DrawerHead eyebrow="New request" title="Create budget request" sub={`Raised by you (${user?.name}) and sent to a Manager / Supervisor for approval`} />
      <div className="drawer-body">
        <div className="field-row"><label>What do you need?</label><input value={desc} onChange={e => setDesc(e.target.value)} placeholder="e.g. Replacement safety equipment" /></div>
        <div className="field-row"><label>Why (justification)</label><textarea rows={3} value={why} onChange={e => setWhy(e.target.value)} placeholder="The approver reads this first" /></div>
        <div className="field-row"><label>Cost centre</label><select value={dept} onChange={e => setDept(e.target.value)}>{Object.keys(BUDGETS).map(d => <option key={d}>{d}</option>)}</select></div>
        <div className="field-row"><label>Quantity</label><input type="number" min="1" value={qty} onChange={e => setQty(e.target.value)} /></div>
        <div className="field-row"><label>Estimated unit cost (RM)</label><input type="number" min="0" step="0.01" value={cost} onChange={e => setCost(e.target.value)} placeholder="0.00" /></div>
        <p className="act-note">
          Total <b>{money(total)}</b>
          {b && <> · {dept} has <b className={total > b.available ? 'neg' : ''}>{money(b.available)}</b> available{total > b.available ? ' — the approver will need to override the budget' : ''}</>}
        </p>
        {error && <p className="act-error" role="alert">{error}</p>}
        <button className="btn primary" onClick={submit}>Submit for approval</button>
      </div>
    </>
  );
}
