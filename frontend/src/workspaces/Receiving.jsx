import { useState } from 'react';
import {
  EXCEPTIONS, EXCEPTION_NEEDS_SIGNOFF, GRNS, RECONCILIATION_RUNS, USERS, addExceptionNote, assignException, authorizeException,
  findDO, findException, findGRN, money, putawayLine, putawayQueue, receivingQueue, resolveException,
} from '@shared/data.js';
import { useApp } from '../state/AppState.jsx';
import { useAuth } from '../state/AuthState.jsx';
import { Chevron, DetailHead, EmptyState, Metric, PageHead, TabRow } from '../components/ui.jsx';
import { ActionPanel, DecisionForm } from '../components/DetailKit.jsx';
import { statusToneClass } from '../lib/metrics.js';
import { MANAGER, PROCUREMENT, WAREHOUSE, actorLabel, isMyTurn, nextActor, statusTone } from '../lib/workflow.js';
import { WH_ZONES, WH_ZONE_LABELS, rebuildBins } from '../lib/warehouse.js';
import GRNDetail from './GRNDetail.jsx';
import ReceivingSession from './ReceivingSession.jsx';

const exceptionTone = e => e.severity === 'Critical' ? 'bad' : e.status === 'Resolved' ? 'good' : 'warn';

function ReceivingQueue() {
  const { actions } = useApp();
  const q = receivingQueue();
  if (q.length === 0) return <EmptyState>Nothing waiting on physical receiving.</EmptyState>;
  const open = (it) => {
    if (it.receivable) return actions.navigateToReceivingSession(it.doRef);
    if (it.reviewHref && it.reviewHref.includes('do-verification')) return actions.navigateToDOVerify(it.doRef);
    actions.showToast('DO still processing');
  };
  return (
    <section className="subpanel">
      {q.map((it, i) => (
        <div key={i} className="issue" style={{ padding: '14px 16px' }} onClick={() => open(it)}>
          <div className="issue-icon">▦</div>
          <div style={{ flex: 1 }}><b>{it.po} · {it.supplier}</b><p>{it.doRef} · {it.eta}{it.blockedNote ? ' — ' + it.blockedNote : ''}</p></div>
          <span className={`status ${statusToneClass(it.vtone)}`}>{it.verification}</span>
        </div>
      ))}
    </section>
  );
}

function GRNList() {
  const { actions } = useApp();
  return (
    <section className="subpanel">
      {GRNS.map(g => (
        <div key={g.ref} className="list-row" onClick={() => actions.navigateToGRN(g.ref)}>
          <div><div className="row-title">{g.ref}</div><div className="row-sub">{g.supplier} · {g.po}</div></div>
          <div className="row-sub hide-mobile">{g.date}</div>
          <div className="row-sub" style={{ textAlign: 'right' }}>{g.operator}</div>
          <span className={`status ${statusToneClass(g.totals.unresolved > 0 ? 'warn' : 'good')}`}>{g.status}</span>
          <Chevron />
        </div>
      ))}
    </section>
  );
}

const STORAGE_BINS = WH_ZONES.filter(z => z.id !== 'QUAR').flatMap(z => z.bins.map(b => ({ bin: b, label: `${b} · ${WH_ZONE_LABELS[z.id]}` })));

function PutawayRow({ it, canPut }) {
  const { actions } = useApp();
  const { user } = useAuth();
  const [bin, setBin] = useState('');
  const [error, setError] = useState('');
  const confirm = () => {
    const r = putawayLine(it.grn, it.product, bin, user);
    if (!r.ok) { setError(r.error); return; }
    rebuildBins();
    actions.showToast(r.next);
    actions.rerender();
  };
  const holdRef = it.blocked ? (findGRN(it.grn)?.exceptionRef || null) : null;
  return (
    <div className="issue putaway-row" style={{ padding: '14px 16px' }}>
      <div className="issue-icon">⌖</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <b>{it.product} · {it.qty} {it.unit}</b>
        <p>{it.grn} · {it.supplier}{it.blockedNote ? ' — ' + it.blockedNote : ''}</p>
        {error && <p className="act-error" role="alert">{error}</p>}
      </div>
      {it.blocked
        ? (holdRef ? <button className="btn sm" onClick={() => actions.navigateToException(holdRef)}>Held by {holdRef} ›</button> : <span className="status bad">Held</span>)
        : canPut
          ? <div className="putaway-act">
              <select aria-label={`Bin for ${it.product}`} value={bin} onChange={e => setBin(e.target.value)}>
                <option value="">Choose bin…</option>
                {STORAGE_BINS.map(b => <option key={b.bin} value={b.bin}>{b.label}</option>)}
              </select>
              <button className="btn sm primary" disabled={!bin} onClick={confirm}>Put away</button>
            </div>
          : <span className="status warn">Warehouse to put away</span>}
    </div>
  );
}

