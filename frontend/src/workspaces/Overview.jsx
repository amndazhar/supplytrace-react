import { PRODUCTS, money, pipelineOverview, poTotals, receivingQueue } from '@shared/data.js';
import { useApp } from '../state/AppState.jsx';
import { Chevron, EmptyState, Metric, PageHead, RankBar } from '../components/ui.jsx';
import {
  attentionAge, attentionWhyNext, budgetUtilization, inventoryHealthBuckets, openDiscrepancies,
  openPOs, openPOValue, overdueShipments, poValueByDate, stockAtRisk, supplierSnapshot,
} from '../lib/metrics.js';

function PipelineProgressStrip() {
  const { actions } = useApp();
  const stages = pipelineOverview().stages;
  return (
    <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2 }}>
      {stages.map(s => (
        <div key={s.key} onClick={() => actions.navigateToPipelineStage(s.key)} title={s.label}
          style={{ cursor: 'pointer', flex: 1, minWidth: 104, border: '1px solid var(--line)', borderRadius: 10, padding: '10px 12px', background: '#fff' }}>
          <div style={{ fontSize: 9, textTransform: 'uppercase', letterSpacing: '.06em', color: '#888', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.label}</div>
          <div style={{ fontSize: 18, fontWeight: 750, marginTop: 4, color: s.tone === 'bad' ? 'var(--red)' : s.tone === 'warn' ? 'var(--amber)' : 'var(--ink)' }}>{s.count}</div>
        </div>
      ))}
    </div>
  );
}

function PoValueTrend() {
  const entries = poValueByDate();
  if (entries.length === 0) return <EmptyState>No open purchase orders to chart yet.</EmptyState>;
  const max = Math.max(...entries.map(e => e.value), 1);
  const bySupplier = {};
  openPOs().forEach(po => { bySupplier[po.supplier] = (bySupplier[po.supplier] || 0) + poTotals(po).grand; });
  const supplierNames = Object.keys(bySupplier).sort((a, b) => bySupplier[b] - bySupplier[a]);
  const supplierMax = Math.max(...supplierNames.map(n => bySupplier[n]), 1);
  return (
    <>
      <p style={{ fontSize: 10, color: '#888', margin: '0 0 10px' }}>Open orders by order date · {entries[0].date} – {entries[entries.length - 1].date} (the full date range currently on file — not a monthly trend)</p>
      {entries.map(e => <RankBar key={e.date} label={e.date} value={e.value} max={max} money />)}
      <div style={{ fontSize: 10, fontWeight: 750, color: '#666', textTransform: 'uppercase', letterSpacing: '.05em', margin: '16px 0 8px' }}>By supplier</div>
      {supplierNames.map(n => <RankBar key={n} label={n} value={bySupplier[n]} max={supplierMax} color="#9199a1" money />)}
    </>
  );
}

function AttentionQueue() {
  const { actions } = useApp();
  const items = pipelineOverview().attention;
  if (items.length === 0) return <EmptyState>Nothing needs attention right now.</EmptyState>;
  const toneRank = { bad: 0, warn: 1, info: 2, neutral: 3, good: 4 };
  const withMeta = items.map(it => Object.assign({}, it, { age: attentionAge(it) }, attentionWhyNext(it.type)));
  withMeta.sort((a, b) => (toneRank[a.tone] ?? 3) - (toneRank[b.tone] ?? 3) || (b.age || 0) - (a.age || 0));
  return withMeta.slice(0, 8).map((it, i) => (
    <div key={i} className="issue" onClick={() => actions.openAttentionItem(it)}>
      <div className="issue-icon">!</div>
      <div style={{ flex: 1 }}>
        <b>{it.label}</b>
        <p>{it.sub || ''}{it.why ? ' — ' + it.why : ''}</p>
        <p style={{ color: '#aaa', fontSize: 9, marginTop: 2 }}>{it.next}{it.age != null ? ' · ' + it.age + ' day' + (it.age === 1 ? '' : 's') + ' open' : ''}</p>
      </div>
    </div>
  ));
}

function InventoryHealth() {
  const { actions } = useApp();
  const b = inventoryHealthBuckets();
  const risk = stockAtRisk().sort((a, c) => (a.cover ?? Infinity) - (c.cover ?? Infinity)).slice(0, 5);
  return (
    <>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
        <span className="status good">Healthy {b.healthy}</span>
        <span className="status warn">Below reorder {b.belowReorder}</span>
        <span className="status bad">Out of stock {b.outOfStock}</span>
        <span className="status bad">Quarantined {b.quarantined}</span>
      </div>
      {risk.length === 0
        ? <EmptyState>No products are currently at or below their reorder point.</EmptyState>
        : risk.map(r => (
          <div key={r.product.sku} className="list-row" style={{ gridTemplateColumns: '1fr 90px 90px 22px' }} onClick={() => actions.navigateToProduct(r.product.sku)}>
            <div><div className="row-title">{r.product.name}</div><div className="row-sub">{r.product.locations[0] ? r.product.locations[0].loc : 'No location on file'}</div></div>
            <div className="row-sub" style={{ textAlign: 'right' }}>{r.available} {r.product.unit}</div>
            <div className="row-sub" style={{ textAlign: 'right' }}>{r.cover != null ? r.cover.toFixed(1) + 'd cover' : 'cover n/a'}</div>
            <Chevron />
          </div>
        ))}
    </>
  );
}

