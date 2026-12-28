import { useState } from 'react';
import {
  APPROVAL_RULES, BUDGETS, PO_SELF_APPROVE_LIMIT, PRODUCTS, SUPPLIERS, USERS, budgetAvailable, decidePR, findPO, lineTotal, money,
  poStage, poTotals, prBudgetCheck, prTotal, raisePOFromPR, submitPR,
} from '@shared/data.js';
import { useApp } from '../state/AppState.jsx';
import { useAuth } from '../state/AuthState.jsx';
import { DetailHead } from '../components/ui.jsx';
import { ActionPanel, Card, DecisionForm, Fact, Journey } from '../components/DetailKit.jsx';
import NewPrDrawer from '../components/NewPrDrawer.jsx';
import { initials, roleCode } from '../lib/access.js';
import { MANAGER, actorLabel, isMyTurn, nextActor, statusTone } from '../lib/workflow.js';

/* Budget request (PR) detail — laid out to be scanned top-down:
   1. header + status + primary action
   2. where the request is in its journey (request → approval → PO → fulfilment)
   3. key facts strip
   4. what is being requested (items) and why (justification, attachments)
   5. side rail: approval decision, budget impact, linked PO, activity */

const CATEGORY = Object.fromEntries(PRODUCTS.map(p => [p.name, p.category]));


const FULFIL_LABEL = {
  purchase_order: 'Awaiting dispatch', shipping: 'In transit', delivery_order: 'Delivery order check',
  receiving: 'Receiving + GRN', storage: 'Stored in warehouse',
};

const activityTime = (pr, re) => (pr.activity.find(a => re.test(a.e)) || {}).t;

function journeySteps(pr, po) {
  const decision = pr.approvals[pr.approvals.length - 1];
  const steps = [
    { label: 'Request created', state: 'done', sub: activityTime(pr, /created|saved as draft/i) || '—' },
    pr.submittedAt
      ? { label: 'Submitted', state: 'done', sub: pr.submittedAt }
      : { label: 'Submit for approval', state: 'current', sub: 'Still a draft' },
  ];
  if (pr.status === 'Pending Approval') steps.push({ label: 'Budget approval', state: 'current', sub: 'Awaiting Manager / Supervisor' });
  else if (pr.status === 'Approved') steps.push({ label: 'Budget approved', state: 'done', sub: decision?.decisionAt || '—' });
  else if (pr.status === 'Rejected') steps.push({ label: 'Rejected', state: 'blocked', sub: decision?.decisionAt || '—' });
  else if (pr.status === 'Returned for Revision') steps.push({ label: 'Returned for revision', state: 'returned', sub: 'Edit and resubmit' });
  else steps.push({ label: 'Budget approval', state: 'upcoming', sub: 'After submission' });

  const closedOff = pr.status === 'Rejected';
  if (po) steps.push({ label: 'Purchase order raised', state: 'done', sub: po.ref });
  else steps.push({ label: 'Purchase order', state: closedOff ? 'skipped' : pr.status === 'Approved' ? 'current' : 'upcoming', sub: closedOff ? 'Not raised' : pr.status === 'Approved' ? 'Procurement to raise' : 'After approval' });

  if (po) {
    const key = poStage(po).key;
    const finished = key === 'storage' || po.status === 'Closed';
    steps.push({ label: finished ? 'Delivered & stored' : 'Fulfilment', state: finished ? 'done' : 'current', sub: finished ? (po.status === 'Closed' ? 'PO closed' : FULFIL_LABEL[key]) : FULFIL_LABEL[key] });
  } else {
    steps.push({ label: 'Fulfilment', state: closedOff ? 'skipped' : 'upcoming', sub: closedOff ? '—' : 'After PO' });
  }
  return steps;
}


