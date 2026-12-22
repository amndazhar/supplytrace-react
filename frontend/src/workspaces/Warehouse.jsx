import { lazy, Suspense } from 'react';
import { findProduct, productAvailable, receivingQueue } from '@shared/data.js';
import { useApp } from '../state/AppState.jsx';
import { Metric, PageHead } from '../components/ui.jsx';
import { WH_ZONES, WH_ZONE_LABELS, whBinStats, whOverallStats, whZoneBin } from '../lib/warehouse.js';
import { allOrderJourneys } from '../lib/orderJourney.js';

// 3D order journey (warehouse-journey-3d, MIT) — loaded only when the 3D view is shown.
const Journey3D = lazy(() => import('../vendor/warehouse-journey-3d/SupplyTraceJourney.tsx'));

const STAGE_NAMES = ['Receiving', 'Storage', 'Inspection', 'Reconciliation', 'Issue picking', 'Dispatch'];
const STAGE_TONE = ['warn', 'good', 'bad', 'warn', 'warn', 'good'];
const TOGGLE_BTN = { fontSize: 12, padding: '8px 14px' };

function ViewToggle({ view, onChange }) {
  return (
    <div className="view-switch" role="group" aria-label="Warehouse view">
      <button style={TOGGLE_BTN} className={view === '3d' ? 'selected' : ''} onClick={() => onChange('3d')} aria-pressed={view === '3d'}>3D view</button>
      <button style={TOGGLE_BTN} className={view === 'table' ? 'selected' : ''} onClick={() => onChange('table')} aria-pressed={view === 'table'}>Table</button>
    </div>
  );
}

function OrdersTable() {
  const { actions } = useApp();
  const orders = allOrderJourneys();
  return (
    <section className="subpanel" style={{ marginBottom: 16 }}>
      <div className="subpanel-head"><b>Orders in the warehouse</b><span>{orders.filter(o => o.inWarehouse).length} of {orders.length} purchase orders</span></div>
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr><th>Purchase order</th><th>Supplier</th><th>Stage</th><th>Status</th><th>GRN</th><th>Bin</th><th>Exceptions</th><th>Next step</th><th /></tr>
          </thead>
          <tbody>
            {orders.map(o => (
              <tr key={o.ref} className="clickable" onClick={() => actions.navigateToPO(o.ref)}>
                <td><b>{o.ref}</b></td>
                <td>{o.supplier}</td>
                <td>{o.inWarehouse ? <span className={`status ${STAGE_TONE[o.stage]}`}>{String(o.stage + 1).padStart(2, '0')} · {STAGE_NAMES[o.stage]}</span> : <span className="status">Not in warehouse</span>}</td>
                <td>{o.status}</td>
                <td>{o.grn ? o.grn.ref : '—'}</td>
                <td>{o.bins.length ? o.bins.join(', ') : '—'}</td>
                <td>{o.openExceptions.length ? `${o.openExceptions.length} open` : o.exceptions.length ? 'Resolved' : '—'}</td>
                <td>{o.next || '—'}</td>
                <td style={{ textAlign: 'right' }}>
                  {o.inWarehouse && <button className="btn sm" onClick={(e) => { e.stopPropagation(); actions.rerender({ whView: '3d', whTrackPO: o.ref }); }}>View in 3D</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function LocationsTable() {
  const { actions } = useApp();
  const rows = WH_ZONES.flatMap(zone => {
    const bin = whZoneBin(zone.id);
    const st = whBinStats(bin);
    const zoneCell = { zone: WH_ZONE_LABELS[zone.id] || zone.id, loc: bin.loc, st };
    if (bin.items.length === 0) return [{ ...zoneCell, item: null }];
    return bin.items.map(item => ({ ...zoneCell, item }));
  });
  return (
    <section className="subpanel">
      <div className="subpanel-head"><b>Storage locations</b><span>{WH_ZONES.length} zones · {rows.filter(r => r.item).length} item lines</span></div>
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr><th>Zone</th><th>Bin</th><th>Product</th><th>SKU</th><th style={{ textAlign: 'right' }}>Qty in bin</th><th style={{ textAlign: 'right' }}>Available (all bins)</th><th style={{ textAlign: 'right' }}>Bin occupancy</th><th>Status</th></tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const p = r.item ? findProduct(r.item.sku) : null;
              const low = p && productAvailable(p) <= p.reorderPoint;
              const tone = r.item ? (r.item.quarantined ? 'bad' : low ? 'warn' : 'good') : r.st.tone;
              const label = r.item ? (r.item.quarantined ? 'Quarantined' : low ? 'Low stock' : 'Healthy') : 'Empty';
              return (
                <tr key={i} className={r.item ? 'clickable' : undefined} onClick={r.item ? () => actions.navigateToProduct(r.item.sku) : undefined}>
                  <td><b>{r.zone}</b></td>
                  <td>{r.loc || '—'}</td>
                  <td>{r.item ? r.item.name : <span style={{ color: '#999' }}>No items stored</span>}</td>
                  <td>{r.item ? r.item.sku : '—'}</td>
                  <td style={{ textAlign: 'right' }}>{r.item ? `${r.item.qty} ${r.item.unit}` : '—'}</td>
                  <td style={{ textAlign: 'right' }}>{p ? `${productAvailable(p)} ${p.unit}` : '—'}</td>
                  <td style={{ textAlign: 'right' }}>{r.st.used} / {r.st.capacity} ({r.st.pct.toFixed(0)}%)</td>
                  <td><span className={`status ${tone}`}>{label}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function Warehouse() {
  const { nav, actions } = useApp();
  const view = nav.whView === 'table' ? 'table' : '3d';
  const ov = whOverallStats();
  const setView = v => actions.rerender({ whView: v });

  return (
    <>
      <PageHead eyebrow="Warehouse" title="Warehouse storage"
        sub={view === '3d' ? 'Follow a purchase order through Warehouse 1 — from the receiving dock to its final issue.' : 'Every order’s warehouse stage and every storage location, without the illustration.'}>
        <div className="head-controls"><ViewToggle view={view} onChange={setView} /></div>
      </PageHead>
      <section className="metrics" style={{ gridTemplateColumns: 'repeat(4,1fr)' }}>
        <Metric label="Storage zones" value={WH_ZONES.length} />
        <Metric label="Overall occupancy" value={`${ov.pct.toFixed(0)}%`} />
        <Metric label="Item lines tracked" value={ov.totalItems} />
        <Metric label="Receiving queue" value={receivingQueue().length} />
      </section>
      {view === '3d' ? (
        <>
          <Suspense fallback={<section className="pipeline-card"><div className="empty-note">Loading 3D warehouse…</div></section>}>
            <Journey3D
              trackedRef={nav.whTrackPO}
              onTrack={ref => actions.update({ whTrackPO: ref })}
              actions={{ openPO: actions.navigateToPO, openGRN: actions.navigateToGRN, openException: actions.navigateToException }}
            />
          </Suspense>
          <div className="footer-note">3D scene adapted from warehouse-journey-3d by HioBuy (MIT License).</div>
        </>
      ) : (
        <>
          <OrdersTable />
          <LocationsTable />
        </>
      )}
    </>
  );
}
