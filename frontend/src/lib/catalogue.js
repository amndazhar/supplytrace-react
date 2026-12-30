/* Product master data quality — the gaps an Administrator can fix in the catalogue.
   Everything is derived from real records: delivery-order lines and GRN lines that couldn't be tied to a product. */
import { DELIVERY_ORDERS, GRNS, PRODUCTS } from '@shared/data.js';

/** {
 *   uncatalogued: items received or shipped that have no catalogue entry, one per item name
 *   unmapped:     supplier SKUs on a delivery order that aren't linked to any catalogue product
 *   incomplete:   catalogue products missing replenishment settings or a supplier mapping
 * } */
export function catalogueGaps() {
  const uncat = new Map();
  const seen = (name, supplier, ref, l = {}) => {
    const k = name.toLowerCase();
    if (!uncat.has(k)) uncat.set(k, { name, supplier, supplierSku: l.supplierSku || null, unit: l.uom || '', refs: [], seen: [] });
    const g = uncat.get(k);
    if (!g.supplierSku && l.supplierSku) g.supplierSku = l.supplierSku;
    if (!g.refs.includes(ref)) { g.refs.push(ref); g.seen.push({ ref, qty: l.doQty, unit: l.uom || g.unit }); }
  };
  const unmapped = [];
  // Once fixed in Settings (product added, supplier SKU mapped) a gap no longer shows.
  const inCatalogue = name => PRODUCTS.some(p => p.name.toLowerCase() === name.toLowerCase());
  const mapped = (supplier, sku) => PRODUCTS.some(p => (p.mappings || []).some(m => m.supplier === supplier && m.supplierSku === sku));
  DELIVERY_ORDERS.forEach(d => d.lines.forEach(l => {
    if (/not catalogued/i.test(l.match || '')) { if (!inCatalogue(l.desc)) seen(l.desc, d.supplier, d.ref, l); }
    else if (l.status === 'ambiguous' && !l.decided && !mapped(d.supplier, l.supplierSku)) {
      const u = unmapped.find(x => x.supplier === d.supplier && x.supplierSku === l.supplierSku);
      if (u) u.seen.push({ ref: d.ref, qty: l.doQty, unit: l.uom }); else unmapped.push({ supplierSku: l.supplierSku, desc: l.desc, supplier: d.supplier, ref: d.ref, unit: l.uom, seen: [{ ref: d.ref, qty: l.doQty, unit: l.uom }] });
    }
  }));
  GRNS.forEach(g => g.lines.forEach(l => { if (!l.sku && !inCatalogue(l.name)) seen(l.name, g.supplier, g.ref, { doQty: l.accepted, uom: l.unit }); }));

  const incomplete = PRODUCTS.map(p => {
    const missing = [
      p.reorderPoint == null && 'reorder point',
      p.safetyStock == null && 'safety stock',
      p.leadTimeDays == null && 'lead time',
      !(p.mappings || []).length && 'supplier mapping',
      !p.barcode && 'barcode',
    ].filter(Boolean);
    return missing.length ? { product: p, missing } : null;
  }).filter(Boolean);

  const list = [...uncat.values()];
  return { uncatalogued: list, unmapped, incomplete, total: list.length + unmapped.length + incomplete.length };
}
