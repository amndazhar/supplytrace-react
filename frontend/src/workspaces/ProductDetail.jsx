import { POS, PRS, findProduct, findReplenishment, findSupplier, money, productAvailable, productOnHand, productQuarantined } from '@shared/data.js';
import { useApp } from '../state/AppState.jsx';
import { useAuth } from '../state/AuthState.jsx';
import { DetailHead } from '../components/ui.jsx';
import { Card, KeyRows } from '../components/DetailKit.jsx';
import { newPRRef } from '../lib/metrics.js';

/* Product / replenishment detail — answers, in order:
   1. Do I need to reorder, how urgently, and how much?  (recommendation)
   2. Why?                                               (stock level gauge + the reorder-point maths)
   3. From whom, at what price?                          (supplier & last order)
   4. Where is it and what has moved?                    (locations, movements, issues) */

const n = v => Number(v).toLocaleString('en-MY', { maximumFractionDigits: 1 });

// A budget request already raised from this recommendation (so we don't offer to raise a second one).
export function replenishmentPR(sku) {
  const p = findProduct(sku);
  return PRS.find(pr => pr.fromReplenishment === sku && pr.status !== 'Rejected')
    || PRS.find(pr => pr.status === 'Pending Approval' && pr.items.some(it => it.desc === p.name));
}

/** Raises a budget request from a replenishment recommendation, as the signed-in user. */
export function useRaiseReplenishmentPR() {
  const { nav, actions } = useApp();
  const { user } = useAuth();
  return (sku) => {
    const p = findProduct(sku);
    const r = findReplenishment(sku);
    const supplier = p.mappings[0]?.supplier || null;
    const ref = newPRRef();
    PRS.push({
      ref, requester: user?.name || 'Unknown', dept: user?.dept || 'Warehouse Ops', fromReplenishment: sku,
      justification: r ? `Replenishment: ${r.explanation}` : `Replenishment for ${p.name}.`,
      requiredBy: r ? r.suggestedDate : 'TBD', supplier,
      items: [{ desc: p.name, qty: r ? r.suggestedQty : 1, unit: p.unit, unitCost: r ? r.estimatedUnitCost : 0 }],
      status: 'Pending Approval', submittedAt: 'Just now',
      approvals: [], attachments: [],
      activity: [{ t: 'Just now', e: `${ref} raised from the replenishment recommendation by ${user?.name || 'Unknown'}` }, { t: 'Just now', e: 'Submitted for approval' }],
    });
    actions.showToast(`${ref} raised and sent for approval`);
    if (nav.workspace === 'inventory') actions.rerender();
  };
}

function lastOrder(p) {
  const hits = POS.filter(po => po.items.some(it => it.desc === p.name));
  const po = hits[hits.length - 1];
  return po ? { po, item: po.items.find(it => it.desc === p.name) } : null;
}

/** Horizontal stock gauge: available stock against safety stock and the reorder point. */
function StockGauge({ p, available }) {
  const max = Math.max(p.reorderPoint * 1.6, productOnHand(p) * 1.15, 1);
  const pct = v => `${Math.max(0, Math.min(100, (v / max) * 100))}%`;
  const tone = available <= p.safetyStock ? 'bad' : available <= p.reorderPoint ? 'warn' : 'good';
  return (
    <div className="pd-gauge" role="img" aria-label={`Available ${n(available)} ${p.unit}; reorder point ${n(p.reorderPoint)}; safety stock ${n(p.safetyStock)}`}>
      <div className="pd-gauge-track">
        <span className={`pd-fill ${tone}`} style={{ width: pct(available) }} />
        <span className="pd-mark" style={{ left: pct(p.reorderPoint) }}><i>Reorder at {n(p.reorderPoint)}</i></span>
        <span className="pd-mark safety" style={{ left: pct(p.safetyStock) }}><i>Safety {n(p.safetyStock)}</i></span>
      </div>
    </div>
  );
}

