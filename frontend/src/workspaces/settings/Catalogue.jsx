/* Settings › Product catalogue — master data: identity, supplier SKU mappings and replenishment settings.
   Administrators and Procurement edit (ROLES gives Procurement "Manage suppliers and products"). */
import { useRef, useState } from 'react';
import { PRODUCTS, SUPPLIERS, findProduct, nextSku, productAvailable, productOnHand } from '@shared/data.js';
import { useApp } from '../../state/AppState.jsx';
import { useAuth } from '../../state/AuthState.jsx';
import { catalogueGaps } from '../../lib/catalogue.js';
import { addToCatalogue, editProduct, mapSku } from '../../lib/settingsStore.js';
import { ActionDrawer } from '../../components/DetailKit.jsx';
import { DetailBlock, DetailRow, SectionHead, SettingsDetail, historyFor, useCanEdit } from './kit.jsx';

const CATEGORIES = () => [...new Set([...PRODUCTS.map(p => p.category), 'Hardware', 'Lighting', 'Tools'])].sort();
const int = v => (v === '' ? NaN : Number(v));
const n = v => (v == null ? '—' : Number(v).toLocaleString('en-MY'));

function NumField({ label, value, onChange, suffix, hint }) {
  return (
    <div className="field-row"><label>{label} *</label>
      <span className="set-num"><input type="number" min="0" step="1" value={Number.isFinite(value) ? value : ''} onChange={e => onChange(int(e.target.value))} />{suffix && <em>{suffix}</em>}</span>
      {hint && <small className="act-hint">{hint}</small>}
    </div>
  );
}

function ReplenishFields({ f, set, unit }) {
  return (
    <div className="set-grid3">
      <NumField label="Reorder point" value={f.reorderPoint} suffix={unit} onChange={v => set({ reorderPoint: v })} hint="Reorder when available stock reaches this" />
      <NumField label="Safety stock" value={f.safetyStock} suffix={unit} onChange={v => set({ safetyStock: v })} hint="Buffer — at or below the reorder point" />
      <NumField label="Lead time" value={f.leadTimeDays} suffix="days" onChange={v => set({ leadTimeDays: v })} hint="Order to delivery" />
    </div>
  );
}

function EditProduct({ sku }) {
  const { actions } = useApp();
  const { user } = useAuth();
  const p = findProduct(sku);
  const ref = useRef({ reorderPoint: p.reorderPoint, safetyStock: p.safetyStock, leadTimeDays: p.leadTimeDays, status: p.status });
  const [f, setF] = useState(ref.current);
  const set = patch => { ref.current = { ...ref.current, ...patch }; setF(ref.current); };
  const back = () => actions.openModal(<ProductDetailDrawer sku={sku} />);
  return (
    <ActionDrawer eyebrow="Edit product settings" title={p.name} sub={p.sku} confirm="Save" onDone={back} onCancel={back} cancelLabel="Back"
      onConfirm={() => editProduct(user, sku, ref.current)}>
      <ReplenishFields f={f} set={set} unit={p.unit} />
      <div className="field-row"><label>Status</label>
        <select value={f.status} onChange={e => set({ status: e.target.value })}>
          <option value="Active">Active — stocked and reordered</option>
          <option value="Inactive">Inactive — discontinued, no reorder alerts</option>
        </select>
      </div>
    </ActionDrawer>
  );
}

