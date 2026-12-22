/* Maps SupplyTrace records onto the 3D warehouse journey's six stations:
     0 Receiving → 1 Storage → 2 Inspection & quarantine → 3 Reconciliation → 4 Issue picking → 5 Dispatch
   Every stage comes from real linked records (DO, GRN, putaway movements, exceptions,
   reconciliation runs, stock issues) — nothing is invented. */
import {
  DELIVERY_ORDERS, EXCEPTIONS, GRNS, POS, PRODUCTS, RECONCILIATION_RUNS, SHIPMENTS,
  findDO, findGRN, findRunByPO, findShipment, money, poTotals, productQuarantined, receivingQueue, putawayQueue,
} from '@shared/data.js';
import { whOverallStats } from './warehouse.js';

export const STAGE_COUNT = 6;

const isAwaiting = (issue) => /awaiting/i.test(issue.status);
const relatedTo = (product, poRef) => (product.relatedPOs || []).some(r => (typeof r === 'string' ? r : r && r.ref) === poRef);

export function orderJourney(po) {
  const linked = po.linked || {};
  const shp = linked.shipment ? findShipment(linked.shipment) : null;
  const d = linked.do ? findDO(linked.do) : null;
  const g = linked.grn ? findGRN(linked.grn) : null;
  const run = findRunByPO(po.ref);
  const exceptions = EXCEPTIONS.filter(e => e.po === po.ref);
  const openExceptions = exceptions.filter(e => e.status !== 'Resolved');
  const issues = PRODUCTS.filter(p => relatedTo(p, po.ref)).flatMap(p => p.issues.map(i => ({ ...i, product: p.name, sku: p.sku })));
  const putaways = g ? g.movements.filter(m => m.type === 'Putaway') : [];
  const base = {
    po, ref: po.ref, supplier: po.supplier, value: money(poTotals(po).grand),
    shipment: shp, deliveryOrder: d, grn: g, run, exceptions, openExceptions, issues,
    bins: [...new Set(putaways.map(m => m.to))],
  };

  if (!g) {
    if (d && d.verification === 'Verified') {
      return { ...base, inWarehouse: true, stage: 0, status: 'Arrived — awaiting a receiving session', next: 'Receive the delivery and post the GRN' };
    }
    const reason = !shp ? 'Not dispatched yet' : !d ? `Shipment ${shp.status.toLowerCase()}` : `Delivery order ${d.verification.toLowerCase()}`;
    return { ...base, inWarehouse: false, stage: -1, status: reason, next: '' };
  }

  if (openExceptions.length > 0 || g.totals.unresolved > 0) {
    const n = Math.max(openExceptions.length, g.totals.unresolved);
    return { ...base, inWarehouse: true, stage: 2, status: `${n} item${n === 1 ? '' : 's'} held for exception review`, next: 'Resolve the open exception' + (openExceptions.length === 1 ? '' : 's') };
  }
  if (run && run.status !== 'Clear' && run.status !== 'Awaiting Delivery') {
    return { ...base, inWarehouse: true, stage: 3, status: `Reconciliation: ${run.status}`, next: 'Resolve reconciliation discrepancies' };
  }
  const issued = issues.filter(i => !isAwaiting(i));
  const awaiting = issues.filter(isAwaiting);
  if (issued.length > 0) {
    return { ...base, inWarehouse: true, stage: 5, status: `Issued to ${issued[0].recipient}`, next: 'Complete' };
  }
  if (awaiting.length > 0) {
    return { ...base, inWarehouse: true, stage: 4, status: `Picked for ${awaiting[0].recipient}`, next: 'Recipient acknowledgement' };
  }
  if (run && run.status === 'Clear') {
    return { ...base, inWarehouse: true, stage: 3, status: putaways.length ? 'Reconciled — stock available in storage' : 'Reconciled — not yet put away to a catalogued bin', next: 'Awaiting a stock issue' };
  }
  if (putaways.length > 0) {
    return { ...base, inWarehouse: true, stage: 1, status: `Put away to ${base.bins.join(', ')}`, next: 'Reconcile the PO, delivery order and GRN' };
  }
  return { ...base, inWarehouse: true, stage: 0, status: `${g.ref} posted`, next: 'Put away to a warehouse bin' };
}

export function allOrderJourneys() {
  return POS.map(orderJourney);
}

/* Zone card content for each station, from live SupplyTrace figures. */
export function zoneInsightsFromData() {
  const openEx = EXCEPTIONS.filter(e => e.status !== 'Resolved');
  const issues = PRODUCTS.flatMap(p => p.issues);
  const quarantined = PRODUCTS.reduce((s, p) => s + productQuarantined(p), 0);
  const ov = whOverallStats();
  return {
    receiving: {
      headline: 'Deliveries checked against the PO',
      detail: 'Each delivery order is matched to its purchase order before a goods received note is posted.',
      metrics: [
        { label: 'GRNs posted', value: String(GRNS.length) },
        { label: 'Receiving queue', value: String(receivingQueue().length) },
        { label: 'DOs to verify', value: String(DELIVERY_ORDERS.filter(d => d.verification !== 'Verified').length) },
      ],
    },
    storage: {
      headline: 'Put away to a known bin',
      detail: 'Accepted stock is moved from the receiving dock to its warehouse location.',
      metrics: [
        { label: 'Occupancy', value: `${ov.pct.toFixed(0)}%` },
        { label: 'Item lines', value: String(ov.totalItems) },
        { label: 'Awaiting putaway', value: String(putawayQueue().length) },
      ],
    },
    qc: {
      headline: 'Discrepancies are held, not shelved',
      detail: 'Short, excess, damaged or unknown items are quarantined until the exception is resolved.',
      metrics: [
        { label: 'Open exceptions', value: String(openEx.length) },
        { label: 'Critical', value: String(openEx.filter(e => e.severity === 'Critical').length) },
        { label: 'Units quarantined', value: String(quarantined) },
      ],
    },
    consolidation: {
      headline: 'PO, DO and GRN agree',
      detail: 'Every received line is reconciled against what was ordered and what the supplier said it shipped.',
      metrics: [
        { label: 'Runs', value: String(RECONCILIATION_RUNS.length) },
        { label: 'Clear', value: String(RECONCILIATION_RUNS.filter(r => r.status === 'Clear').length) },
        { label: 'With discrepancies', value: String(RECONCILIATION_RUNS.filter(r => r.status === 'Discrepancies Found').length) },
      ],
    },
    packing: {
      headline: 'Picked for an internal issue',
      detail: 'Stock is picked for a department, project or production line and waits for the recipient to acknowledge it.',
      metrics: [
        { label: 'Awaiting acknowledgement', value: String(issues.filter(isAwaiting).length) },
        { label: 'Issues on file', value: String(issues.length) },
        { label: 'Products', value: String(PRODUCTS.length) },
      ],
    },
    outbound: {
      headline: 'Handed over',
      detail: 'Issued stock leaves the warehouse to its recipient. Outbound dispatch orders are not tracked yet.',
      metrics: [
        { label: 'Issued', value: String(issues.filter(i => !isAwaiting(i)).length) },
        { label: 'Shipments in transit', value: String(SHIPMENTS.filter(s => s.status === 'In Transit').length) },
        { label: 'Dispatch orders', value: 'n/a' },
      ],
    },
  };
}

export function facilityMetrics() {
  const ov = whOverallStats();
  return {
    inTransit: SHIPMENTS.filter(s => s.status === 'In Transit').length,
    expected: SHIPMENTS.filter(s => s.status === 'Expected').length,
    receiving: receivingQueue().length,
    occupancy: ov.pct,
  };
}
