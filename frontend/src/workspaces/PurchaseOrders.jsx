import { POS, SUPPLIERS, findPO, findSupplier, money, poTotals, supplierPOs } from '@shared/data.js';
import { useApp } from '../state/AppState.jsx';
import { Chevron, DetailHead, EmptyState, Metric, PageHead, TabRow } from '../components/ui.jsx';
import { statusToneClass } from '../lib/metrics.js';
import PODetail from './PODetail.jsx';

const PO_STATUSES = ['All', 'Pending Approval', 'Pending Review', 'Open', 'Partially Received', 'Closed'];

function PoList() {
  const { nav, actions } = useApp();
  const f = nav.poFilter;
  const list = f === 'All' ? POS : POS.filter(p => p.status === f || (f === 'Partially Received' && p.status.includes('Partially')));
  return (
    <>
      <div className="chip-row">
        {PO_STATUSES.map(s => <span key={s} className={`chip ${f === s ? 'active' : ''}`} onClick={() => actions.rerender({ poFilter: s })}>{s}</span>)}
      </div>
      <section className="subpanel" id="poRows">
        {list.length === 0 ? <EmptyState>No purchase orders in this status.</EmptyState> : list.map(p => (
          <div key={p.ref} className="list-row" onClick={() => actions.navigateToPO(p.ref)}>
            <div><div className="row-title">{p.ref}</div><div className="row-sub">{p.supplier}</div></div>
            <div className="row-sub hide-mobile">{p.orderDate}</div>
            <div className="row-title" style={{ textAlign: 'right' }}>{money(poTotals(p).grand)}</div>
            <span className={`status ${statusToneClass(p.status === 'Closed' ? 'good' : p.status.includes('Pending') ? 'warn' : 'good')}`}>{p.status}</span>
            <Chevron />
          </div>
        ))}
      </section>
    </>
  );
}

function PoSuppliers() {
  const { actions } = useApp();
  return (
    <section className="subpanel">
      <div className="supplier-list">
        {SUPPLIERS.map(s => (
          <div key={s.name} className="supplier-row" onClick={() => actions.navigateToSupplierPO(s.name)}>
            <div><div className="supplier-name">{s.name}</div><div className="supplier-meta">{s.code} · {s.address}</div></div>
            <div className="supplier-stat">{supplierPOs(s.name).length}<small>Purchase orders</small></div>
            <div className="supplier-stat hide-mobile">{s.metrics ? s.metrics.onTime + '%' : '—'}<small>On-time rate</small></div>
            <span className={`status ${s.status === 'Active' ? 'good' : 'warn'}`}>{s.status}</span>
          </div>
        ))}
      </div>
    </section>
  );
}


function SupplierDetail({ s }) {
  const { actions } = useApp();
  const orders = supplierPOs(s.name);
  return (
    <>
      <DetailHead backLabel="Back to suppliers" eyebrow="Supplier" title={s.name} sub={`${s.code} · ${s.address}`}>
        <span className={`status ${s.status === 'Active' ? 'good' : 'warn'}`}>{s.status}</span>
      </DetailHead>
      <section className="metrics" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>
        <Metric label="Lead time" value={s.leadTimeDays != null ? s.leadTimeDays + 'd' : '—'} />
        <Metric label="On-time rate" value={s.metrics ? s.metrics.onTime + '%' : '—'} />
        <Metric label="Open disputes" value={s.metrics ? s.metrics.disputes : '—'} />
      </section>
      <div className="lower-grid">
        <section className="pipeline-card">
          <div className="panel-head"><div><div className="panel-title">Purchase orders</div><div className="panel-sub">{orders.length} on file</div></div></div>
          {orders.length === 0 ? <EmptyState>No purchase orders on file.</EmptyState> : orders.map(p => (
            <div key={p.ref} className="list-row" style={{ gridTemplateColumns: '1fr 100px 90px 24px' }} onClick={() => actions.navigateToPO(p.ref)}>
              <div><div className="row-title">{p.ref}</div><div className="row-sub">{p.orderDate}</div></div>
              <div className="row-sub" style={{ textAlign: 'right' }}>{money(poTotals(p).grand)}</div>
              <span className={`status ${p.status === 'Closed' ? 'good' : 'warn'}`}>{p.status}</span>
              <Chevron />
            </div>
          ))}
        </section>
        <section className="subpanel">
          <div className="subpanel-head"><b>Contact</b></div>
          <div style={{ padding: '14px 16px', fontSize: 11, color: '#555', lineHeight: 1.8 }}>{s.contact.email}<br />{s.contact.phone}<br />{s.address}</div>
        </section>
      </div>
    </>
  );
}

export default function PurchaseOrders() {
  const { nav, actions } = useApp();
  const po = nav.poDetailRef ? findPO(nav.poDetailRef) : null;
  if (po) return <PODetail po={po} />;
  const sup = nav.poSupplierDetailName ? findSupplier(nav.poSupplierDetailName) : null;
  if (sup) return <SupplierDetail s={sup} />;
  return (
    <>
      <PageHead eyebrow="Procurement" title="Purchase orders" sub="Monitor internal and imported purchase orders." />
      <TabRow tabs={[{ key: 'list', label: 'Orders' }, { key: 'suppliers', label: 'Suppliers' }]} active={nav.poTab} onSelect={k => actions.rerender({ poTab: k })} />
      <div id="poTabBody">{nav.poTab === 'list' ? <PoList /> : <PoSuppliers />}</div>
    </>
  );
}