function MapDrawer({ sku, gap, back }) {
  const { actions } = useApp();
  const { user } = useAuth();
  const ref = useRef({ sku: sku || '', supplier: gap?.supplier || SUPPLIERS[0]?.name || '', supplierSku: gap?.supplierSku || '' });
  const [f, setF] = useState(ref.current);
  const set = patch => { ref.current = { ...ref.current, ...patch }; setF(ref.current); };
  const p = f.sku ? findProduct(f.sku) : null;
  return (
    <ActionDrawer eyebrow="Map supplier SKU" title={gap ? `${gap.supplierSku} · ${gap.desc}` : p?.name || 'Map a supplier SKU'}
      sub="Deliveries carrying this supplier SKU will match the product automatically." confirm="Save mapping"
      onDone={back} onCancel={back || actions.closeDrawer} cancelLabel={back ? 'Back' : 'Cancel'}
      onConfirm={() => mapSku(user, ref.current.sku, ref.current.supplier, ref.current.supplierSku)}>
      <div className="field-row"><label>Catalogue product *</label>
        <select value={f.sku} disabled={!!sku} onChange={e => set({ sku: e.target.value })}>
          <option value="">Choose the product it is…</option>
          {PRODUCTS.map(x => <option key={x.sku} value={x.sku}>{x.sku} · {x.name}</option>)}
        </select>
      </div>
      <div className="field-row"><label>Supplier *</label>
        <select value={f.supplier} disabled={!!gap} onChange={e => set({ supplier: e.target.value })}>
          {SUPPLIERS.map(s => <option key={s.name} value={s.name}>{s.name}</option>)}
        </select>
      </div>
      <div className="field-row"><label>Supplier SKU *</label><input value={f.supplierSku} disabled={!!gap} onChange={e => set({ supplierSku: e.target.value })} placeholder="e.g. AL-2210" /></div>
    </ActionDrawer>
  );
}

function AddProduct({ gap }) {
  const { actions } = useApp();
  const { user } = useAuth();
  const ref = useRef({ name: gap?.name || '', category: '', unit: gap?.unit || '', supplier: gap?.supplier || '', supplierSku: gap?.supplierSku || '', barcode: '', reorderPoint: NaN, safetyStock: NaN, leadTimeDays: NaN });
  const [f, setF] = useState(ref.current);
  const set = patch => { ref.current = { ...ref.current, ...patch }; setF(ref.current); };
  return (
    <ActionDrawer eyebrow="Add to catalogue" title={gap ? gap.name : 'New product'} sub={`Will be created as ${nextSku()}`} confirm="Add product"
      onCancel={gap ? () => actions.openModal(<GapDetail gapKey={gap.name} />) : undefined} cancelLabel={gap ? 'Back' : 'Cancel'}
      onDone={r => actions.openModal(<ProductDetailDrawer sku={r.product.sku} />)}
      onConfirm={() => addToCatalogue(user, ref.current)}>
      <div className="field-row"><label>Product name *</label><input value={f.name} onChange={e => set({ name: e.target.value })} /></div>
      <div className="set-grid2">
        <div className="field-row"><label>Category *</label>
          <select value={f.category} onChange={e => set({ category: e.target.value })}><option value="">Choose…</option>{CATEGORIES().map(c => <option key={c}>{c}</option>)}</select>
        </div>
        <div className="field-row"><label>Unit *</label><input value={f.unit} onChange={e => set({ unit: e.target.value })} placeholder="box, unit, roll…" /></div>
      </div>
      <div className="set-grid2">
        <div className="field-row"><label>Supplier</label>
          <select value={f.supplier} onChange={e => set({ supplier: e.target.value })}><option value="">None yet</option>{SUPPLIERS.map(s => <option key={s.name}>{s.name}</option>)}</select>
        </div>
        <div className="field-row"><label>Supplier SKU</label><input value={f.supplierSku} onChange={e => set({ supplierSku: e.target.value })} /></div>
      </div>
      <div className="field-row"><label>Barcode</label><input value={f.barcode} onChange={e => set({ barcode: e.target.value })} placeholder="Optional" /></div>
      <ReplenishFields f={f} set={set} unit={f.unit} />
    </ActionDrawer>
  );
}