function SupplierSnapshotList() {
  const { actions } = useApp();
  return supplierSnapshot().map(({ supplier, metrics }) => metrics ? (
    <div key={supplier.name} className="list-row" style={{ gridTemplateColumns: '1fr 70px 70px 22px' }} onClick={() => actions.navigateToSupplierPO(supplier.name)}>
      <div><div className="row-title">{supplier.name}</div><div className="row-sub">{supplier.code}</div></div>
      <div className="row-sub" style={{ textAlign: 'right' }}>{metrics.onTime}% on-time</div>
      <div className="row-sub" style={{ textAlign: 'right' }}>{metrics.disputes} dispute{metrics.disputes === 1 ? '' : 's'}</div>
      <Chevron />
    </div>
  ) : (
    <div key={supplier.name} className="list-row" style={{ gridTemplateColumns: '1fr 22px' }} onClick={() => actions.navigateToSupplierPO(supplier.name)}>
      <div><div className="row-title">{supplier.name}</div><div className="row-sub">Performance data not yet available</div></div>
      <Chevron />
    </div>
  ));
}

export default function Overview() {
  const { actions } = useApp();
  const disc = openDiscrepancies();
  const sevBreakdown = Object.keys(disc.bySeverity).map(k => `${disc.bySeverity[k]} ${k.toLowerCase()}`).join(', ');
  const risk = stockAtRisk();
  const budget = budgetUtilization();
  return (
    <>
      <PageHead eyebrow="Supply chain control centre" title="Operations overview" sub="What needs attention across procurement, delivery, receiving and inventory — and why it matters." />
      <section className="metrics" style={{ gridTemplateColumns: 'repeat(6,1fr)' }}>
        <Metric onClick={() => actions.showWorkspace('po')} label="Open PO value" value={money(openPOValue())} valueStyle={{ fontSize: 19 }} note="Committed, not yet closed/cancelled" />
        <Metric onClick={() => actions.showWorkspace('receiving')} label="Awaiting delivery / receiving" value={receivingQueue().length} note="Not yet fully received" />
        <Metric onClick={() => actions.showWorkspace('shipments')} label="Overdue shipments" value={overdueShipments().length} valueClass="orange" note="Past expected arrival" />
        <Metric onClick={actions.goToExceptions} label="Open discrepancies" value={disc.open.length} valueClass="orange" note={sevBreakdown || 'No open discrepancies'} />
        <Metric onClick={() => actions.showWorkspace('inventory')} label="Stock at risk" value={risk.length} note="At or below reorder point" />
        <Metric onClick={actions.goToBudgets} label="Budget utilization" value={budget.totalPct != null ? budget.totalPct.toFixed(0) + '%' : '—'} valueStyle={{ fontSize: 19 }} note="Committed + actual ÷ allocated" />
      </section>
      <section className="pipeline-card" style={{ marginBottom: 18 }}>
        <div className="panel-head"><div><div className="panel-title">Procurement progress</div><div className="panel-sub">Where every request and order currently sits · click a stage to inspect it</div></div></div>
        <div style={{ padding: '16px 20px' }}><PipelineProgressStrip /></div>
      </section>
      <div className="lower-grid">
        <section className="pipeline-card">
          <div className="panel-head"><div><div className="panel-title">Committed PO value</div><div className="panel-sub">Open purchase orders, by order date and by supplier</div></div></div>
          <div style={{ padding: '16px 20px' }}><PoValueTrend /></div>
        </section>
        <section className="subpanel">
          <div className="subpanel-head"><b>Attention &amp; risk queue</b><span>{pipelineOverview().attention.length} open</span></div>
          <div className="attention"><AttentionQueue /></div>
        </section>
      </div>
      <div className="lower-grid" style={{ marginTop: 15 }}>
        <section className="subpanel">
          <div className="subpanel-head"><b>Inventory health</b><span>{PRODUCTS.length} products tracked</span></div>
          <div style={{ padding: '14px 16px 0' }}><InventoryHealth /></div>
        </section>
        <section className="subpanel">
          <div className="subpanel-head"><b>Supplier snapshot</b><span><a style={{ color: 'var(--orange)', textDecoration: 'none', cursor: 'pointer' }} onClick={() => actions.showWorkspace('performance')}>Full comparison →</a></span></div>
          <SupplierSnapshotList />
        </section>
      </div>
    </>
  );
}