function DecisionCard({ pr }) {
  const total = prTotal(pr);
  const rules = APPROVAL_RULES.filter(r => r.active && r.workflow === 'Requisition' &&
    (r.scope === 'All departments' || (r.scope === 'Procurement department' && pr.dept === 'Procurement' && total > 25000)));
  const d = pr.approvals[pr.approvals.length - 1];
  if (!d) {
    return (
      <Card title="Approval" aside={pr.status === 'Draft' ? 'Not submitted' : 'Pending'}>
        <div className="prd-decision pending">
          <span className="prd-avatar ghost">?</span>
          <div><b>{pr.status === 'Draft' ? 'Not yet submitted' : 'Awaiting decision'}</b><p>Routes to {rules.map(r => r.approverRole).filter((v, i, a) => a.indexOf(v) === i).join(', ')}</p></div>
        </div>
        <ul className="prd-rules">{rules.map(r => <li key={r.id}><code>{r.id}</code> {r.scope} · {r.amountRange} → {r.approverRole}</li>)}</ul>
      </Card>
    );
  }
  const user = USERS.find(u => u.name === d.approver);
  const tone = d.decision === 'Approved' ? 'good' : d.decision === 'Rejected' ? 'bad' : 'warn';
  return (
    <Card title="Approval decision" aside={`${pr.approvals.length} decision${pr.approvals.length === 1 ? '' : 's'}`}>
      <div className={`prd-decision ${tone}`}>
        <span className="prd-avatar">{initials(d.approver)}</span>
        <div>
          <b>{d.decision} by {d.approver}</b>
          <p>{d.role || user?.role}</p>
          <p className="muted">{d.decisionAt}</p>
        </div>
        <span className={`status ${tone}`}>{d.decision}</span>
      </div>
      {d.comments && <blockquote className="prd-quote">“{d.comments}”</blockquote>}
      {rules.length > 0 && <p className="prd-foot">Rule {rules.map(r => r.id).join(' + ')} · {rules[0].amountRange}</p>}
    </Card>
  );
}

function BudgetCard({ pr }) {
  const b = BUDGETS[pr.dept];
  if (!b) return <Card title="Budget impact" aside={pr.dept}><p className="prd-empty">No budget allocation is configured for {pr.dept}.</p></Card>;
  const total = prTotal(pr);
  const available = budgetAvailable(pr.dept).available;
  const pct = n => Math.max(0, Math.min(100, (n / b.allocated) * 100));
  const share = pct(total);
  return (
    <Card title="Budget impact" aside={pr.dept}>
      <div className="prd-budget-bar" role="img" aria-label={`Spent ${money(b.actualSpend)}, committed ${money(b.committed)}, available ${money(available)} of ${money(b.allocated)}`}>
        <span className="spent" style={{ width: pct(b.actualSpend) + '%' }} />
        <span className="committed" style={{ width: pct(b.committed) + '%' }} />
      </div>
      <dl className="prd-budget">
        <div><dt><i className="spent" />Spent</dt><dd>{money(b.actualSpend)}</dd></div>
        <div><dt><i className="committed" />Committed</dt><dd>{money(b.committed)}</dd></div>
        <div><dt><i className="free" />Available</dt><dd className={available < 0 ? 'neg' : ''}>{money(available)}</dd></div>
        <div className="total"><dt>Allocated</dt><dd>{money(b.allocated)}</dd></div>
      </dl>
      <p className="prd-foot">This request is <b>{money(total)}</b> — {share.toFixed(1)}% of the {pr.dept} allocation.</p>
    </Card>
  );
}

function LinkedPOCard({ pr, po }) {
  const { actions } = useApp();
  if (!po) {
    const msg = pr.status === 'Approved' ? 'Approved — a purchase order can now be raised.'
      : pr.status === 'Rejected' ? 'Rejected requests never become purchase orders.'
      : pr.status === 'Returned for Revision' ? 'Resubmit the request; a PO is raised only after approval.'
      : 'A purchase order is raised only after the budget is approved.';
    return <Card title="Purchase order"><p className="prd-empty">{msg}</p></Card>;
  }
  const key = poStage(po).key;
  // A closed PO is finished, whatever its last physical step was.
  const stageText = po.status === 'Closed' ? 'Completed — PO closed' : FULFIL_LABEL[key];
  return (
    <Card title="Purchase order" aside={<span className={`status ${po.status === 'Closed' ? 'good' : po.status.includes('Pending') ? 'warn' : 'good'}`}>{po.status}</span>}>
      <button className="prd-po" onClick={() => actions.navigateToPO(po.ref)}>
        <span className="prd-po-ref">{po.ref}</span>
        <span className="prd-po-meta">{po.supplier} · ordered {po.orderDate}</span>
        <span className="prd-po-row"><span>Value</span><b>{money(poTotals(po).grand)}</b></span>
        <span className="prd-po-row"><span>Pipeline stage</span><b>{stageText}</b></span>
        <span className="prd-po-row"><span>Expected</span><b>{po.expectedDelivery}</b></span>
        <span className="prd-po-go">Open purchase order ›</span>
      </button>
    </Card>
  );
}