function PutawayList() {
  const { user } = useAuth();
  const items = putawayQueue();
  if (items.length === 0) return <EmptyState>Nothing is waiting on a warehouse location.</EmptyState>;
  const canPut = user.role === WAREHOUSE;
  return (
    <section className="subpanel">
      {!canPut && <div className="subpanel-head"><b>Putaway</b><span>Done by Warehouse Operators — shown here for tracking</span></div>}
      {items.map((it, i) => <PutawayRow key={it.grn + it.product + i} it={it} canPut={canPut} />)}
    </section>
  );
}

function ExceptionsView() {
  const { actions } = useApp();
  return (
    <>
      <section className="subpanel" style={{ marginBottom: 16 }}>
        <div className="subpanel-head"><b>Reconciliation runs</b><span>{RECONCILIATION_RUNS.length}</span></div>
        {RECONCILIATION_RUNS.map(r => (
          <div key={r.ref} className="list-row" style={{ gridTemplateColumns: '1.4fr .9fr 90px 24px' }} onClick={() => actions.showToast(`${r.ref}: ` + (r.totalsNote || r.status))}>
            <div><div className="row-title">{r.ref}</div><div className="row-sub">{r.supplier} · {r.po}</div></div>
            <div className="row-sub hide-mobile">{r.date || 'Awaiting delivery'}</div>
            <span className={`status ${r.status === 'Clear' ? 'good' : 'warn'}`}>{r.status}</span>
            <Chevron />
          </div>
        ))}
      </section>
      <section className="subpanel">
        <div className="subpanel-head"><b>Exceptions</b><span>{EXCEPTIONS.filter(e => e.status !== 'Resolved').length} open</span></div>
        {EXCEPTIONS.map(e => (
          <div key={e.ref} className="list-row" onClick={() => actions.navigateToException(e.ref)}>
            <div><div className="row-title">{e.ref}</div><div className="row-sub">{e.category} · {e.supplier}</div></div>
            <div className="row-sub hide-mobile">{e.financialImpact > 0 ? money(e.financialImpact) : '—'}</div>
            <span className={`status ${statusTone(e.status, 'exception')}`}>{e.status === 'Open' ? 'Unassigned' : e.status}</span>
            <Chevron />
          </div>
        ))}
      </section>
    </>
  );
}

const RESOLUTIONS = {
  default: ['Supplier credit note requested', 'Accepted as delivered', 'Return to supplier', 'Invoice corrected', 'Written off'],
  'Unidentified Item / Not on PO': ['Accept into stock (PO amended)', 'Return to supplier'],
  'Item Not on PO': ['Accept into stock (PO amended)', 'Return to supplier'],
  'Duplicate Invoice': ['Duplicate invoice voided', 'Payment blocked — credit requested'],
};
const STAFF = USERS.filter(u => u.status === 'Active' && (u.role === PROCUREMENT || u.role === MANAGER));

function AssignControls({ e, user, done }) {
  const [who, setWho] = useState(e.assignedTo || '');
  return (
    <DecisionForm options={[{ key: 'assign', label: e.assignedTo ? 'Reassign' : 'Assign owner', primary: !e.assignedTo }]}
      onSubmit={() => done(assignException(e, user, who))}>
      <label className="act-inline">Owner
        <select value={who} onChange={ev => setWho(ev.target.value)}>
          <option value="">Choose who investigates…</option>
          {STAFF.map(u => <option key={u.name} value={u.name}>{u.name} · {u.role}</option>)}
        </select>
      </label>
    </DecisionForm>
  );
}

