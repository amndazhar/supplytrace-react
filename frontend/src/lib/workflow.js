/* Who acts next, and what each signed-in user has to do — derived from the live records, so a
   to-do item disappears the moment the action that clears it is taken. The rules for *doing*
   each action live in shared/data.js (decidePR, raisePOFromPR, resolveException, …). */
import {
  DELIVERY_ORDERS, EXCEPTIONS, POS, PRS, USERS, findShipment, money, poStage, poTotals, prTotal, putawayQueue, receivingQueue, poApprovalText, prApprovalsNeeded, prApprovalsSoFar,
} from '@shared/data.js';
import { daysBetween, parseAppDate } from './metrics.js';
import { CONFIG } from '@shared/settings.js';

export const MANAGER = 'Manager / Supervisor';
export const PROCUREMENT = 'Procurement Staff';
export const WAREHOUSE = 'Warehouse Operator';

/* ---------- one status colour scheme for every record ---------- */
const TONE = {
  good: ['Approved', 'Open', 'Resolved', 'Closed', 'Posted', 'Verified', 'Delivered', 'Fully Received'],
  warn: ['Pending Approval', 'Pending Review', 'Returned for Revision', 'Pending Authorization',
    'Partially Received', 'Open / Partially Received', 'Posted with discrepancies', 'Expected'],
  info: ['Under Investigation', 'In Transit'], // in progress — not waiting on a decision
  bad: ['Rejected', 'Delayed'],
};
/** Status → pill tone. `kind: 'exception'` makes an unassigned "Open" exception red, not green. */
export function statusTone(status = '', kind) {
  if (kind === 'exception' && status === 'Open') return 'bad';
  for (const [tone, list] of Object.entries(TONE)) if (list.includes(status)) return tone;
  return '';
}

/* ---------- who acts next on a record ---------- */
/** { role, person?, verb } — or null when nobody needs to act. */
export function nextActor(kind, r) {
  if (kind === 'pr') {
    if (r.status === 'Draft') return { role: r.requester, person: r.requester, verb: 'submit it for approval' };
    if (r.status === 'Pending Approval') {
      const first = prApprovalsSoFar(r)[0];
      if (first) return { role: MANAGER, second: first.approver, verb: `give the second approval (${first.approver} approved — rule AR-02)` };
      return { role: MANAGER, verb: 'approve, return or reject' };
    }
    if (r.status === 'Returned for Revision') return { role: r.requester, person: r.requester, verb: 'revise and resubmit' };
    if (r.status === 'Approved' && !r.convertedToPO) return { role: PROCUREMENT, verb: 'raise the purchase order' };
    return null;
  }
  if (kind === 'po') {
    if (r.status === 'Pending Review') return { role: PROCUREMENT, verb: 'confirm the imported details' };
    if (r.status === 'Pending Approval') return { role: MANAGER, verb: `approve (POs ${poApprovalText()})` };
    if (r.status === 'Rejected') return { role: PROCUREMENT, verb: 'cancel and raise again' };
    if (r.status === 'Closed' || r.status === 'Cancelled') return null;
    const key = poStage(r).key;
    if (key === 'purchase_order') return { role: 'Supplier', verb: 'dispatch the goods' };
    if (key === 'shipping') return { role: 'Supplier', verb: 'deliver the shipment' };
    if (key === 'delivery_order') {
      const shp = r.linked?.shipment ? findShipment(r.linked.shipment) : null;
      return shp?.status === 'Delivered' ? { role: WAREHOUSE, verb: 'check the delivery order' } : { role: 'Supplier', verb: 'deliver the shipment' };
    }
    if (key === 'receiving') return r.linked?.grn ? { role: PROCUREMENT, verb: 'resolve receiving exceptions' } : { role: WAREHOUSE, verb: 'receive the goods' };
    return null;
  }
  if (kind === 'exception') {
    if (r.status === 'Resolved') return null;
    if (r.status === 'Pending Authorization') return { role: MANAGER, verb: 'authorize the resolution' };
    if (!r.assignedTo) return { role: MANAGER, verb: 'assign an owner' };
    return { role: r.assignedTo, person: r.assignedTo, verb: 'investigate and resolve' };
  }
  return null;
}

