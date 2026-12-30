import { useState } from 'react';
import {
  BUDGETS, PRODUCTS, SUPPLIERS, USERS, budgetAvailable, decidePR, findPO, lineTotal, money,
  poApprovalText, poNeedsManager, poStage, poTotals, prApprovalsNeeded, prApprovalsSoFar, prBudgetCheck, prRules, prTotal, raisePOFromPR, submitPR,
} from '@shared/data.js';
import { CONFIG } from '@shared/settings.js';
import { useApp } from '../state/AppState.jsx';
import { useAuth } from '../state/AuthState.jsx';
import { DetailHead } from '../components/ui.jsx';
import { ActionDrawer, Card, Fact, HeadActions, Journey, KeyRows, NextStep } from '../components/DetailKit.jsx';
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
  const rules = prRules(pr);
  const d = pr.approvals[pr.approvals.length - 1];
  if (!d || (pr.status === 'Pending Approval' && !prApprovalsSoFar(pr).length)) {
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

const reqSummary = pr => [
  ['Requested by', `${pr.requester} · ${pr.dept}`],
  ['Amount', <b>{money(prTotal(pr))}</b>],
  ['Required by', pr.requiredBy || '—'],
];

function BudgetCheck({ pr }) {
  const check = prBudgetCheck(pr);
  const over = check.over > 0;
  return (
    <p className={`act-check ${!check.configured ? 'warn' : over ? 'bad' : 'good'}`}>
      {!check.configured ? `No budget is configured for ${pr.dept} — check before approving.`
        : over ? `Over budget by ${money(check.over)} — ${pr.dept} has ${money(check.available)} available. ${CONFIG.budgets.overBudget === 'block' ? 'The budget policy blocks over-budget approvals — return it instead.' : 'Approving needs an override reason.'}`
        : `Fits the budget — ${money(check.available)} available in ${pr.dept}.`}
    </p>
  );
}

function ApproveDrawer({ pr, user }) {
  const over = prBudgetCheck(pr).over > 0 && CONFIG.budgets.overBudget !== 'block';
  const need = prApprovalsNeeded(pr), got = prApprovalsSoFar(pr).length;
  const sub = need > 1
    ? `Approval ${got + 1} of ${need} — over ${money(CONFIG.approvals.secondApprovalOver)}, two Managers approve (rule AR-02).${got + 1 < need ? ' A second Manager approves next.' : ' Yours completes it.'}`
    : 'Approving reserves the budget; Procurement then raises the purchase order.';
  return (
    <ActionDrawer eyebrow="Approve budget request" title={pr.ref} sub={sub}
      confirm={over ? 'Approve with override' : 'Approve request'}
      field={over ? { label: 'Override reason', required: true, placeholder: 'Why this can go ahead over budget' } : { label: 'Comment for the requester', placeholder: 'e.g. Approved against Q4 allocation' }}
      onConfirm={text => decidePR(pr, user, over ? { decision: 'Approved', overrideReason: text, comment: text } : { decision: 'Approved', comment: text })}>
      <KeyRows rows={reqSummary(pr)} />
      <BudgetCheck pr={pr} />
    </ActionDrawer>
  );
}

function ReasonDrawer({ pr, user, decision }) {
  const reject = decision === 'Rejected';
  return (
    <ActionDrawer eyebrow={reject ? 'Reject budget request' : 'Return for revision'} title={pr.ref}
      sub={reject ? 'The request closes and never becomes a PO. The requester sees your reason.' : `${pr.requester} gets it back to edit and resubmit. The budget hold is released meanwhile.`}
      confirm={reject ? 'Reject request' : 'Return to requester'} danger={reject}
      field={{ label: reject ? 'Reason for rejecting' : 'What should the requester change?', required: true, placeholder: reject ? '' : 'e.g. Attach a quotation and confirm the quantity' }}
      onConfirm={text => decidePR(pr, user, { decision, comment: text })}>
      <KeyRows rows={reqSummary(pr)} />
    </ActionDrawer>
  );
}

function ReviseDrawer({ pr, user }) {
  const resubmit = pr.status === 'Returned for Revision';
  const last = pr.approvals[pr.approvals.length - 1];
  const [why, setWhy] = useState(pr.justification);
  const [items, setItems] = useState(pr.items.map(it => ({ ...it })));
  const set = (i, k, v) => setItems(items.map((it, j) => (j === i ? { ...it, [k]: v } : it)));
  const total = items.reduce((t, it) => t + (Number(it.qty) || 0) * (Number(it.unitCost) || 0), 0);
  return (
    <ActionDrawer eyebrow={resubmit ? 'Revise & resubmit' : 'Submit for approval'} title={pr.ref} sub="It goes to a Manager / Supervisor for a decision."
      confirm={resubmit ? 'Resubmit for approval' : 'Submit for approval'}
      field={resubmit ? { label: 'What did you change?', required: true, placeholder: 'The approver sees this with your resubmission' } : null}
      onConfirm={note => submitPR(pr, user, { justification: why, note, items: items.map(it => ({ ...it, qty: Number(it.qty), unitCost: Number(it.unitCost) })) })}>
      {resubmit && last?.comments && <blockquote className="prd-quote act-drawer-quote">“{last.comments}” <cite>— {last.approver}</cite></blockquote>}
      {items.map((it, i) => (
        <div key={i} className="act-edit-line">
          <div className="field-row"><label>Item</label><input value={it.desc} readOnly /></div>
          <div className="field-row"><label>Qty ({it.unit})</label><input type="number" min="1" value={it.qty} onChange={e => set(i, 'qty', e.target.value)} /></div>
          <div className="field-row"><label>Unit cost (RM)</label><input type="number" min="0" step="0.01" value={it.unitCost} onChange={e => set(i, 'unitCost', e.target.value)} /></div>
        </div>
      ))}
      <div className="field-row"><label>Justification</label><textarea rows={3} value={why} onChange={e => setWhy(e.target.value)} /></div>
      <p className="act-note">New total <b>{money(total)}</b></p>
    </ActionDrawer>
  );
}

function RaisePODrawer({ pr, user }) {
  const active = SUPPLIERS.filter(x => x.status === 'Active');
  const [supplier, setSupplier] = useState(pr.supplier && active.some(x => x.name === pr.supplier) ? pr.supplier : '');
  const [date, setDate] = useState(toIsoDate(pr.requiredBy));
  const total = prTotal(pr);
  const needsManager = poNeedsManager(total);
  return (
    <ActionDrawer eyebrow="Raise purchase order" title={`From ${pr.ref}`} sub="Items and quantities come from the approved request."
      confirm={needsManager ? 'Raise & send for approval' : 'Raise & issue PO'}
      onConfirm={() => raisePOFromPR(pr, user, { supplier, expectedDelivery: date ? toDisplayDate(date) : '' })}>
      <KeyRows rows={[...reqSummary(pr), ['Items', pr.items.map(it => `${it.qty} ${it.unit} · ${it.desc}`).join(', ')]]} />
      <div className="field-row"><label>Supplier *</label>
        <select value={supplier} onChange={e => setSupplier(e.target.value)}>
          <option value="">Choose a supplier…</option>
          {active.map(x => <option key={x.name} value={x.name}>{x.name}{x.leadTimeDays ? ` · ${x.leadTimeDays}-day lead time` : ''}</option>)}
        </select>
      </div>
      <div className="field-row"><label>Expected delivery *</label><input type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
      <p className={`act-check ${needsManager ? 'warn' : 'good'}`}>
        {needsManager
          ? `POs ${poApprovalText()} need a Manager / Supervisor's approval before they're sent (rule AR-04).`
          : `Within ${money(CONFIG.approvals.poSelfApproveLimit)} — you approve it yourself and it is issued straight away (rule AR-03).`}
      </p>
    </ActionDrawer>
  );
}

/** Whose turn it is on this request: header buttons (only yours) + the "Next step" line. */
function prTurn(pr, po, user, actions) {
  const actor = nextActor('pr', pr);
  const mine = isMyTurn(user, 'pr', pr);
  const last = pr.approvals[pr.approvals.length - 1];
  const open = node => () => actions.openDrawer(node);
  const waiting = (verb, extra = '') => <>Waiting on <b>{actorLabel(actor)}</b> to {verb}.{extra && ' ' + extra}</>;

  if (pr.status === 'Pending Approval') {
    const firstBy = prApprovalsSoFar(pr)[0]?.approver;
    if (user.role === MANAGER && firstBy === user.name) {
      return { next: { tone: 'info', body: <>You gave the first approval. Waiting on <b>a second Manager / Supervisor</b> — requests over {money(CONFIG.approvals.secondApprovalOver)} need two (rule AR-02).</> } };
    }
    if (user.role === MANAGER && user.name === pr.requester) {
      return { next: { tone: 'info', body: <>Waiting on <b>another Manager / Supervisor</b> — you raised this request, so you can't approve it yourself.</> } };
    }
    if (mine) return {
      buttons: [
        { label: 'Reject', danger: true, onClick: open(<ReasonDrawer pr={pr} user={user} decision="Rejected" />) },
        { label: 'Return for revision', onClick: open(<ReasonDrawer pr={pr} user={user} decision="Returned" />) },
        { label: 'Approve', primary: true, onClick: open(<ApproveDrawer pr={pr} user={user} />) },
      ],
      next: { tone: 'warn', label: 'Your action', body: <>Approve, return or reject this request. <BudgetHint pr={pr} /></> },
    };
    return { next: { tone: 'info', body: waiting(actor.verb, pr.submittedAt ? `Submitted ${pr.submittedAt}.` : '') } };
  }
  if (pr.status === 'Returned for Revision' || pr.status === 'Draft') {
    const returned = pr.status === 'Returned for Revision';
    const quote = returned ? { quote: last?.comments, quoteBy: last?.approver } : {};
    if (mine) return {
      buttons: [{ label: returned ? 'Revise & resubmit' : 'Submit for approval', primary: true, onClick: open(<ReviseDrawer pr={pr} user={user} />) }],
      next: { tone: returned ? 'bad' : 'warn', label: 'Your action', body: returned ? 'Returned to you — revise the request and resubmit it.' : 'This draft hasn’t been submitted yet.', ...quote },
    };
    return { next: { tone: 'warn', body: waiting(actor.verb), ...quote } };
  }
  if (pr.status === 'Rejected') {
    const canRaise = ['PROC', 'MGR'].includes(roleCode(user));
    const it = pr.items[0] || {};
    return {
      buttons: canRaise ? [{ label: 'Start a new request', onClick: open(<NewPrDrawer preset={{ desc: it.desc, dept: pr.dept, qty: it.qty, unitCost: it.unitCost, unit: it.unit }} />) }] : [],
      next: { tone: 'bad', label: 'Closed', body: `Rejected by ${last?.approver || 'a Manager'} — it won't become a purchase order. To go ahead, raise a new request that addresses the reason.`, quote: last?.comments, quoteBy: last?.approver },
    };
  }
  if (pr.status === 'Approved' && !po) {
    if (mine) return {
      buttons: [{ label: 'Raise purchase order', primary: true, onClick: open(<RaisePODrawer pr={pr} user={user} />) }],
      next: { tone: 'warn', label: 'Your action', body: `Approved by ${last?.approver || 'a Manager'} — raise the purchase order.` },
    };
    return { next: { tone: 'info', body: waiting(actor.verb) } };
  }
  return { buttons: po ? [{ label: `View ${po.ref}`, primary: true, onClick: () => actions.navigateToPO(po.ref) }] : [] };
}

function BudgetHint({ pr }) {
  const c = prBudgetCheck(pr);
  if (!c.configured) return <>No budget is configured for {pr.dept}.</>;
  return c.over > 0 ? <>Over budget by <b>{money(c.over)}</b> — {CONFIG.budgets.overBudget === 'block' ? 'the budget policy blocks over-budget approvals, so return it instead.' : 'approving needs an override reason.'}</> : <>Fits the budget ({money(c.available)} available in {pr.dept}).</>;
}

export default function PRDetail({ pr }) {
  const { actions } = useApp();
  const po = pr.convertedToPO ? findPO(pr.convertedToPO) : null;
  const total = prTotal(pr);
  const requester = USERS.find(u => u.name === pr.requester);
  const tone = statusTone(pr.status);
  const { user } = useAuth();
  const turn = prTurn(pr, po, user, actions);

  return (
    <div className="prd">
      <DetailHead backLabel="Back to overview" eyebrow="Budget request" title={pr.ref} sub={`${pr.requester} · ${pr.dept}${pr.supplier ? ' · ' + pr.supplier : ''}`}>
        <HeadActions status={pr.status} tone={tone} buttons={turn.buttons} />
      </DetailHead>

      <section className="prd-card prd-journey-card">
        <Journey steps={journeySteps(pr, po)} label="Request progress" />
        {turn.next && <NextStep tone={turn.next.tone} label={turn.next.label} quote={turn.next.quote} quoteBy={turn.next.quoteBy}>{turn.next.body}</NextStep>}
      </section>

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