function ResolveControls({ e, user, done }) {
  const choices = RESOLUTIONS[e.category] || RESOLUTIONS.default;
  const [decision, setDecision] = useState('');
  const propose = user.role === PROCUREMENT && EXCEPTION_NEEDS_SIGNOFF(e);
  return (
    <DecisionForm
      options={[{ key: 'resolve', label: propose ? 'Propose resolution' : 'Resolve', primary: true, ask: 'Explain the resolution (what was agreed, with whom)', confirm: propose ? 'Send to Manager for sign-off' : 'Resolve exception' }]}
      onSubmit={(_, reason) => done(resolveException(e, user, { decision, reason }))}>
      <label className="act-inline">Resolution
        <select value={decision} onChange={ev => setDecision(ev.target.value)}>
          <option value="">Choose…</option>
          {choices.map(c => <option key={c}>{c}</option>)}
        </select>
      </label>
      {propose && <p className="act-check warn">{e.severity} severity — a Manager / Supervisor signs off your proposed resolution before it closes.</p>}
    </DecisionForm>
  );
}

function ExceptionActions({ e }) {
  const { actions } = useApp();
  const { user } = useAuth();
  const actor = nextActor('exception', e);
  const mine = isMyTurn(user, 'exception', e);
  const done = r => { if (r.ok) { actions.showToast(r.next); actions.rerender(); } return r; };
  const props = { e, user, done };
  const isMgr = user.role === MANAGER, isProc = user.role === PROCUREMENT;

  if (e.status === 'Resolved') {
    const r = e.resolution || {};
    return <ActionPanel done={`Resolved — ${r.decision || 'closed'}${r.authorizedBy ? ' · by ' + r.authorizedBy : ''}`} quote={r.reason} quoteBy={r.proposedBy && r.proposedBy !== r.authorizedBy ? `proposed by ${r.proposedBy}` : null} />;
  }
  if (e.status === 'Pending Authorization') {
    const p = e.proposal || {};
    return (
      <ActionPanel mine={mine} verb={mine ? 'authorize or send back the proposed resolution' : actor.verb} waitingOn={actorLabel(actor)}
        quote={`${p.decision} — ${p.reason}`} quoteBy={`${p.by}, proposed ${p.time}`}>
        {mine && <DecisionForm
          options={[{ key: 'yes', label: 'Authorize & resolve', primary: true }, { key: 'no', label: 'Send back', ask: 'What still needs investigating?', confirm: 'Send back' }]}
          onSubmit={(k, reason) => done(authorizeException(e, user, { approve: k === 'yes', reason }))} />}
      </ActionPanel>
    );
  }
  if (!e.assignedTo) {
    return (
      <ActionPanel mine={mine} verb={mine ? 'assign someone to investigate' : actor.verb} waitingOn={actorLabel(actor)}
        note={isProc ? 'Or take it yourself if it is yours to investigate.' : null}>
        {mine && <AssignControls {...props} />}
        {isProc && <DecisionForm options={[{ key: 'take', label: 'Take it — I’ll investigate' }]} onSubmit={() => done(assignException(e, user, user.name))} />}
      </ActionPanel>
    );
  }
  // Under investigation
  return (
    <ActionPanel mine={mine} verb={mine ? 'investigate and resolve' : actor.verb} waitingOn={actorLabel(actor)}
      note={isMgr ? 'You can reassign it, or resolve it directly.' : null}>
      {(mine || isMgr) && <ResolveControls {...props} />}
      {isMgr && <AssignControls {...props} />}
    </ActionPanel>
  );
}

