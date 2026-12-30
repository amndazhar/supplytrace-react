import { CONFIG } from '@shared/settings.js';
/* Warehouse model derived from real product locations — ported from the prototype. */
import { PRODUCTS } from '@shared/data.js';

export const WH_BINS = {};
/** Rebuild the bin contents from product locations (call after a putaway changes them). */
export function rebuildBins() {
  Object.keys(WH_BINS).forEach(k => delete WH_BINS[k]);
  PRODUCTS.forEach(p => {
    p.locations.forEach(l => {
      if (!l.loc.startsWith('WH1-')) return;
      if (!WH_BINS[l.loc]) WH_BINS[l.loc] = { loc: l.loc, items: [] };
      WH_BINS[l.loc].items.push({ sku: p.sku, name: p.name, qty: l.qty, unit: p.unit, quarantined: !!l.quarantined });
    });
  });
}
rebuildBins();
// Bin capacities and the 'nearly full' threshold come from Settings › Warehouse setup.
export const binCapacity = loc => CONFIG.warehouse.capacity[loc] || 500;
export const WH_ZONES = [
  { id: 'A', bins: ['WH1-A-03'] }, { id: 'B', bins: ['WH1-B-02'] }, { id: 'C', bins: ['WH1-C-01'] },
  { id: 'D', bins: ['WH1-D-04'] }, { id: 'E', bins: ['WH1-E-01'] }, { id: 'QUAR', bins: ['WH1-QUAR-01'] },
];
export const WH_ZONE_LABELS = { A: 'Storage A', B: 'Storage B', C: 'Storage C', D: 'Storage D', E: 'Storage E', QUAR: 'Quarantine' };
export const WH_TONE_HEX = { good: '#27866b', warn: '#a75a12', bad: '#c34b3f' };

export function whBinStats(bin) {
  const capacity = binCapacity(bin.loc);
  const used = bin.items.reduce((s, it) => s + it.qty, 0);
  const pct = Math.min(100, (used / capacity) * 100);
  const quarantine = bin.items.some(it => it.quarantined);
  return { capacity, used, pct, quarantine, tone: quarantine ? 'bad' : pct > CONFIG.warehouse.warnPct ? 'warn' : 'good' };
}
export function whZoneBin(zoneId) {
  const zone = WH_ZONES.find(z => z.id === zoneId);
  const loc = zone ? zone.bins[0] : null;
  return loc ? (WH_BINS[loc] || { loc, items: [] }) : { loc: null, items: [] };
}
export function whOverallStats() {
  let totalUsed = 0, totalCap = 0, totalItems = 0;
  WH_ZONES.forEach(z => { const bin = whZoneBin(z.id); const st = whBinStats(bin); totalUsed += st.used; totalCap += st.capacity; totalItems += bin.items.length; });
  return { totalUsed, totalCap, totalItems, pct: totalCap > 0 ? (totalUsed / totalCap * 100) : 0 };
}
