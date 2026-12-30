import { useState } from 'react';
import {
  EXCEPTIONS, EXCEPTION_NEEDS_SIGNOFF, GRNS, RECONCILIATION_RUNS, USERS, addExceptionNote, assignException, authorizeException,
  findDO, findException, findGRN, money, putawayLine, putawayQueue, receivingQueue, resolveException,
} from '@shared/data.js';
import { useApp } from '../state/AppState.jsx';
import { useAuth } from '../state/AuthState.jsx';
import { Chevron, DetailHead, EmptyState, Metric, PageHead, TabRow } from '../components/ui.jsx';
import { ActionDrawer, HeadActions, KeyRows, NextStep } from '../components/DetailKit.jsx';
import RecordTimeline from '../components/RecordTimeline.jsx';
import { ArrowUpRight, CircleAlert, Info, OctagonAlert, TriangleAlert } from 'lucide-react';
import { canAccess } from '../lib/access.js';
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
// Live list — Settings › Users can add, change or deactivate people.
const STAFF = () => USERS.filter(u => u.status === 'Active' && (u.role === PROCUREMENT || u.role === MANAGER));

const exSummary = e => [
  ['Exception', `${e.category} · ${e.severity}`],
  ['Supplier', e.supplier],
  ['Expected / actual', `${e.expectedValue} → ${e.actualValue}`],
  e.financialImpact > 0 && ['Financial impact', money(e.financialImpact)],
];

function AssignDrawer({ e, user }) {
  const [who, setWho] = useState(e.assignedTo || '');
  return (
    <ActionDrawer eyebrow={e.assignedTo ? 'Reassign exception' : 'Assign exception'} title={e.ref} sub="The owner investigates and proposes or records the resolution."
      confirm={e.assignedTo ? 'Reassign' : 'Assign owner'} onConfirm={() => assignException(e, user, who)}>
      <KeyRows rows={exSummary(e)} />
      <div className="field-row"><label>Owner *</label>
        <select value={who} onChange={ev => setWho(ev.target.value)}>
          <option value="">Choose who investigates…</option>
          {STAFF().map(u => <option key={u.name} value={u.name}>{u.name} · {u.role}</option>)}
        </select>
      </div>
    </ActionDrawer>
  );
}

function ResolveDrawer({ e, user }) {
  const choices = RESOLUTIONS[e.category] || RESOLUTIONS.default;
  const [decision, setDecision] = useState('');
  const propose = user.role === PROCUREMENT && EXCEPTION_NEEDS_SIGNOFF(e);
  return (
    <ActionDrawer eyebrow={propose ? 'Propose resolution' : 'Resolve exception'} title={e.ref}
      sub={propose ? `${e.severity} severity — a Manager / Supervisor signs off before it closes.` : `Closing it updates ${e.grn || 'the linked records'}${e.grn ? ' and releases any held goods' : ''}.`}
      confirm={propose ? 'Send for sign-off' : 'Resolve exception'}
      field={{ label: 'What was agreed, and with whom', required: true }}
      onConfirm={reason => resolveException(e, user, { decision, reason })}>
      <KeyRows rows={exSummary(e)} />
      <div className="field-row"><label>Resolution *</label>
        <select value={decision} onChange={ev => setDecision(ev.target.value)}>
          <option value="">Choose…</option>
          {choices.map(c => <option key={c}>{c}</option>)}
        </select>
      </div>
    </ActionDrawer>
  );
}

function AuthorizeDrawer({ e, user, approve }) {
  const p = e.proposal || {};
  return (
    <ActionDrawer eyebrow={approve ? 'Authorize resolution' : 'Send back'} title={e.ref}
      sub={approve ? 'The exception closes with this resolution.' : `It goes back to ${e.assignedTo || 'the owner'} to keep investigating.`}
      confirm={approve ? 'Authorize & resolve' : 'Send back'} danger={!approve}
      field={approve ? { label: 'Comment', placeholder: 'Optional' } : { label: 'What still needs investigating?', required: true }}
      onConfirm={reason => authorizeException(e, user, { approve, reason })}>
      <KeyRows rows={[['Proposed', <b>{p.decision}</b>], ['By', `${p.by} · ${p.time}`]]} />
      <blockquote className="prd-quote act-drawer-quote">“{p.reason}”</blockquote>
      <KeyRows rows={exSummary(e)} />
    </ActionDrawer>
  );
}