/** Is it this user's turn on the record? (Self-approval never counts as your turn.) */
export function isMyTurn(user, kind, r) {
  const a = nextActor(kind, r);
  if (!a || !user) return false;
  if (a.person) return a.person === user.name;
  if (a.role !== user.role) return false;
  if (kind === 'pr' && r.status === 'Pending Approval' && (r.requester === user.name || prApprovalsSoFar(r).some(x => x.approver === user.name))) return false;
  if (kind === 'po' && r.status === 'Pending Approval' && r.createdBy === user.name) return false;
  return true;
}

/** "Waiting on David Kim · Manager / Supervisor" style label. */
export function actorLabel(a) {
  if (!a) return 'No action needed';
  if (a.person) {
    const u = USERS.find(x => x.name === a.person);
    return u ? `${a.person} · ${u.role}` : a.person;
  }
  return a.second ? `another ${a.role} (not ${a.second})` : a.role;
}

/* ---------- ages ---------- */
const age = str => {
  const d = parseAppDate(str);
  if (!d) return 0;
  if (d.getFullYear() < 2020) d.setFullYear(2026); // some log times omit the year ("Nov 6, 10:00 AM") — the demo data is all 2026
  return Math.max(0, daysBetween(d, new Date()));
};
export const ageText = n => (n == null ? '' : n === 0 ? 'today' : `${n} day${n === 1 ? '' : 's'}`);
const lastActivity = r => (r.activity && r.activity.length ? r.activity[r.activity.length - 1].t : null);
const prSince = pr => {
  const d = pr.approvals[pr.approvals.length - 1];
  return pr.status === 'Returned for Revision' || (pr.status === 'Approved' && d) ? d?.decisionAt : pr.submittedAt || lastActivity(pr);
};

/* ---------- the to-do list ---------- */
const TONE_RANK = { bad: 0, warn: 1, info: 2 };

/** Everything the signed-in user needs to act on, most urgent first.
    item: { key, ref, verb, title, sub, tone, age, open(actions) } */