function Recommendation({ p, rep, available, existingPR, onRaise }) {
  const { actions } = useApp();
  const daysCover = p.avgDailyDemand > 0 ? available / p.avgDailyDemand : null;
  const late = daysCover != null && daysCover < p.leadTimeDays;
  const cost = rep.suggestedQty * rep.estimatedUnitCost;
  return (
    <section className={`pd-rec ${late ? 'bad' : 'warn'}`}>
      <div className="pd-rec-main">
        <small>Replenishment recommended</small>
        <h2>Reorder {n(rep.suggestedQty)} {p.unit} by {rep.suggestedDate}</h2>
        <p>
          Runs out <b>{rep.projectedStockout}</b>
          {daysCover != null && <> · {n(daysCover)} days of stock left, new stock takes {p.leadTimeDays} days</>}
          {late && <b className="pd-late"> — order now to limit the gap</b>}
        </p>
      </div>
      <dl className="pd-rec-facts">
        <div><dt>Estimated cost</dt><dd>{money(cost)}</dd></div>
        <div><dt>Unit cost</dt><dd>{money(rep.estimatedUnitCost)} / {p.unit}</dd></div>
        <div><dt>Confidence</dt><dd>{rep.confidence.split(' — ')[0]}</dd></div>
      </dl>
      <div className="pd-rec-action">
        {existingPR
          ? <button className="btn" onClick={() => actions.navigateToPR(existingPR.ref)}>{existingPR.ref} · {existingPR.status} ›</button>
          : <button className="btn primary" onClick={() => onRaise(p.sku)}>Raise budget request</button>}
        <small>{existingPR ? 'Budget request already raised' : 'Goes to a Manager / Supervisor for approval'}</small>
      </div>
    </section>
  );
}