/* ---------- whose turn it is, and the controls for it ---------- */

const toDisplayDate = iso => new Date(iso + 'T00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const toIsoDate = str => { const d = new Date(str); return isNaN(d) ? '' : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** Manager: approve / return / reject, with the budget check right above the buttons. */
function ApproveControls({ pr, user, done }) {
  const check = prBudgetCheck(pr);
  const over = check.over > 0;
  return (
    <DecisionForm
      options={[
        { key: 'Approved', label: 'Approve', primary: true, ask: over ? `Over budget by ${money(check.over)} — override reason` : null, confirm: 'Approve with override' },
        { key: 'Returned', label: 'Return for revision', ask: 'What should the requester change?', placeholder: 'e.g. Attach a quotation and confirm the quantity' },
        { key: 'Rejected', label: 'Reject', danger: true, ask: 'Reason for rejecting', confirm: 'Reject request' },
      ]}
      onSubmit={(decision, text) => done(decidePR(pr, user, decision === 'Approved' ? { decision, overrideReason: text } : { decision, comment: text }))}>
      <p className={`act-check ${!check.configured ? 'warn' : over ? 'bad' : 'good'}`}>
        {!check.configured ? `No budget is configured for ${pr.dept} — check before approving.`
          : over ? `Over budget: ${pr.dept} has ${money(check.available)} available for this ${money(prTotal(pr))} request.`
          : `Fits the budget: ${money(check.available)} available in ${pr.dept} for this ${money(prTotal(pr))} request.`}
      </p>
    </DecisionForm>
  );
}

/** Requester: edit the returned/draft request and send it (back) for approval. */
function ReviseControls({ pr, user, done }) {
  const resubmit = pr.status === 'Returned for Revision';
  const [why, setWhy] = useState(pr.justification);
  const [items, setItems] = useState(pr.items.map(it => ({ ...it })));
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const set = (i, k, v) => setItems(items.map((it, j) => (j === i ? { ...it, [k]: v } : it)));
  const total = items.reduce((s, it) => s + (Number(it.qty) || 0) * (Number(it.unitCost) || 0), 0);
  const send = () => {
    const r = done(submitPR(pr, user, { justification: why, note, items: items.map(it => ({ ...it, qty: Number(it.qty), unitCost: Number(it.unitCost) })) }));
    if (!r.ok) setError(r.error);
  };
  return (
    <div className="act-form">
      <div className="act-edit">
        {items.map((it, i) => (
          <div key={i} className="act-edit-line">
            <span>{it.desc}</span>
            <label>Qty<input type="number" min="1" value={it.qty} onChange={e => set(i, 'qty', e.target.value)} /></label>
            <label>Unit cost (RM)<input type="number" min="0" step="0.01" value={it.unitCost} onChange={e => set(i, 'unitCost', e.target.value)} /></label>
          </div>
        ))}
        <label>Justification<textarea rows={2} value={why} onChange={e => setWhy(e.target.value)} /></label>
        {resubmit && <label>What did you change?<span aria-hidden="true"> *</span><textarea rows={2} value={note} onChange={e => setNote(e.target.value)} placeholder="The approver sees this with your resubmission" /></label>}
        <p className="act-note">New total <b>{money(total)}</b></p>
      </div>
      <div className="act-buttons"><button type="button" className="btn primary" onClick={send}>{resubmit ? 'Resubmit for approval' : 'Submit for approval'}</button></div>
      {error && <p className="act-error" role="alert">{error}</p>}
    </div>
  );
}

/** Procurement: turn the approved request into a purchase order. */
function RaisePOControls({ pr, user, done }) {
  const active = SUPPLIERS.filter(s => s.status === 'Active');
  const [supplier, setSupplier] = useState(pr.supplier && active.some(s => s.name === pr.supplier) ? pr.supplier : '');
  const [date, setDate] = useState(toIsoDate(pr.requiredBy));
  const [error, setError] = useState('');
  const total = prTotal(pr);
  const needsManager = total > PO_SELF_APPROVE_LIMIT;
  const send = () => {
    const r = done(raisePOFromPR(pr, user, { supplier, expectedDelivery: date ? toDisplayDate(date) : '' }));
    if (!r.ok) setError(r.error);
  };
  return (
    <div className="act-form">
      <div className="act-edit act-edit-row">
        <label>Supplier<select value={supplier} onChange={e => setSupplier(e.target.value)}>
          <option value="">Choose a supplier…</option>
          {active.map(s => <option key={s.name} value={s.name}>{s.name}{s.leadTimeDays ? ` · ${s.leadTimeDays}-day lead time` : ''}</option>)}
        </select></label>
        <label>Expected delivery<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
      </div>
      <p className={`act-check ${needsManager ? 'warn' : 'good'}`}>
        {needsManager
          ? `${money(total)} is over RM15,000 — the PO goes to a Manager / Supervisor to approve before it is sent (rule AR-04).`
          : `${money(total)} is within RM15,000 — you approve it yourself and it is issued straight away (rule AR-03).`}
      </p>
      <div className="act-buttons"><button type="button" className="btn primary" onClick={send}>Raise purchase order</button></div>
      {error && <p className="act-error" role="alert">{error}</p>}
    </div>
  );
}

function PRActions({ pr, po }) {
  const { actions } = useApp();
  const { user } = useAuth();
  const actor = nextActor('pr', pr);
  const mine = isMyTurn(user, 'pr', pr);
  const last = pr.approvals[pr.approvals.length - 1];
  const done = r => {
    if (r.ok) { actions.showToast(r.next); actions.rerender(); }
    return r;
  };
  const props = { pr, user, done };

  if (pr.status === 'Approved' && po) {
    return <ActionPanel done={`Approved by ${last?.approver || 'a Manager'} — became ${po.ref}`} note="Nothing waiting on anyone here; follow the order on the purchase order." />;
  }
  if (pr.status === 'Rejected') {
    const canRaise = ['PROC', 'MGR'].includes(roleCode(user));
    return (
      <ActionPanel done={`Rejected by ${last?.approver || 'a Manager'}${last?.decisionAt ? ' · ' + last.decisionAt : ''}`} bad quote={last?.comments} quoteBy={last?.approver}
        note="A rejected request is closed and never becomes a purchase order. To go ahead, raise a new request that addresses the reason.">
        {canRaise && <div className="act-buttons"><button type="button" className="btn" onClick={() => actions.openDrawer(<NewPrDrawer preset={{ desc: pr.items[0]?.desc, dept: pr.dept, qty: pr.items[0]?.qty, unitCost: pr.items[0]?.unitCost, unit: pr.items[0]?.unit }} />)}>Start a new request</button></div>}
      </ActionPanel>
    );
  }
  if (pr.status === 'Pending Approval') {
    if (user.role === MANAGER && user.name === pr.requester) {
      return <ActionPanel waitingOn="another Manager / Supervisor" verb="approve it" note="You raised this request, so you can't approve it yourself." />;
    }
    return (
      <ActionPanel mine={mine} verb={mine ? 'approve, return or reject this request' : actor.verb} waitingOn={actorLabel(actor)}
        note={mine ? 'Returning or rejecting needs a reason — the requester sees it here.' : `Submitted ${pr.submittedAt || ''}. The decision and any comment appear here.`}>
        {mine && <ApproveControls {...props} />}
      </ActionPanel>
    );
  }
  if (pr.status === 'Returned for Revision' || pr.status === 'Draft') {
    const returned = pr.status === 'Returned for Revision';
    return (
      <ActionPanel mine={mine} verb={mine ? (returned ? 'revise and resubmit' : 'submit for approval') : actor.verb} waitingOn={actorLabel(actor)}
        quote={returned ? last?.comments : null} quoteBy={returned ? `${last?.approver}, returned ${last?.decisionAt}` : null}
        note={!mine && returned ? 'Only the requester can revise and resubmit.' : null}>
        {mine && <ReviseControls {...props} />}
      </ActionPanel>
    );
  }
  // Approved, no PO yet
  return (
    <ActionPanel mine={mine} verb={mine ? 'raise the purchase order' : actor.verb} waitingOn={actorLabel(actor)}
      note={mine ? null : `Approved by ${last?.approver || 'a Manager'}. Procurement Staff turn it into a purchase order.`}>
      {mine && <RaisePOControls {...props} />}
    </ActionPanel>
  );
}

export default function PRDetail({ pr }) {
  const { actions } = useApp();
  const po = pr.convertedToPO ? findPO(pr.convertedToPO) : null;
  const total = prTotal(pr);
  const requester = USERS.find(u => u.name === pr.requester);
  const tone = statusTone(pr.status);

  return (
    <div className="prd">
      <DetailHead backLabel="Back to pipeline" eyebrow="Budget request" title={pr.ref} sub={`${pr.requester} · ${pr.dept}${pr.supplier ? ' · ' + pr.supplier : ''}`}>
        <div className="prd-head-actions">
          <span className={`status prd-status ${tone}`}>{pr.status}</span>
          {po && <button className="btn primary" onClick={() => actions.navigateToPO(po.ref)}>View {po.ref}</button>}
        </div>
      </DetailHead>

      <PRActions pr={pr} po={po} />

      <section className="prd-card prd-journey-card"><Journey steps={journeySteps(pr, po)} label="Request progress" /></section>

      <section className="prd-facts">
        <Fact label="Estimated total" strong>{money(total)}</Fact>
        <Fact label="Required by">{pr.requiredBy || '—'}</Fact>
        <Fact label="Submitted">{pr.submittedAt || 'Not submitted'}</Fact>
        <Fact label="Preferred supplier">{pr.supplier || <span className="muted">Not specified</span>}</Fact>
        <Fact label="Requested by">
          <span className="prd-person"><span className="prd-avatar sm">{initials(pr.requester)}</span>{pr.requester}</span>
          {requester && <small className="muted block">{requester.role}</small>}
        </Fact>
      </section>

      {/* Cards sit in aligned pairs (what ↔ decision, why ↔ result, history ↔ money) so each row shares a top and bottom edge. */}
      <div className="prd-grid">
          <Card title="Requested items" aside={`${pr.items.length} line${pr.items.length === 1 ? '' : 's'}`}>
            <div className="table-scroll prd-items">
              <table className="data-table">
                <thead><tr><th>Description</th><th>Category</th><th style={{ textAlign: 'right' }}>Qty</th><th style={{ textAlign: 'right' }}>Unit cost</th><th style={{ textAlign: 'right' }}>Line total</th></tr></thead>
                <tbody>
                  {pr.items.map((it, i) => (
                    <tr key={i}>
                      <td><b>{it.desc}</b></td>
                      <td>{CATEGORY[it.desc] || <span className="muted">—</span>}</td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{it.qty.toLocaleString('en-MY')} {it.unit}</td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{money(it.unitCost)}</td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}><b>{money(lineTotal(it))}</b></td>
                    </tr>
                  ))}
                </tbody>
                <tfoot><tr><td colSpan={4}>Estimated total <span className="muted">(excl. tax & shipping)</span></td><td style={{ textAlign: 'right' }}><b>{money(total)}</b></td></tr></tfoot>
              </table>
            </div>
          </Card>
          <DecisionCard pr={pr} />

          <Card title="Justification">
            <p className="prd-just">{pr.justification}</p>
            <div className="prd-attach">
              <small>Attachments</small>
              {pr.attachments.length
                ? <ul>{pr.attachments.map(a => <li key={a.name}><span className="prd-file" aria-hidden="true">PDF</span>{a.name}</li>)}</ul>
                : <p className="muted">No attachments</p>}
            </div>
          </Card>
          <LinkedPOCard pr={pr} po={po} />

          <Card title="Activity" aside={`${pr.activity.length} event${pr.activity.length === 1 ? '' : 's'}`}>
            <ol className="prd-activity">
              {pr.activity.slice().reverse().map((a, i) => <li key={i}><b>{a.e}</b><small>{a.t}</small></li>)}
            </ol>
          </Card>
          <BudgetCard pr={pr} />
      </div>
    </div>
  );
}
