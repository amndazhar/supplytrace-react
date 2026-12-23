import { PRODUCTS, REPLENISHMENT, findProduct, money, productAvailable, productOnHand } from '@shared/data.js';
import { useApp } from '../state/AppState.jsx';
import { Chevron, EmptyState, PageHead, TabRow } from '../components/ui.jsx';
import ProductDetail, { replenishmentPR, useRaiseReplenishmentPR } from './ProductDetail.jsx';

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
  const { actions } = useApp();
  const raise = useRaiseReplenishmentPR();
  if (REPLENISHMENT.length === 0) return <EmptyState>No replenishment recommendations right now.</EmptyState>;
  return (
    <section className="subpanel">
      {REPLENISHMENT.map(r => {
        const p = findProduct(r.sku);
        const pr = replenishmentPR(r.sku);
        return (
          <div key={r.sku} className="list-row" onClick={() => actions.navigateToProduct(r.sku)}>
            <div><div className="row-title">{p.name}</div><div className="row-sub">Runs out {r.projectedStockout} · order by {r.suggestedDate}</div></div>
            <div className="row-sub hide-mobile">{Number(r.suggestedQty).toLocaleString('en-MY')} {p.unit} · {money(r.suggestedQty * r.estimatedUnitCost)}</div>
            {pr
              ? <span className="status info">{pr.ref} raised</span>
              : <button className="btn sm primary" onClick={e => { e.stopPropagation(); raise(r.sku); }}>Raise budget request</button>}
            <Chevron />
          </div>
        );
      })}
    </section>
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