function NoteBox({ e }) {
  const { actions } = useApp();
  const { user } = useAuth();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  if (user.role !== MANAGER && user.role !== PROCUREMENT) return null;
  const add = () => {
    const r = addExceptionNote(e, user, text);
    if (!r.ok) { setError(r.error); return; }
    actions.showToast(r.next);
    actions.rerender();
  };
  return (
    <div className="act-notebox">
      <textarea rows={2} value={text} onChange={ev => setText(ev.target.value)} placeholder="Add a note — findings, supplier contact, next step" aria-label="Add a note" />
      <button className="btn sm" onClick={add}>Add note</button>
      {error && <p className="act-error" role="alert">{error}</p>}
    </div>
  );
}

function ExceptionDetail({ e }) {
  return (
    <>
      <DetailHead backLabel="Back to receiving" eyebrow="Exception" title={e.ref} sub={`${e.category} · ${e.supplier}`}>
        <div className="prd-head-actions">
          <span className={`status ${exceptionTone(e)}`}>{e.severity}</span>
          <span className={`status prd-status ${statusTone(e.status, 'exception')}`}>{e.status === 'Open' ? 'Unassigned' : e.status}</span>
        </div>
      </DetailHead>
      <ExceptionActions e={e} />
      <section className="metrics" style={{ gridTemplateColumns: 'repeat(3,minmax(0,1fr))' }}>
        <Metric label="Owner" value={e.assignedTo || 'Unassigned'} valueStyle={{ fontSize: 16 }} />
        <Metric label="Financial impact" value={e.financialImpact > 0 ? money(e.financialImpact) : '—'} valueClass="orange" note={e.financialLabel} />
        <Metric label="Linked records" value={[e.po, e.grn].filter(Boolean).join(' · ') || '—'} valueStyle={{ fontSize: 13 }} />
      </section>
      <div className="lower-grid">
        <section className="pipeline-card">
          <div className="panel-head"><div><div className="panel-title">Expected vs actual</div></div></div>
          <div style={{ padding: '18px 21px' }}>
            <p style={{ fontSize: 12, color: '#555', lineHeight: 1.8, margin: 0 }}><b>Expected:</b> {e.expectedValue}<br /><b>Actual:</b> {e.actualValue}</p>
            {e.supplierResponses?.length > 0 && <blockquote className="act-quote">“{e.supplierResponses[e.supplierResponses.length - 1].text}”<cite>— {e.supplierResponses[e.supplierResponses.length - 1].from}</cite></blockquote>}
          </div>
        </section>
        <section className="subpanel">
          <div className="subpanel-head"><b>Notes & history</b><span>{e.notes.length}</span></div>
          <ol className="prd-activity" style={{ padding: '6px 16px 0' }}>
            {e.notes.slice().reverse().map((n, i) => <li key={i}><b>{n.author}</b> — {n.text}<small>{n.time}</small></li>)}
          </ol>
          <NoteBox e={e} />
        </section>
      </div>
    </>
  );
}

export default function Receiving() {
  const { nav, actions } = useApp();
  const g = nav.grnDetailRef ? findGRN(nav.grnDetailRef) : null;
  if (g) return <GRNDetail g={g} />;
  const e = nav.exceptionDetailRef ? findException(nav.exceptionDetailRef) : null;
  if (e) return <ExceptionDetail e={e} />;
  const session = nav.recvSessionRef ? findDO(nav.recvSessionRef) : null;
  if (session) return <ReceivingSession d={session} />;
  const tab = nav.recvTab;
  return (
    <>
      <PageHead eyebrow="Delivery" title="Receiving & GRN" sub="Find deliveries ready for receiving, review goods received notes, and resolve exceptions." />
      <TabRow
        tabs={[{ key: 'queue', label: 'Receiving Queue' }, { key: 'grns', label: 'GRNs' }, { key: 'putaway', label: 'Putaway' }, { key: 'exceptions', label: 'Reconciliation & Exceptions' }]}
        active={tab} onSelect={k => actions.rerender({ recvTab: k })} />
      <div id="recvTabBody">
        {tab === 'queue' ? <ReceivingQueue /> : tab === 'grns' ? <GRNList /> : tab === 'putaway' ? <PutawayList /> : <ExceptionsView />}
      </div>
    </>
  );
}