export function ProductDetailDrawer({ sku }) {
  const { actions } = useApp();
  const canEdit = useCanEdit('catalogue');
  const p = findProduct(sku);
  if (!p) return <SettingsDetail eyebrow="Product" title="Not found" />;
  const back = () => actions.openModal(<ProductDetailDrawer sku={sku} />);
  const tone = p.status !== 'Active' ? '' : productAvailable(p) <= p.safetyStock ? 'bad' : productAvailable(p) <= p.reorderPoint ? 'warn' : 'good';
  return (
    <SettingsDetail eyebrow="Product" title={p.name} sub={`${p.sku}${p.barcode ? ' · barcode ' + p.barcode : ''}`} history={historyFor('catalogue', sku)}
      buttons={canEdit ? [
        { label: 'Edit settings', primary: true, onClick: () => actions.openModal(<EditProduct sku={sku} />) },
        { label: 'Map supplier SKU', onClick: () => actions.openModal(<MapDrawer sku={sku} back={back} />) },
      ] : []}
      rows={[
        ['Status', <span className={`status ${p.status === 'Active' ? 'good' : ''}`}>{p.status}</span>],
        ['Category', p.category], ['Unit', p.unit],
        ['Reorder point', `${n(p.reorderPoint)} ${p.unit}`], ['Safety stock', `${n(p.safetyStock)} ${p.unit}`], ['Lead time', `${n(p.leadTimeDays)} days`],
        ['On hand', `${n(productOnHand(p))} ${p.unit}`],
        ['Available', <span className={`status ${tone}`}>{n(productAvailable(p))} {p.unit}</span>],
        ['Locations', p.locations.length ? p.locations.map(l => `${l.loc} (${n(l.qty)})`).join(', ') : 'Not stored yet'],
        p.addedAt && ['Added', p.addedAt],
      ]}>
      <DetailBlock title={`Supplier mappings (${(p.mappings || []).length})`} empty="No supplier SKU mapped — deliveries of this item won’t match automatically.">
        {(p.mappings || []).length > 0 && <ul className="set-list">{p.mappings.map(m => <li key={m.supplier + m.supplierSku}><b>{m.supplierSku}</b> · {m.supplier}</li>)}</ul>}
      </DetailBlock>
      <DetailBlock title="Related purchase orders" empty="None yet.">
        {(p.relatedPOs || []).length > 0 && <p className="set-tags">{p.relatedPOs.map(r => <span key={typeof r === 'string' ? r : r.ref}>{typeof r === 'string' ? r : r.ref}</span>)}</p>}
      </DetailBlock>
    </SettingsDetail>
  );
}

function GapDetail({ gapKey }) {
  const { actions } = useApp();
  const canEdit = useCanEdit('catalogue');
  const g = catalogueGaps();
  const item = g.uncatalogued.find(x => x.name === gapKey);
  const sku = g.unmapped.find(x => x.supplierSku === gapKey);
  const back = () => actions.openModal(<GapDetail gapKey={gapKey} />);
  if (!item && !sku) return <SettingsDetail eyebrow="Catalogue gap" title="Fixed" sub="This gap has been resolved." />;
  const x = item || sku;
  return (
    <SettingsDetail eyebrow={item ? 'Not in catalogue' : 'Supplier SKU not mapped'} title={item ? item.name : `${sku.supplierSku} · ${sku.desc}`} sub={x.supplier}
      buttons={canEdit ? (item
        ? [{ label: 'Add to catalogue', primary: true, onClick: () => actions.openModal(<AddProduct gap={item} />) }]
        : [{ label: 'Map to a product', primary: true, onClick: () => actions.openModal(<MapDrawer gap={sku} back={back} />) },
           { label: 'Add as new product', onClick: () => actions.openModal(<AddProduct gap={{ name: sku.desc, supplier: sku.supplier, supplierSku: sku.supplierSku, unit: sku.unit }} />) }]) : []}
      rows={[
        ['Problem', item ? 'Received or shipped, but there’s no product for it — it can’t be stored to a tracked bin or reordered.' : 'The supplier’s SKU isn’t linked to a catalogue product, so the delivery line couldn’t be matched.'],
        ['Supplier', x.supplier], (item?.supplierSku || sku?.supplierSku) && ['Supplier SKU', item?.supplierSku || sku.supplierSku],
      ]}>
      <DetailBlock title="Seen on">
        <ul className="set-list">{x.seen.map(s => <li key={s.ref}><b>{s.ref}</b>{s.qty != null ? ` · ${n(s.qty)} ${s.unit || ''}` : ''}</li>)}</ul>
      </DetailBlock>
    </SettingsDetail>
  );
}