export default function ProductDetail({ p }) {
  const { actions } = useApp();
  const raise = useRaiseReplenishmentPR();
  const rep = findReplenishment(p.sku);
  const onHand = productOnHand(p), available = productAvailable(p), quarantined = productQuarantined(p);
  const status = available <= p.safetyStock ? ['bad', 'Below safety stock'] : available <= p.reorderPoint ? ['warn', 'Below reorder point'] : ['good', 'Healthy'];
  const existingPR = rep ? replenishmentPR(p.sku) : null;
  const last = lastOrder(p);
  const mapping = p.mappings[0];
  const supplier = mapping ? findSupplier(mapping.supplier) : null;
  const daysCover = p.avgDailyDemand > 0 ? available / p.avgDailyDemand : null;

  return (
    <div className="prd">
      <DetailHead backLabel="Back" eyebrow={`Product · ${p.category}`} title={p.name} sub={`${p.sku} · barcode ${p.barcode}`}>
        <div className="prd-head-actions"><span className={`status prd-status ${status[0]}`}>{status[1]}</span></div>
      </DetailHead>

      {rep && <Recommendation p={p} rep={rep} available={available} existingPR={existingPR} onRaise={raise} />}
      {!rep && available <= p.reorderPoint && (
        <section className={`pd-rec ${p.inbound > 0 ? 'info' : 'warn'}`}>
          <div className="pd-rec-main">
            <small>{p.inbound > 0 ? 'Reorder already on the way' : 'Below reorder point'}</small>
            <h2>{p.inbound > 0 ? `${n(p.inbound)} ${p.unit} inbound` : 'No recommendation yet'}</h2>
            <p>{p.inbound > 0
              ? <>Inbound stock brings available to <b>{n(available + p.inbound)} {p.unit}</b>{available + p.inbound > p.reorderPoint ? ', above the reorder point — no new order needed.' : ', still below the reorder point — consider ordering more.'}</>
              : 'Available stock is at or below the reorder point. A recommendation will appear once demand is reviewed.'}</p>
          </div>
          {last && p.inbound > 0 && <div className="pd-rec-action"><button className="btn" onClick={() => actions.navigateToPO(last.po.ref)}>{last.po.ref} ›</button><small>Purchase order</small></div>}
        </section>
      )}

      <div className="prd-grid">
        <Card title="Stock level" aside={daysCover != null ? `${n(daysCover)} days of cover` : null}>
          <StockGauge p={p} available={available} />
          <div className="pd-stock">
            <div><b>{n(onHand)}</b><small>On hand</small></div>
            <div className="minus"><b>{n(p.reserved)}</b><small>Reserved</small></div>
            <div className="eq"><b>{n(available)}</b><small>Available</small></div>
            {p.inbound > 0 && <div className="plus"><b>{n(p.inbound)}</b><small>Inbound</small></div>}
            {quarantined > 0 && <div className="aside"><b>{n(quarantined)}</b><small>Quarantined</small></div>}
          </div>
          <p className="prd-foot">All quantities in {p.unit}.</p>
        </Card>

        <Card title="Why this reorder point">
          <div className="pd-formula">
            <span><b>{n(p.avgDailyDemand)}</b><small>{p.unit} used / day</small></span>
            <i>×</i>
            <span><b>{p.leadTimeDays}</b><small>days to deliver</small></span>
            <i>+</i>
            <span><b>{n(p.safetyStock)}</b><small>safety buffer</small></span>
            <i>=</i>
            <span className="res"><b>{n(p.reorderPoint)}</b><small>reorder at</small></span>
          </div>
          <p className="prd-foot">{rep ? `Demand from ${rep.demandWindow.toLowerCase()}. ` : ''}Reorder when available stock falls to this level, so new stock lands before the safety stock is used.</p>
        </Card>

        <Card title="Supplier" aside={supplier && <button className="link-btn" onClick={() => actions.navigateToSupplierPO(supplier.name)}>All orders ›</button>}>
          {!mapping
            ? <p className="prd-empty">No supplier mapped to this product yet.</p>
            : <KeyRows rows={[
                ['Supplier', mapping.supplier],
                ['Supplier SKU', mapping.supplierSku],
                supplier?.metrics && ['On-time rate', `${supplier.metrics.onTime}%`],
                last && ['Last ordered', <span>{n(last.item.qty)} {last.item.unit} at {money(last.item.unitCost)} on <button className="link-btn" onClick={() => actions.navigateToPO(last.po.ref)}>{last.po.ref}</button></span>],
              ]} />}
        </Card>

        <Card title="Where it is" aside={`${p.locations.length} location${p.locations.length === 1 ? '' : 's'}`}>
          {p.locations.length === 0
            ? <p className="prd-empty">No warehouse location assigned yet.</p>
            : <ul className="grn-list">
                {p.locations.map((l, i) => (
                  <li key={i} className="grn-move">
                    <span><b>{l.loc}</b><small>{l.quarantined ? 'Quarantined — not available' : l.assigned ? 'Assigned to a station' : 'Available to pick'}</small></span>
                    <span className={`grn-bin${l.quarantined ? ' held' : ''}`}>{n(l.qty)} {p.unit}</span>
                  </li>
                ))}
              </ul>}
        </Card>

        <Card title="Stock movements" aside={`${p.movements.length}`}>
          {p.movements.length === 0
            ? <p className="prd-empty">No movements recorded.</p>
            : <ul className="grn-list">
                {p.movements.slice().reverse().map((m, i) => (
                  <li key={i} className="grn-move">
                    <span>
                      <b><span className={`pd-mv ${m.type === 'Issue' ? 'out' : m.type === 'Quarantine' ? 'held' : 'in'}`}>{m.type === 'Issue' ? '−' : '+'}{n(m.qty)}</span> {m.type}</b>
                      <small>{m.from} → {m.to} · {m.time}</small>
                    </span>
                    <span className="pd-mv-ref">{m.ref}</span>
                  </li>
                ))}
              </ul>}
        </Card>

        <Card title="Issued to" aside={`${p.issues.length}`}>
          {p.issues.length === 0
            ? <p className="prd-empty">Not issued to anyone yet.</p>
            : <ul className="grn-list">
                {p.issues.map(i => (
                  <li key={i.ref} className="grn-move">
                    <span><b>{i.recipient}</b><small>{i.ref} · {i.date}{i.purpose ? ` · ${i.purpose}` : ''}</small></span>
                    <span className="pd-issue">{n(i.qty)} {i.unit}<span className={`status ${/awaiting|non-functional/i.test(i.status) ? 'warn' : 'good'}`}>{i.status}</span></span>
                  </li>
                ))}
              </ul>}
        </Card>
      </div>
    </div>
  );
}