/** Whose turn it is on this exception: header buttons (only yours) + the "Next step" line. */
function exTurn(e, user, actions) {
  const actor = nextActor('exception', e);
  const mine = isMyTurn(user, 'exception', e);
  const open = node => () => actions.openDrawer(node);
  const isMgr = user.role === MANAGER, isProc = user.role === PROCUREMENT;
  const waiting = <>Waiting on <b>{actorLabel(actor)}</b> to {actor?.verb}.</>;

  if (e.status === 'Resolved') {
    const r = e.resolution || {};
    return { next: { tone: 'good', label: 'Resolved', body: `${r.decision || 'Closed'}${r.authorizedBy ? ` — by ${r.authorizedBy}` : ''}${r.time ? `, ${r.time}` : ''}.`, quote: r.reason, quoteBy: r.proposedBy && r.proposedBy !== r.authorizedBy ? `proposed by ${r.proposedBy}` : null } };
  }
  if (e.status === 'Pending Authorization') {
    const p = e.proposal || {};
    const q = { quote: `${p.decision} — ${p.reason}`, quoteBy: p.by };
    if (mine) return {
      buttons: [
        { label: 'Send back', onClick: open(<AuthorizeDrawer e={e} user={user} approve={false} />) },
        { label: 'Authorize', primary: true, onClick: open(<AuthorizeDrawer e={e} user={user} approve />) },
      ],
      next: { tone: 'warn', label: 'Your action', body: `${p.by} proposed a resolution — authorize it or send it back.`, ...q },
    };
    return { next: { tone: 'info', body: waiting, ...q } };
  }
  if (!e.assignedTo) {
    const take = () => { const r = assignException(e, user, user.name); actions.showToast(r.ok ? r.next : r.error); if (r.ok) actions.rerender(); };
    if (mine) return { buttons: [{ label: 'Assign owner', primary: true, onClick: open(<AssignDrawer e={e} user={user} />) }], next: { tone: 'bad', label: 'Your action', body: 'No one owns this yet — assign someone to investigate.' } };
    return { buttons: isProc ? [{ label: 'Take it', primary: true, onClick: take }] : [], next: { tone: 'warn', body: <>{waiting}{isProc ? ' Or take it yourself if it’s yours to investigate.' : ''}</> } };
  }
  const resolveBtn = { label: isProc && EXCEPTION_NEEDS_SIGNOFF(e) ? 'Propose resolution' : 'Resolve', primary: true, onClick: open(<ResolveDrawer e={e} user={user} />) };
  if (mine) return { buttons: [resolveBtn], next: { tone: 'warn', label: 'Your action', body: 'Investigate, add notes as you go, then record the resolution.' } };
  if (isMgr) return { buttons: [{ label: 'Reassign', onClick: open(<AssignDrawer e={e} user={user} />) }, { ...resolveBtn, label: 'Resolve' }], next: { tone: 'info', body: <>{waiting} You can reassign it or resolve it directly.</> } };
  return { next: { tone: 'info', body: waiting } };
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

const SEVERITY_ICON = { Critical: OctagonAlert, High: TriangleAlert, Medium: CircleAlert, Low: Info };
function SeverityBadge({ severity }) {
  const Icon = SEVERITY_ICON[severity] || Info;
  return <span className={`sev-badge ${String(severity).toLowerCase()}`}><Icon size={12} strokeWidth={2.4} aria-hidden="true" />{severity}</span>;
}

/** PO / GRN references as links — plain text when this role can't open that record. */
function LinkedRecords({ e }) {
  const { actions } = useApp();
  const { user } = useAuth();
  const links = [
    e.po && { type: 'PO', ref: e.po, ws: 'po', go: () => actions.navigateToPO(e.po) },
    e.grn && { type: 'GRN', ref: e.grn, ws: 'receiving', go: () => actions.navigateToGRN(e.grn) },
  ].filter(Boolean);
  if (!links.length) return <span className="muted">—</span>;
  return (
    <span className="ex-links">
      {links.map(l => canAccess(user, l.ws)
        ? <button key={l.ref} type="button" className="ex-link" onClick={l.go}><em>{l.type}</em>{l.ref}<ArrowUpRight size={13} aria-hidden="true" /></button>
        : <span key={l.ref} className="ex-link static" title="You don't have access to this record"><em>{l.type}</em>{l.ref}</span>)}
    </span>
  );
}

function ExceptionDetail({ e }) {
  const { actions } = useApp();
  const { user } = useAuth();
  const turn = exTurn(e, user, actions);
  // Supplier replies belong in the same story as the team's notes.
  const timeline = [...e.notes, ...(e.supplierResponses || []).map(r => ({ author: r.from, time: r.time, text: r.text, supplier: true }))];
  return (
    <>
      {/* Three levels, three looks: severity is part of what the record *is* (badge beside the title),
          status is where it *is* (state pill), and the button is what *you* do next. */}
      <DetailHead backLabel="Back to receiving" eyebrow="Exception" title={e.ref}
        sub={<span className="ex-sub"><SeverityBadge severity={e.severity} />{e.category} · {e.supplier}</span>}>
        <HeadActions status={e.status === 'Open' ? 'Unassigned' : e.status} tone={statusTone(e.status, 'exception')} buttons={turn.buttons || []} />
      </DetailHead>
      {turn.next && <div className="ex-next"><NextStep tone={turn.next.tone} label={turn.next.label} quote={turn.next.quote} quoteBy={turn.next.quoteBy}>{turn.next.body}</NextStep></div>}
      <section className="metrics" style={{ gridTemplateColumns: 'repeat(3,minmax(0,1fr))' }}>
        <Metric label="Owner" value={e.assignedTo || 'Unassigned'} valueStyle={{ fontSize: 16 }} />
        <Metric label="Financial impact" value={e.financialImpact > 0 ? money(e.financialImpact) : '—'} valueClass="orange" note={e.financialLabel} />
        <Metric label="Linked records" value={<LinkedRecords e={e} />} />
      </section>
      <div className="lower-grid ex-grid">
        <section className="pipeline-card">
          <div className="panel-head"><div><div className="panel-title">Expected vs actual</div></div></div>
          <div className="ex-compare">
            <div className="ex-cmp expected"><small>Expected</small><p>{e.expectedValue}</p></div>
            <div className="ex-cmp actual"><small>Actual</small><p>{e.actualValue}</p></div>
          </div>
          {e.financialImpact > 0 && <p className="ex-impact">{e.financialLabel}: <b>{money(e.financialImpact)}</b></p>}
        </section>
        <section className="subpanel">
          <div className="subpanel-head"><b>Notes & history</b><span>{timeline.length} event{timeline.length === 1 ? '' : 's'} · newest first</span></div>
          <NoteBox e={e} />
          <RecordTimeline entries={timeline} maxHeight={460} />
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