export function actionsFor(user) {
  if (!user) return [];
  const out = [];
  const add = it => out.push(it);
  const openPR = ref => a => a.navigateToPR(ref);
  const openPO = ref => a => a.navigateToPO(ref);
  const openEx = ref => a => a.navigateToException(ref);

  // Anyone can raise a request, so anyone may have one of their own to submit or revise.
  PRS.filter(p => p.requester === user.name && (p.status === 'Draft' || p.status === 'Returned for Revision')).forEach(p => add({
    stage: 'budget_request', key: 'pr-own-' + p.ref, ref: p.ref, verb: p.status === 'Draft' ? 'Submit' : 'Revise',
    title: p.status === 'Draft' ? 'Your draft request — submit it for approval' : 'Returned to you — revise and resubmit',
    sub: p.status === 'Draft' ? `${money(prTotal(p))} · ${p.justification}` : `“${p.approvals[p.approvals.length - 1]?.comments || 'See the approver’s comment'}”`,
    tone: p.status === 'Draft' ? 'info' : 'bad', age: age(prSince(p)), open: openPR(p.ref),
  }));

  if (user.role === MANAGER) {
    PRS.filter(p => p.status === 'Pending Approval' && p.requester !== user.name && !prApprovalsSoFar(p).some(a => a.approver === user.name)).forEach(p => add({
      stage: 'budget_approval', key: 'pr-' + p.ref, ref: p.ref, verb: prApprovalsSoFar(p).length ? '2nd approval' : 'Approve', title: `Budget request from ${p.requester} · ${p.dept}`,
      sub: `${money(prTotal(p))} · ${p.justification}`, tone: 'warn', age: age(p.submittedAt), open: openPR(p.ref),
    }));
    POS.filter(p => p.status === 'Pending Approval' && p.createdBy !== user.name).forEach(p => add({
      stage: 'purchase_order', key: 'po-' + p.ref, ref: p.ref, verb: 'Approve PO', title: `Purchase order ${poApprovalText()} · ${p.supplier}`,
      sub: `${money(poTotals(p).grand)} · raised by ${p.createdBy || 'Procurement'}`, tone: 'warn', age: age(lastActivity(p)), open: openPO(p.ref),
    }));
    EXCEPTIONS.filter(e => e.status === 'Pending Authorization').forEach(e => add({
      stage: 'receiving', key: 'ex-auth-' + e.ref, ref: e.ref, verb: 'Authorize', title: `${e.severity} exception — resolution needs your sign-off`,
      sub: `${e.proposal?.decision} · proposed by ${e.proposal?.by}`, tone: 'bad', age: age(e.proposal?.time), open: openEx(e.ref),
    }));
    EXCEPTIONS.filter(e => e.status !== 'Resolved' && !e.assignedTo).forEach(e => add({
      stage: 'receiving', key: 'ex-assign-' + e.ref, ref: e.ref, verb: 'Assign', title: `${e.category} — no owner yet`,
      sub: `${e.supplier}${e.financialImpact > 0 ? ' · ' + money(e.financialImpact) : ''}`, tone: e.severity === 'Critical' || e.severity === 'High' ? 'bad' : 'warn',
      age: age(e.openedAt), open: openEx(e.ref),
    }));
  }

  if (user.role === PROCUREMENT) {
    PRS.filter(p => p.status === 'Approved' && !p.convertedToPO).forEach(p => add({
      stage: 'purchase_order', key: 'pr-po-' + p.ref, ref: p.ref, verb: 'Raise PO', title: `Approved — raise the purchase order`,
      sub: `${money(prTotal(p))} · ${p.requester}, ${p.dept}`, tone: 'warn', age: age(prSince(p)), open: openPR(p.ref),
    }));
    POS.filter(p => p.status === 'Pending Review').forEach(p => add({
      stage: 'purchase_order', key: 'po-rev-' + p.ref, ref: p.ref, verb: 'Confirm', title: `Imported PO — confirm the extracted details`,
      sub: `${p.supplier} · ${money(poTotals(p).grand)}`, tone: 'warn', age: age(lastActivity(p)), open: openPO(p.ref),
    }));
    POS.filter(p => p.status === 'Rejected').forEach(p => add({
      stage: 'purchase_order', key: 'po-rej-' + p.ref, ref: p.ref, verb: 'Revise', title: `Rejected by ${p.approval?.approver || 'the Manager'} — cancel and raise again`,
      sub: `“${p.approval?.comments || ''}”`, tone: 'bad', age: age(p.approval?.decisionAt), open: openPO(p.ref),
    }));
    EXCEPTIONS.filter(e => e.assignedTo === user.name && e.status === 'Under Investigation').forEach(e => add({
      stage: 'receiving', key: 'ex-' + e.ref, ref: e.ref, verb: 'Resolve', title: `${e.category} — assigned to you`,
      sub: `${e.supplier} · ${e.severity}${e.financialImpact > 0 ? ' · ' + money(e.financialImpact) : ''}`,
      tone: e.severity === 'Critical' ? 'bad' : 'warn', age: age(e.openedAt), open: openEx(e.ref),
    }));
  }

  if (user.role === WAREHOUSE) {
    DELIVERY_ORDERS.filter(d => d.extraction === 'Completed' && d.verification !== 'Verified' && findShipment(d.shipment)?.status === 'Delivered').forEach(d => add({
      stage: 'shipping', key: 'do-' + d.ref, ref: d.ref, verb: 'Check DO', title: `Delivery at the dock — check its delivery order`,
      sub: `${d.supplier} · ${d.summary.ambiguous + d.summary.conflict} line${d.summary.ambiguous + d.summary.conflict === 1 ? '' : 's'} to confirm`,
      tone: d.tone === 'bad' ? 'bad' : 'warn', age: age(d.activity?.[0]?.t), open: a => a.navigateToDOVerify(d.ref),
    }));
    receivingQueue().filter(r => r.receivable).forEach(r => add({
      stage: 'receiving', key: 'rcv-' + r.doRef, ref: r.doRef, verb: 'Receive', title: `Arrived — scan & count the goods`,
      sub: `${r.po} · ${r.supplier}`, tone: 'warn', age: null, open: a => a.navigateToReceivingSession(r.doRef),
    }));
    const byGrn = {};
    putawayQueue().filter(p => !p.blocked && p.sku).forEach(p => { (byGrn[p.grn] = byGrn[p.grn] || []).push(p); });
    Object.entries(byGrn).forEach(([grn, lines]) => add({
      stage: 'storage', key: 'put-' + grn, ref: grn, verb: 'Put away', title: `${lines.length} line${lines.length === 1 ? '' : 's'} waiting for a bin`,
      sub: lines.map(l => l.product).slice(0, 3).join(', ') + (lines.length > 3 ? '…' : ''), tone: 'info', age: null,
      open: a => a.showWorkspace('receiving', { recvTab: 'putaway', grnDetailRef: null, exceptionDetailRef: null, recvSessionRef: null }),
    }));
  }

  if (user.role === 'Administrator') {
    USERS.filter(u => u.status === 'Invited').forEach(u => add({
      key: 'inv-' + u.email, ref: u.name, verb: 'Review', title: 'Invitation not yet accepted', sub: `${u.role} · ${u.email}`,
      tone: 'info', age: null, open: a => a.showWorkspace('settings', { settingsTab: 'users' }),
    }));
  }

  return out.sort((x, y) => (TONE_RANK[x.tone] ?? 3) - (TONE_RANK[y.tone] ?? 3) || (y.age || 0) - (x.age || 0));
}

