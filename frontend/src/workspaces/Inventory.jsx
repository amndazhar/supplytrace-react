import { PRODUCTS, PRS, REPLENISHMENT, findProduct, findReplenishment, productAvailable, productOnHand } from '@shared/data.js';
import { useApp } from '../state/AppState.jsx';
import { Chevron, DetailHead, EmptyState, Metric, PageHead, TabRow } from '../components/ui.jsx';
import { newPRRef } from '../lib/metrics.js';

function useCreateDraftPR() {
  const { nav, actions } = useApp();
  return (sku) => {
    const p = findProduct(sku);
    const r = findReplenishment(sku);
    const ref = newPRRef();
    PRS.push({
      ref, requester: 'Amanda M.', dept: 'Warehouse Ops', justification: `Replenishment recommendation for ${p.name}.`, requiredBy: r ? r.suggestedDate : 'TBD', supplier: null,
      items: [{ desc: p.name, qty: r ? r.suggestedQty : 1, unit: p.unit, unitCost: r ? r.estimatedUnitCost : 0 }], status: 'Pending Approval', submittedAt: 'Just now',
      approvals: [], attachments: [], activity: [{ t: 'Just now', e: `${ref} created from replenishment recommendation` }],
    });
    actions.showToast(`${ref} created as draft`);
    if (nav.workspace === 'inventory') actions.rerender();
  };
}

function StockOverview() {
  const { actions } = useApp();
  return (
    <section className="subpanel">
      {PRODUCTS.map(p => {
        const onHand = productOnHand(p), available = productAvailable(p), low = available <= p.reorderPoint;
        return (
          <div key={p.sku} className="list-row" onClick={() => actions.navigateToProduct(p.sku)}>
            <div><div className="row-title">{p.name}</div><div className="row-sub">{p.sku} · {p.category}</div></div>
            <div className="row-sub hide-mobile">{onHand} {p.unit} on hand</div>
            <div className="row-sub" style={{ textAlign: 'right' }}>{available} available</div>
            <span className={`status ${low ? 'warn' : 'good'}`}>{low ? 'Low stock' : 'Healthy'}</span>
            <Chevron />
          </div>
        );
      })}
    </section>
  );
}

function StockIssues() {
  const { actions } = useApp();
  const all = [];
  PRODUCTS.forEach(p => p.issues.forEach(i => all.push({ ...i, product: p.name, sku: p.sku })));
  if (all.length === 0) return <EmptyState>No stock issues on file.</EmptyState>;
  return (
    <section className="subpanel">
      {all.map((i, idx) => (
        <div key={idx} className="list-row" onClick={() => actions.navigateToProduct(i.sku)}>
          <div><div className="row-title">{i.ref}</div><div className="row-sub">{i.product}</div></div>
          <div className="row-sub hide-mobile">{i.qty} {i.unit} → {i.recipient}</div>
          <div className="row-sub" style={{ textAlign: 'right' }}>{i.date}</div>
          <span className={`status ${i.status.includes('Awaiting') ? 'warn' : 'good'}`}>{i.status}</span>
          <Chevron />
        </div>
      ))}
    </section>
  );
}

