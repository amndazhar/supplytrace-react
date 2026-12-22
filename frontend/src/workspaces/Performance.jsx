import { DELIVERY_ORDERS, EXCEPTIONS, GRNS, POS, PRS, REPLENISHMENT, SHIPMENTS, SUPPLIERS, money } from '@shared/data.js';
import { useApp } from '../state/AppState.jsx';
import { Chevron, PageHead, RankBar, TabRow } from '../components/ui.jsx';
import { WH_TONE_HEX } from '../lib/warehouse.js';

function SupplierPerf() {
  const withMetrics = SUPPLIERS.filter(s => s.metrics);
  const max = Math.max(...withMetrics.map(s => s.metrics.onTime), 1);
  return (
    <section className="subpanel" style={{ padding: 18 }}>
      <div style={{ fontSize: 11, fontWeight: 750, marginBottom: 10 }}>On-time delivery rate</div>
      {withMetrics.map(s => (
        <RankBar key={s.name} label={s.name} value={s.metrics.onTime} display={s.metrics.onTime + '%'} max={max} color={s.metrics.onTime < 85 ? WH_TONE_HEX.bad : 'var(--orange)'} />
      ))}
    </section>
  );
}

function DeliveryPerf() {
  const byStatus = {};
  SHIPMENTS.forEach(s => { byStatus[s.status] = (byStatus[s.status] || 0) + 1; });
  const max = Math.max(...Object.values(byStatus), 1);
  return (
    <section className="subpanel" style={{ padding: 18 }}>
      <div style={{ fontSize: 11, fontWeight: 750, marginBottom: 10 }}>Shipment status distribution</div>
      {Object.keys(byStatus).map(k => <RankBar key={k} label={k} value={byStatus[k]} max={max} />)}
    </section>
  );
}

function Reports() {
  const { actions } = useApp();
  const open = EXCEPTIONS.filter(e => e.status !== 'Resolved');
  const reports = [
    { name: 'Delivery Performance Report', desc: 'On-time rate and discrepancies by supplier', run: () => actions.rerender({ perfTab: 'delivery' }) },
    { name: 'Open Exposure Report', desc: money(open.reduce((s, e) => s + e.financialImpact, 0)) + ' across ' + open.length + ' open exceptions', run: () => actions.showWorkspace('receiving', { recvTab: 'exceptions' }) },
    { name: 'Replenishment Summary', desc: REPLENISHMENT.length + ' active recommendation(s)', run: () => actions.showWorkspace('inventory', { invTab: 'replen' }) },
  ];
  return (
    <section className="subpanel">
      {reports.map(r => (
        <div key={r.name} className="list-row" style={{ gridTemplateColumns: '1fr 24px' }} onClick={r.run}>
          <div><div className="row-title">{r.name}</div><div className="row-sub">{r.desc}</div></div>
          <Chevron />
        </div>
      ))}
    </section>
  );
}

function AuditTrail() {
  const entries = [];
  PRS.forEach(p => p.activity.forEach(a => entries.push({ ...a, ref: p.ref, kind: 'PR' })));
  POS.forEach(p => p.activity.forEach(a => entries.push({ ...a, ref: p.ref, kind: 'PO' })));
  DELIVERY_ORDERS.forEach(d => d.activity.forEach(a => entries.push({ ...a, ref: d.ref, kind: 'DO' })));
  GRNS.forEach(g => g.activity.forEach(a => entries.push({ ...a, ref: g.ref, kind: 'GRN' })));
  return (
    <section className="subpanel">
      <div className="attention">
        {entries.slice(-40).reverse().map((e, i) => (
          <div key={i} className="issue" style={{ cursor: 'default' }}><div className="issue-icon">◫</div><div><b>{e.kind} {e.ref}</b><p>{e.e} — {e.t}</p></div></div>
        ))}
      </div>
    </section>
  );
}

export default function Performance() {
  const { nav, actions } = useApp();
  const tab = nav.perfTab;
  return (
    <>
      <PageHead eyebrow="Management" title="Performance" sub="Supplier performance, delivery trends, reports and the audit trail." />
      <TabRow
        tabs={[{ key: 'suppliers', label: 'Supplier Performance' }, { key: 'delivery', label: 'Delivery Performance' }, { key: 'reports', label: 'Reports' }, { key: 'audit', label: 'Audit Trail' }]}
        active={tab} onSelect={k => actions.rerender({ perfTab: k })} />
      <div id="perfTabBody">
        {tab === 'suppliers' ? <SupplierPerf /> : tab === 'delivery' ? <DeliveryPerf /> : tab === 'reports' ? <Reports /> : <AuditTrail />}
      </div>
    </>
  );
}