export default function CatalogueSection() {
  const { actions } = useApp();
  const canEdit = useCanEdit('catalogue');
  const [q, setQ] = useState('');
  const gaps = catalogueGaps();
  const list = PRODUCTS.filter(p => `${p.sku} ${p.name} ${p.category} ${(p.mappings || []).map(m => m.supplierSku).join(' ')}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <SectionHead section="catalogue" title="Product catalogue" desc="Products, supplier SKU mappings and replenishment settings. Stock levels and movements live in Inventory.">
        {canEdit && <button type="button" className="btn primary" onClick={() => actions.openModal(<AddProduct />)}>＋ Add product</button>}
      </SectionHead>
      {gaps.total > 0 && (
        <section className="set-card flush cat-gaps">
          <div className="cat-gaps-head"><b>{gaps.total} catalogue gap{gaps.total === 1 ? '' : 's'}</b><span>Found on delivery orders and goods receipts — these items can’t be matched automatically until they’re fixed.</span></div>
          {gaps.uncatalogued.map(g => (
            <DetailRow key={g.name} label={`${g.name} details`} onOpen={() => actions.openModal(<GapDetail gapKey={g.name} />)}>
              <span className="status bad">Not in catalogue</span>
              <span className="set-item-main"><b>{g.name}</b><small>{g.supplier} · seen on {g.refs.join(', ')}</small></span>
            </DetailRow>
          ))}
          {gaps.unmapped.map(g => (
            <DetailRow key={g.supplierSku} label={`${g.supplierSku} details`} onOpen={() => actions.openModal(<GapDetail gapKey={g.supplierSku} />)}>
              <span className="status warn">SKU not mapped</span>
              <span className="set-item-main"><b>{g.supplierSku} · {g.desc}</b><small>{g.supplier} · on {g.seen.map(s => s.ref).join(', ')}</small></span>
            </DetailRow>
          ))}
        </section>
      )}
      <section className="set-card flush">
        <div className="set-toolbar"><input type="search" placeholder="Search product, SKU, supplier SKU…" value={q} onChange={e => setQ(e.target.value)} aria-label="Search products" /><span className="set-count">{list.length} of {PRODUCTS.length}</span></div>
        <div className="set-prod-head" aria-hidden="true"><span>Product</span><span>Supplier SKU</span><span>Reorder · safety</span><span>Lead time</span><span>Status</span><span /></div>
        {list.map(p => (
          <DetailRow key={p.sku} label={`${p.name} details`} className="prod" onOpen={() => actions.openModal(<ProductDetailDrawer sku={p.sku} />)}>
            <span className="set-item-main"><b>{p.name}</b><small>{p.sku} · {p.category} · {p.unit}</small></span>
            <span className="set-item-col">{(p.mappings || [])[0]?.supplierSku || <span className="cat-missing">No mapping</span>}<small>{(p.mappings || []).length > 1 ? `+${p.mappings.length - 1} more` : (p.mappings || [])[0]?.supplier || ''}</small></span>
            <span className="set-item-col">{n(p.reorderPoint)} · {n(p.safetyStock)}<small>{p.unit}</small></span>
            <span className="set-item-col">{n(p.leadTimeDays)}<small>days</small></span>
            <span className={`status ${p.status === 'Active' ? 'good' : ''}`}>{p.status}</span>
          </DetailRow>
        ))}
      </section>
    </>
  );
}
