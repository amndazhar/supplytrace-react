/* Shared metric helpers, ported 1:1 from the prototype's Overview section. */
import {
  POS, SHIPMENTS, EXCEPTIONS, PRODUCTS, BUDGETS, SUPPLIERS,
  pipelineOverview, poTotals, productAvailable, productOnHand, productQuarantined,
  findException, findGRN, findDO,
} from '@shared/data.js';

export function statusToneClass(tone) { return tone === 'good' ? 'good' : tone === 'bad' ? 'bad' : 'warn'; }
export function doVerifyStatusTone(s) { return s === 'matched' ? 'good' : s === 'conflict' ? 'bad' : s === 'flagged' ? 'bad' : 'warn'; }

export function parseAppDate(str) {
  if (!str) return null;
  const d = new Date(str);
  return isNaN(d.getTime()) ? null : d;
}
export function daysBetween(a, b) { return Math.round((b - a) / 86400000); }

export function openPOs() { return POS.filter(p => !['Closed', 'Cancelled', 'Rejected'].includes(p.status)); }
export function openPOValue() { return pipelineOverview().totalPOValue; }
export function overdueShipments() { return SHIPMENTS.filter(s => s.status === 'Delayed'); }
export function openDiscrepancies() {
  const open = EXCEPTIONS.filter(e => e.status !== 'Resolved');
  const bySeverity = {};
  open.forEach(e => { bySeverity[e.severity] = (bySeverity[e.severity] || 0) + 1; });
  return { open, bySeverity };
}
export function stockAtRisk() {
  // Inactive (discontinued) products aren't reordered — Settings › Product catalogue.
  return PRODUCTS.filter(p => p.status !== 'Inactive' && productAvailable(p) <= p.reorderPoint).map(p => {
    const available = productAvailable(p);
    const cover = p.avgDailyDemand > 0 ? available / p.avgDailyDemand : null;
    return { product: p, available, cover };
  });
}
export function budgetUtilization() {
  const depts = Object.keys(BUDGETS).map(dept => {
    const b = BUDGETS[dept];
    const used = b.committed + b.actualSpend;
    return { dept, allocated: b.allocated, committed: b.committed, actualSpend: b.actualSpend, used, pct: b.allocated > 0 ? (used / b.allocated * 100) : null };
  });
  const totalAllocated = depts.reduce((s, d) => s + d.allocated, 0);
  const totalUsed = depts.reduce((s, d) => s + d.used, 0);
  return { depts, totalAllocated, totalUsed, totalPct: totalAllocated > 0 ? (totalUsed / totalAllocated * 100) : null };
}
export function poValueByDate() {
  const groups = {};
  openPOs().forEach(po => { const key = po.orderDate || 'Unknown date'; groups[key] = (groups[key] || 0) + poTotals(po).grand; });
  const entries = Object.keys(groups).map(date => ({ date, value: groups[date], sortKey: parseAppDate(date) }));
  entries.sort((a, b) => (a.sortKey && b.sortKey) ? a.sortKey - b.sortKey : 0);
  return entries;
}
export function inventoryHealthBuckets() {
  let healthy = 0, belowReorder = 0, outOfStock = 0, quarantined = 0;
  PRODUCTS.forEach(p => {
    const onHand = productOnHand(p);
    if (onHand === 0) outOfStock++;
    else if (productAvailable(p) <= p.reorderPoint) belowReorder++;
    else healthy++;
    if (productQuarantined(p) > 0) quarantined++;
  });
  return { healthy, belowReorder, outOfStock, quarantined, total: PRODUCTS.length };
}
export function supplierSnapshot() {
  return SUPPLIERS.map(s => ({ supplier: s, metrics: s.metrics })).sort((a, b) => {
    if (!a.metrics && !b.metrics) return 0;
    if (!a.metrics) return 1;
    if (!b.metrics) return -1;
    return b.metrics.onTime - a.metrics.onTime;
  });
}
export function attentionWhyNext(type) {
  const map = {
    'Exception': { why: 'Receiving or payment may be blocked until this is resolved.', next: 'Open the exception' },
    'DO Verification': { why: 'Receiving cannot proceed until this delivery order is matched to the PO.', next: 'Verify line mapping' },
    'GRN Exception': { why: 'These items are excluded from usable stock until resolved.', next: 'Review the GRN' },
    'Replenishment': { why: 'Stock may run out before the next delivery arrives.', next: 'Review the recommendation' },
  };
  return map[type] || { why: '', next: 'Open record' };
}
export function attentionAge(it) {
  const ref = it.href.includes('sku=') ? it.href.split('sku=')[1] : it.href.split('ref=')[1];
  let d = null;
  if (it.type === 'Exception') { const e = findException(ref); d = e && parseAppDate(e.openedAt); }
  else if (it.type === 'GRN Exception') { const g = findGRN(ref); d = g && parseAppDate(g.date); }
  else if (it.type === 'DO Verification') { const dd = findDO(ref); d = dd && dd.activity && dd.activity.length ? parseAppDate(dd.activity[0].t) : null; }
  return d ? daysBetween(d, new Date()) : null;
}

export function newPRRef() { return 'PR-2026-' + Math.floor(10000 + Math.random() * 89999); }