/** { stageKey: n } — how many of the user's actions sit in each pipeline stage (for the flow badges). */
export function actionCountsByStage(user) {
  const out = {};
  actionsFor(user).forEach(a => { if (a.stage) out[a.stage] = (out[a.stage] || 0) + 1; });
  return out;
}

/** The user's own items that are moving, and who they're waiting on. */
export function waitingOnOthers(user) {
  if (!user) return [];
  const out = [];
  PRS.filter(p => p.requester === user.name).forEach(p => {
    const a = nextActor('pr', p);
    if (!a || a.person === user.name) return;
    out.push({ key: 'w-' + p.ref, ref: p.ref, title: `${money(prTotal(p))} · ${p.status}`, waitingOn: actorLabel(a), verb: a.verb, age: age(prSince(p)), open: x => x.navigateToPR(p.ref) });
  });
  POS.filter(p => p.createdBy === user.name && p.status === 'Pending Approval').forEach(p => out.push({
    key: 'w-' + p.ref, ref: p.ref, title: `${money(poTotals(p).grand)} · ${p.supplier}`, waitingOn: MANAGER, verb: `approve (POs ${poApprovalText()})`, age: age(lastActivity(p)), open: x => x.navigateToPO(p.ref),
  }));
  EXCEPTIONS.filter(e => e.status === 'Pending Authorization' && e.proposal?.by === user.name).forEach(e => out.push({
    key: 'w-' + e.ref, ref: e.ref, title: `${e.category} · resolution proposed`, waitingOn: MANAGER, verb: 'authorize the resolution', age: age(e.proposal.time), open: x => x.navigateToException(e.ref),
  }));
  return out;
}

/** What each role is responsible for, in plain words (Overview, under the title). */
export const ROLE_DUTIES = {
  // Live from Settings: the PO limit and the sign-off severities.
  get [MANAGER]() { return `You approve budget requests and POs ${poApprovalText()}, assign exceptions to an owner and sign off ${CONFIG.exceptions.signoff.join('/')} resolutions.`; },
  [PROCUREMENT]: 'You turn approved requests into purchase orders, confirm imported POs and investigate the exceptions assigned to you.',
  [WAREHOUSE]: 'You check delivery orders at the dock, scan & count goods to post the GRN, and put stock away into bins.',
  Administrator: 'You manage users, roles, approval rules, budgets and the product catalogue — you don’t take part in the order flow itself.',
};
