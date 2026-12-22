import { EXCEPTIONS, GRNS, RECONCILIATION_RUNS, findException, findGRN, money, putawayQueue, receivingQueue } from '@shared/data.js';
import { useApp } from '../state/AppState.jsx';
import { Chevron, DetailHead, EmptyState, Metric, PageHead, TabRow } from '../components/ui.jsx';
import { statusToneClass } from '../lib/metrics.js';

const exceptionTone = e => e.severity === 'Critical' ? 'bad' : e.status === 'Resolved' ? 'good' : 'warn';

function ReceivingQueue() {
  const { actions } = useApp();
  const q = receivingQueue();
  if (q.length === 0) return <EmptyState>Nothing waiting on physical receiving.</EmptyState>;
  const open = (it) => {
    if (it.receivable) return actions.showToast(`Opening receiving workspace for ${it.po}...`);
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

function PutawayList() {
  const { actions } = useApp();
  const items = putawayQueue();
  if (items.length === 0) return <EmptyState>Nothing is waiting on a warehouse location.</EmptyState>;
  const assign = () => {
    const bin = window.prompt('Enter a warehouse bin location (e.g. WH1-A-05):', 'WH1-A-05');
    if (!bin) return;
    actions.showToast(`Assigned to ${bin}`);
  };
  return (
    <section className="subpanel">
      {items.map((it, i) => (
        <div key={i} className="issue" style={{ padding: '14px 16px' }}>
          <div className="issue-icon">⌖</div>
          <div style={{ flex: 1 }}><b>{it.product} · {it.qty} {it.unit}</b><p>{it.grn} · {it.supplier}{it.blockedNote ? ' — ' + it.blockedNote : ''}</p></div>
          {it.blocked ? <span className="status bad">Blocked</span> : <button className="btn sm" onClick={assign}>Assign location</button>}
        </div>
      ))}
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
            <span className={`status ${exceptionTone(e)}`}>{e.severity}</span>
            <Chevron />
          </div>
        ))}
      </section>
    </>
  );
}

function GRNDetail({ g }) {
  const { actions } = useApp();
  return (
    <>
      <DetailHead backLabel="Back to receiving" eyebrow="Goods received note" title={g.ref} sub={`${g.supplier} · ${g.po} · ${g.date}`}>
        <span className={`status ${statusToneClass(g.totals.unresolved > 0 ? 'warn' : 'good')}`}>{g.status}</span>
      </DetailHead>
      <section className="metrics" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>
        <Metric label="Accepted" value={g.totals.accepted} />
        <Metric label="Damaged" value={g.totals.damaged} />
        <Metric label="Unresolved" value={g.totals.unresolved} valueClass="orange" />
      </section>
      <div className="lower-grid">
        <section className="pipeline-card">
          <div className="panel-head"><div><div className="panel-title">Lines</div><div className="panel-sub">{g.lines.length} line(s)</div></div></div>
          <div style={{ padding: '6px 21px 18px' }}>
            {g.lines.map((l, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '9px 0', borderBottom: '1px solid #f0f0f0', fontSize: 12 }}>
                <span>{l.name}</span><span className={`status ${l.status === 'Matched' ? 'good' : 'warn'}`}>{l.status}</span>
              </div>
            ))}
          </div>
        </section>
        <section className="subpanel">
          {g.exceptionRef && (
            <>
              <div className="subpanel-head"><b>Exception</b></div>
              <div style={{ padding: '14px 16px' }}><button className="btn sm" onClick={() => actions.navigateToException(g.exceptionRef)}>View {g.exceptionRef}</button></div>
            </>
          )}
          <div className="subpanel-head"><b>Stock movements</b><span>{g.movements.length}</span></div>
          <div style={{ padding: '6px 16px 16px' }}>
            {g.movements.length === 0
              ? <EmptyState>No movements posted yet.</EmptyState>
              : g.movements.map((m, i) => <div key={i} style={{ fontSize: 11, padding: '6px 0', color: '#555', borderBottom: '1px solid #f5f5f5' }}>{m.product} → {m.to} <span style={{ color: '#999' }}>({m.type})</span></div>)}
          </div>
        </section>
      </div>
    </>
  );
}

function ExceptionDetail({ e }) {
  return (
    <>
      <DetailHead backLabel="Back to receiving" eyebrow="Exception" title={e.ref} sub={`${e.category} · ${e.supplier}`}>
        <span className={`status ${exceptionTone(e)}`}>{e.severity}</span>
      </DetailHead>
      <section className="metrics" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>
        <Metric label="Status" value={e.status} valueStyle={{ fontSize: 16 }} />
        <Metric label="Financial impact" value={e.financialImpact > 0 ? money(e.financialImpact) : '—'} valueClass="orange" />
        <Metric label="Assigned to" value={e.assignedTo || 'Unassigned'} valueStyle={{ fontSize: 16 }} />
      </section>
      <div className="lower-grid">
        <section className="pipeline-card">
          <div className="panel-head"><div><div className="panel-title">Expected vs actual</div></div></div>
          <div style={{ padding: '18px 21px' }}>
            <p style={{ fontSize: 12, color: '#555', lineHeight: 1.8, margin: 0 }}><b>Expected:</b> {e.expectedValue}<br /><b>Actual:</b> {e.actualValue}</p>
            {e.resolution && <div className="status good" style={{ marginTop: 14 }}>{e.resolution.decision}</div>}
          </div>
        </section>
        <section className="subpanel">
          <div className="subpanel-head"><b>Notes</b><span>{e.notes.length}</span></div>
          <div style={{ padding: '6px 16px 16px' }}>
            {e.notes.map((n, i) => <p key={i} style={{ fontSize: 11, color: '#555', margin: '10px 0', paddingBottom: 10, borderBottom: '1px solid #f5f5f5' }}><b>{n.author}</b> — {n.text}</p>)}
          </div>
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