function Replenishment() {
  const createDraftPR = useCreateDraftPR();
  if (REPLENISHMENT.length === 0) return <EmptyState>No replenishment recommendations right now.</EmptyState>;
  return (
    <section className="subpanel">
      {REPLENISHMENT.map(r => {
        const p = findProduct(r.sku);
        return (
          <div key={r.sku} style={{ padding: 16, borderBottom: '1px solid #f0f0f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><b style={{ fontSize: 12 }}>{p.name}</b><span className="status warn">{r.status}</span></div>
            <p style={{ fontSize: 11, color: '#888', margin: '6px 0' }}>{r.explanation}</p>
            <div style={{ fontSize: 11, color: '#555' }}>Suggested: <b>{r.suggestedQty} {p.unit}</b> by {r.suggestedDate} · {r.confidence}</div>
            <button className="btn sm primary" style={{ marginTop: 8 }} onClick={() => createDraftPR(r.sku)}>Create draft PR</button>
          </div>
        );
      })}
    </section>
  );
}

function ProductDetail({ p }) {
  const createDraftPR = useCreateDraftPR();
  const rep = findReplenishment(p.sku);
  const onHand = productOnHand(p), available = productAvailable(p);
  return (
    <>
      <DetailHead backLabel="Back to inventory" eyebrow={p.category} title={p.name} sub={p.sku} />
      <section className="metrics" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>
        <Metric label="On hand" value={<>{onHand} <span style={{ fontSize: 13, fontWeight: 500 }}>{p.unit}</span></>} />
        <Metric label="Available" value={<>{available} <span style={{ fontSize: 13, fontWeight: 500 }}>{p.unit}</span></>} />
        <Metric label="Reorder point" value={p.reorderPoint} />
      </section>
      <div className="lower-grid">
        <section className="pipeline-card">
          <div className="panel-head"><div><div className="panel-title">By location</div></div></div>
          <div style={{ padding: '6px 21px 18px' }}>
            {p.locations.length === 0
              ? <EmptyState>No warehouse location assigned yet.</EmptyState>
              : p.locations.map((l, i) => <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, padding: '9px 0', borderBottom: '1px solid #f0f0f0' }}><span>{l.loc}{l.quarantined ? ' (quarantined)' : ''}</span><b>{l.qty} {p.unit}</b></div>)}
          </div>
          <div className="panel-head" style={{ borderTop: '1px solid var(--line)' }}><div><div className="panel-title">Recent movements</div></div></div>
          <div style={{ padding: '16px 21px' }}>
            {p.movements.length === 0
              ? <EmptyState>No movements recorded.</EmptyState>
              : <div className="record-timeline">{p.movements.slice(-5).reverse().map((m, i) => <div key={i} className="timeline-item"><b>{m.type} · {m.qty}</b><p>{m.from} → {m.to} · {m.time}</p></div>)}</div>}
          </div>
        </section>
        <section className="subpanel">
          {rep && (
            <>
              <div className="subpanel-head"><b>Replenishment</b></div>
              <div style={{ padding: '14px 16px' }}><p style={{ fontSize: 11, color: '#555', margin: '0 0 12px' }}>{rep.explanation}</p><button className="btn sm primary" onClick={() => createDraftPR(p.sku)}>Create draft PR</button></div>
            </>
          )}
          {p.issues.length > 0 && (
            <>
              <div className="subpanel-head"><b>Issues &amp; returns</b><span>{p.issues.length}</span></div>
              <div style={{ padding: '6px 16px 16px' }}>{p.issues.map((i, idx) => <div key={idx} style={{ fontSize: 11, padding: '6px 0', color: '#555', borderBottom: '1px solid #f5f5f5' }}>{i.ref} — {i.qty} {i.unit} to {i.recipient} ({i.status})</div>)}</div>
            </>
          )}
          {!rep && p.issues.length === 0 && (
            <>
              <div className="subpanel-head"><b>Status</b></div>
              <EmptyState>No open replenishment or issues.</EmptyState>
            </>
          )}
        </section>
      </div>
    </>
  );
}

export default function Inventory() {
  const { nav, actions } = useApp();
  const p = nav.productDetailRef ? findProduct(nav.productDetailRef) : null;
  if (p) return <ProductDetail p={p} />;
  const tab = nav.invTab;
  return (
    <>
      <PageHead eyebrow="Inventory" title="Inventory" sub="Inspect product balances, stock movements, issues and replenishment recommendations." />
      <TabRow tabs={[{ key: 'stock', label: 'Stock Overview' }, { key: 'issues', label: 'Stock Issues & Returns' }, { key: 'replen', label: 'Replenishment' }]} active={tab} onSelect={k => actions.rerender({ invTab: k })} />
      <div id="invTabBody">{tab === 'stock' ? <StockOverview /> : tab === 'issues' ? <StockIssues /> : <Replenishment />}</div>
    </>
  );
}
