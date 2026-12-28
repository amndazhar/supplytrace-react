import { useEffect, useRef, useState } from 'react';
import {
  EXCEPTIONS, POS, PRS, REPLENISHMENT, SHIPMENTS, SUPPLIERS,
  findDO, findGRN, findPR, findProduct, findShipment, money, pipelineOverview, poSource, poTotals, prTotal, receivingQueue, supplierExceptions, supplierPipeline,
} from '@shared/data.js';
import { useApp } from '../state/AppState.jsx';
import { useAuth } from '../state/AuthState.jsx';
import { canAccess, canOpenStage, isYourStep, roleAttention, roleCode, stageOwners } from '../lib/access.js';
import { EmptyState, Metric, PageHead } from '../components/ui.jsx';
import NewPrDrawer from '../components/NewPrDrawer.jsx';
import { actorLabel, isMyTurn, nextActor, statusTone } from '../lib/workflow.js';
import PipelineScene from './PipelineScene.jsx';
import PRDetail from './PRDetail.jsx';

const STAGE_META = {
  // hint: what happens at this stage in real life, in one line.
  budget_request: { label: 'Budget request', hint: 'Someone asks to buy something and says why. It needs budget approval first.' },
  budget_approval: { label: 'Budget approval', hint: 'A manager approves or rejects the spend. Only approved requests become purchase orders.' },
  purchase_order: { label: 'Purchase orders', hint: 'The PO has been sent to the supplier — waiting for them to dispatch.' },
  shipping: { label: 'Shipping & delivery', hint: 'The supplier dispatches the goods with a delivery order (DO). When they arrive, check the DO against the PO at the dock before receiving.' },
  receiving: { label: 'Receiving and GRN', hint: 'Count and scan what arrived. The GRN records what was accepted — even if some is short or damaged.' },
  storage: { label: 'Warehouse storage', hint: 'Accepted stock is put away to bins and available to use.' },
  replenishment: { label: 'Replenishment', hint: 'Stock is running low — raise a budget request to reorder.' },
};

const titleFor = scope => scope === 'all' ? 'End-to-end operational flow' : scope + ' · Supplier pipeline';
const subFor = scope => scope === 'all'
  ? 'Aggregated activity across all suppliers · Select a stage to inspect records'
  : 'Supplier-specific procurement and delivery activity · Select a stage to inspect records';

function currentPipelineData(scope) { return scope === 'all' ? pipelineOverview() : supplierPipeline(scope); }

function PipelineMetrics({ scope }) {
  const d = currentPipelineData(scope);
  if (scope === 'all') {
    const rq = receivingQueue();
    return (
      <>
        <Metric label="Active purchase orders" value={POS.filter(p => !['Closed', 'Cancelled', 'Rejected'].includes(p.status)).length} note={`Across ${SUPPLIERS.length} suppliers`} />
        <Metric label="Shipments in transit" value={SHIPMENTS.filter(s => s.status === 'In Transit').length} note={<><span className="dot" />tracked live</>} />
        <Metric label="Expected deliveries" value={SHIPMENTS.filter(s => s.status === 'Expected').length} note="Not yet dispatched" />
        <Metric label="Receiving to complete" value={rq.length} note={`${rq.filter(q => !q.receivable).length} blocked`} />
        <Metric label="Exceptions" value={EXCEPTIONS.filter(e => e.status !== 'Resolved').length} valueClass="orange" note="Require attention" />
      </>
    );
  }
  return (
    <>
      <Metric label="Active purchase orders" value={d.poCount} note={scope} />
      <Metric label="Total PO value" value={money(d.totalValue)} note="All stages" />
      <Metric label="Stages with activity" value={d.stages.filter(s => s.count > 0).length} note="of 8 pipeline stages" />
    </>
  );
}

// Status → pill colour for the records table.
function recordTone(status = '') {
  const s = status.toLowerCase();
  if (/approved|received|closed|stored|complete|delivered/.test(s)) return 'good';
  if (/reject|cancel|blocked|overdue|exception/.test(s)) return 'bad';
  if (/draft/.test(s)) return '';
  return 'warn';
}
// Where each PO came from — makes "only approved budgets become POs" visible, and flags anything that isn't.
const SOURCE_KIND_LABEL = {
  approved_pr: 'Approved budget request', import: 'Supplier document import', direct: 'Direct PO (exception)',
  unapproved_pr: 'Request not approved', missing: 'No approved request',
};
const SOURCE_ICON = { approved_pr: '✓', import: '⇩', direct: '!', unapproved_pr: '✕', missing: '✕' };
function SourceCell({ po }) {
  const { actions } = useApp();
  const s = poSource(po);
  const label = s.kind === 'approved_pr'
    ? <button className="link-btn" onClick={e => { e.stopPropagation(); actions.navigateToPR(s.pr.ref); }} title="Open the approved budget request">{s.label}</button>
    : s.label;
  return (
    <span className="po-source" title={s.detail || undefined}>
      <span className={`src-ico ${s.tone}`} aria-hidden="true">{SOURCE_ICON[s.kind]}</span>
      <span><span className="src-main">{label}</span><small>{s.kind === 'approved_pr' ? 'Approved budget' : s.kind === 'import' ? (s.detail || 'Imported') : s.kind === 'direct' ? 'Reason + exception approval' : s.detail}</small></span>
    </span>
  );
}

const StatusPill = ({ value }) => value ? <span className={`status ${statusTone(value) || recordTone(value)}`}>{value}</span> : '—';

// Sort keys: numbers as-is, dates ("Nov 13, 2026 (6 days)") by timestamp, everything else by text.
function sortKey(col, row) {
  const v = col.value(row);
  if (v == null || v === '') return null;
  if (col.type === 'number') return Number(v);
  if (col.type === 'date') { const t = Date.parse(String(v).replace(/\s*\(.*\)$/, '')); return isNaN(t) ? null : t; }
  return String(v).toLowerCase();
}

/**
 * Records table with a search box, per-table dropdown filters and click-to-sort headers.
 * columns: { label, value(row), render(row), type?: 'text'|'number'|'date', right? }
 * filters: { label, value(row) } — options are built from the values in the rows.
 */
function RecordsTable({ columns, rows, onOpen, openFor, rowKey, filters = [], defaultSort, searchPlaceholder = 'Search records' }) {
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState({});
  const [sort, setSort] = useState(defaultSort || { label: null, dir: 'asc' });

  const options = filters.map(f => [...new Set(rows.map(f.value).filter(Boolean))].sort());
  const q = query.trim().toLowerCase();
  let shown = rows.filter(r =>
    filters.every(f => !picked[f.label] || f.value(r) === picked[f.label]) &&
    (!q || columns.some(c => String(c.value(r) ?? '').toLowerCase().includes(q))));
  const sortCol = columns.find(c => c.label === sort.label);
  if (sortCol) {
    shown = shown.slice().sort((a, b) => {
      const x = sortKey(sortCol, a), y = sortKey(sortCol, b);
      if (x === y) return 0;
      if (x === null) return 1; // blanks always last
      if (y === null) return -1;
      return (x < y ? -1 : 1) * (sort.dir === 'asc' ? 1 : -1);
    });
  }
  const toggleSort = (label) => setSort(s => s.label !== label ? { label, dir: 'asc' } : s.dir === 'asc' ? { label, dir: 'desc' } : { label: null, dir: 'asc' });
  const active = q || Object.values(picked).some(Boolean) || sort.label !== (defaultSort?.label ?? null);
  const reset = () => { setQuery(''); setPicked({}); setSort(defaultSort || { label: null, dir: 'asc' }); };

  return (
    <>
      <div className="records-toolbar">
        <input type="search" className="records-search" placeholder={searchPlaceholder} value={query} onChange={e => setQuery(e.target.value)} aria-label="Search records" />
        {filters.map((f, i) => (
          <select key={f.label} value={picked[f.label] || ''} onChange={e => setPicked(p => ({ ...p, [f.label]: e.target.value }))} aria-label={`Filter by ${f.label}`} className={picked[f.label] ? 'on' : ''}>
            <option value="">All {f.plural || f.label.toLowerCase() + 's'}</option>
            {options[i].map(o => <option key={o} value={o}>{o}</option>)}
          </select>
        ))}
        <span className="records-count">Showing {shown.length} of {rows.length}</span>
        {active && <button className="btn sm" onClick={reset}>Clear</button>}
      </div>
      <div className="table-scroll stage-records">
        <table className="data-table">
          <thead>
            <tr>
              {columns.map(c => {
                const on = sort.label === c.label;
                return (
                  <th key={c.label} style={c.right ? { textAlign: 'right' } : undefined} aria-sort={on ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                    <button type="button" className={`sort-btn${on ? ' on' : ''}`} onClick={() => toggleSort(c.label)} title={`Sort by ${c.label.toLowerCase()}`}>
                      {c.label}<span className="sort-ind" aria-hidden="true">{on ? (sort.dir === 'asc' ? '▲' : '▼') : '↕'}</span>
                    </button>
                  </th>
                );
              })}
              <th />
            </tr>
          </thead>
          <tbody>
            {shown.map(r => {
              // openFor(row) returns where the row goes, or null when this role can't open anything for it.
              const go = openFor ? openFor(r) : () => onOpen(r);
              return (
                <tr key={rowKey(r)} className={go ? 'clickable' : 'no-open'} onClick={go || undefined} title={go ? undefined : "You don't have access to open this record"}>
                  {columns.map(c => <td key={c.label} style={c.right ? { textAlign: 'right', whiteSpace: 'nowrap' } : undefined}>{c.render ? c.render(r) : (c.value(r) || '—')}</td>)}
                  <td style={{ textAlign: 'right', color: '#aaa' }}>{go ? '›' : ''}</td>
                </tr>
              );
            })}
            {!shown.length && <tr><td colSpan={columns.length + 1} className="records-empty">No records match these filters. <button className="link-btn" onClick={reset}>Clear filters</button></td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}

/** Who acts next on a record — "Your action" in orange when it's the signed-in user's turn. */
function NextCell({ kind, rec }) {
  const { user } = useAuth();
  const a = nextActor(kind, rec);
  if (!a) return <span style={{ color: '#aaa' }}>—</span>;
  if (isMyTurn(user, kind, rec)) return <span className="next-mine" title={a.verb}>Your action</span>;
  return <span className="next-other" title={`${actorLabel(a)} · ${a.verb}`}>{a.person || a.role.replace(' / Supervisor', '').replace(' Staff', '')}</span>;
}
const nextValue = kind => r => { const a = nextActor(kind, r); return a ? (a.person || a.role) : 'Nobody'; };

const PR_COLUMNS = [
  { label: 'Request', value: p => p.ref, render: p => <b>{p.ref}</b> },
  { label: 'Requester', value: p => p.requester },
  { label: 'Department', value: p => p.dept },
  { label: 'Supplier', value: p => p.supplier },
  { label: 'Required by', value: p => p.requiredBy, type: 'date' },
  { label: 'Amount', value: p => prTotal(p), type: 'number', right: true, render: p => <b>{money(prTotal(p))}</b> },
  { label: 'Status', value: p => p.status, render: p => <StatusPill value={p.status} /> },
  { label: 'Purchase order', value: p => p.convertedToPO, render: p => p.convertedToPO ? <PoLink ref_={p.convertedToPO} /> : <span style={{ color: '#aaa' }}>{PO_PENDING_TEXT[p.status] || 'Not eligible'}</span> },
  { label: 'Next', value: nextValue('pr'), render: p => <NextCell kind="pr" rec={p} /> },
];
const PO_PENDING_TEXT = {
  'Approved': 'To be raised', 'Pending Approval': 'After approval', 'Draft': 'Not submitted',
  'Rejected': 'No PO — rejected', 'Returned for Revision': 'Resubmit first',
};
// Only approved requests become POs — link straight to it.
function PoLink({ ref_ }) {
  const { actions } = useApp();
  const can = useCan();
  if (!can('po')) return <span>{ref_}</span>;
  return <button className="link-btn" onClick={e => { e.stopPropagation(); actions.navigateToPO(ref_); }}>{ref_}</button>;
}
const PR_FILTERS = [
  { label: 'Status', plural: 'statuses', value: p => p.status },
  { label: 'Department', value: p => p.dept },
  { label: 'Requester', value: p => p.requester },
];

/* ---- Stage-specific record tables (shipping → shipment, DO → delivery order, receiving/storage → GRN) ---- */

/** Which workspaces the signed-in user may open: can('po'), can('shipments')… */
function useCan() {
  const { user } = useAuth();
  return ws => canAccess(user, ws);
}

// Roles without Purchase Orders access see the PO number as plain text instead of a dead link.
const PoRefCell = ({ po }) => {
  const { actions } = useApp();
  const can = useCan();
  if (!can('po')) return <span>{po.ref}</span>;
  return <button className="link-btn" onClick={e => { e.stopPropagation(); actions.navigateToPO(po.ref); }} title="Open the purchase order">{po.ref}</button>;
};
const supplierFilter = { label: 'Supplier', value: r => r.po.supplier };

// Where a shipment is: on the way, or arrived at the dock with its DO waiting to be checked.
// The shipment's own status decides where the goods are; a DO can arrive by email before the lorry.
function whereNow(shp, d) {
  if (shp?.status === 'Delivered') {
    if (d && d.extraction !== 'Completed') return { text: 'At dock — reading DO', tone: 'warn', group: 'At the dock' };
    return { text: 'At dock — DO to check', tone: d?.tone === 'bad' ? 'bad' : 'warn', group: 'At the dock' };
  }
  if (shp?.tone === 'bad') return { text: shp.status || 'Delayed', tone: 'bad', group: 'On the way' };
  return { text: d ? 'On the way — DO sent ahead' : 'On the way', tone: 'info', group: 'On the way' };
}

/** Shipping & delivery: one row per order on its way or just arrived — the DO travels with the goods. */
function ShippingDeliveryRecords({ pos }) {
  const { actions } = useApp();
  const can = useCan();
  const rows = pos.map(x => {
    const shp = x.po.linked?.shipment ? findShipment(x.po.linked.shipment) : null;
    const d = x.po.linked?.do ? findDO(x.po.linked.do) : null;
    return { po: x.po, shp, d, where: whereNow(shp, d) };
  });
  return (
    <RecordsTable
      rows={rows} rowKey={r => r.po.ref}
      // Arrived → the DO page (where it gets checked); still travelling → the shipment tracking page.
      openFor={r => (r.d ? () => actions.navigateToDO(r.d.ref) : r.shp ? () => actions.navigateToShipment(r.shp.ref) : can('po') ? () => actions.navigateToPO(r.po.ref) : null)}
      defaultSort={{ label: 'Where', dir: 'asc' }}
      searchPlaceholder="Search shipment, DO, PO, supplier or tracking…"
      filters={[supplierFilter, { label: 'Where', plural: 'locations', value: r => r.where.group }]}
      columns={[
        { label: 'Shipment', value: r => `${r.shp?.ref || ''} ${r.shp?.tracking || ''}`, render: r => <><b>{r.shp?.ref || '—'}</b>{r.shp?.tracking && <small className="rec-kind">{r.shp.tracking}</small>}</> },
        { label: 'Delivery order', value: r => r.d?.ref || '', render: r => (r.d ? <b>{r.d.ref}</b> : <span className="rec-sub muted">Comes with the goods</span>) },
        { label: 'Purchase order', value: r => r.po.ref, render: r => <PoRefCell po={r.po} /> },
        { label: 'Supplier', value: r => r.po.supplier },
        // "At …" sorts before "On …", so arrivals needing a check come first.
        { label: 'Where', value: r => r.where.text, render: r => <span className={`status ${r.where.tone}`}>{r.where.text}</span> },
        { label: 'ETA / arrived', value: r => r.shp?.date, render: r => <span className="rec-sub">{r.shp?.date || '—'}</span> },
        { label: 'DO lines matched', value: r => (r.d?.summary && r.d.extraction === 'Completed' ? r.d.summary.matched / r.d.summary.total : null), type: 'number', right: true,
          render: r => (r.d?.summary && r.d.extraction === 'Completed' ? `${r.d.summary.matched} / ${r.d.summary.total}` : '—') },
      ]}
    />
  );
}

function ReceivingRecords({ pos }) {
  const { actions } = useApp();
  const can = useCan();
  // Received → the GRN; verified but not yet received → the delivery order waiting for a receiving session.
  const rows = pos.map(x => {
    const g = x.po.linked?.grn ? findGRN(x.po.linked.grn) : null;
    const d = x.po.linked?.do ? findDO(x.po.linked.do) : null;
    return { po: x.po, g, d, sub: x.sub, kind: g ? 'GRN' : 'Delivery order' };
  });
  return (
    <RecordsTable
      rows={rows} rowKey={r => r.po.ref}
      // Received → the GRN; arrived with a verified DO → the scan & count session; otherwise the DO.
      // Managers can't open delivery orders (Shipments), so those rows fall back to the PO.
      openFor={r => (r.g ? () => actions.navigateToGRN(r.g.ref)
        : r.d && r.d.verification === 'Verified' && findShipment(r.d.shipment)?.status === 'Delivered' ? () => actions.navigateToReceivingSession(r.d.ref)
        : r.d && can('shipments') ? () => actions.navigateToDO(r.d.ref)
        : can('po') ? () => actions.navigateToPO(r.po.ref) : null)}
      searchPlaceholder="Search GRN, PO or supplier…"
      filters={[supplierFilter, { label: 'Record', plural: 'record types', value: r => r.kind }]}
      columns={[
        { label: 'Record', value: r => r.g?.ref || r.d?.ref, render: r => <><b>{r.g?.ref || r.d?.ref || '—'}</b><small className="rec-kind">{r.g ? 'Goods received note' : 'Ready to scan & count'}</small></> },
        { label: 'Purchase order', value: r => r.po.ref, render: r => <PoRefCell po={r.po} /> },
        { label: 'Supplier', value: r => r.po.supplier },
        { label: 'Received', value: r => r.g?.date, render: r => r.g?.date || '—' },
        { label: 'Unresolved', value: r => r.g?.totals.unresolved ?? null, type: 'number', right: true, render: r => r.g ? (r.g.totals.unresolved ? <b className="neg">{r.g.totals.unresolved}</b> : '0') : '—' },
        { label: 'Status', value: r => r.sub, render: r => <span className="rec-sub">{r.sub || (r.g ? r.g.status : 'Awaiting a receiving session')}</span> },
      ]}
    />
  );
}

const GrnLink = ({ g }) => {
  const { actions } = useApp();
  return <button className="link-btn" onClick={e => { e.stopPropagation(); actions.navigateToGRN(g.ref); }} title="Open the goods received note">{g.ref}</button>;
};

// GRN movement times omit the year ("Nov 4, 2:30 PM") — borrow it from the GRN date.
const withYear = (time, grnDate) => {
  const year = (grnDate || '').match(/\b(20\d\d)\b/)?.[1];
  return year && !/\b20\d\d\b/.test(time) ? time.replace(/^(\w+ \d+),/, `$1, ${year},`) : time;
};

/** Storage answers "what is stored, where, how much": one row per item put away (or received but not yet binned). */
function storageRows(pos) {
  const rows = [];
  pos.forEach(x => {
    const g = x.po.linked?.grn ? findGRN(x.po.linked.grn) : null;
    if (!g) return;
    const putaways = g.movements.filter(m => m.type === 'Putaway');
    g.lines.forEach(line => {
      const moves = putaways.filter(m => m.product === line.name);
      const base = { po: x.po, g, name: line.name, sku: line.sku, unit: line.unit, product: line.sku ? findProduct(line.sku) : null };
      if (!moves.length) {
        if (line.accepted > 0) rows.push({ ...base, qty: line.accepted, bin: null, time: g.date, note: line.note });
        return;
      }
      moves.forEach(m => rows.push({ ...base, qty: parseFloat(m.qty) || line.accepted, bin: m.to, time: withYear(m.time, g.date) }));
    });
  });
  return rows;
}

function StorageRecords({ pos }) {
  const { actions } = useApp();
  const rows = storageRows(pos);
  return (
    <RecordsTable
      rows={rows} rowKey={r => `${r.g.ref}|${r.name}|${r.bin}`}
      // Catalogued items open the product (stock level, bins, movements); uncatalogued ones open the GRN that explains why.
      onOpen={r => (r.product ? actions.navigateToProduct(r.sku) : actions.navigateToGRN(r.g.ref))}
      defaultSort={{ label: 'Put away', dir: 'desc' }}
      searchPlaceholder="Search product, bin, GRN or PO…"
      filters={[supplierFilter, { label: 'Location', plural: 'locations', value: r => (r.bin ? 'In a bin' : 'No bin assigned') }]}
      columns={[
        { label: 'Product', value: r => r.name, render: r => <><b>{r.name}</b><small className="rec-kind">{r.sku || 'Not catalogued'}</small></> },
        { label: 'Quantity', value: r => r.qty, type: 'number', right: true, render: r => <b>{Number(r.qty).toLocaleString('en-MY')} {r.unit}</b> },
        { label: 'Stored in', value: r => r.bin || 'No bin assigned', render: r => (r.bin ? r.bin : <span className="status warn" title={r.note || ''}>No bin assigned</span>) },
        { label: 'Put away', value: r => r.time, type: 'date', render: r => (r.bin ? r.time : <span className="rec-sub">Received {r.time}</span>) },
        { label: 'From', value: r => `${r.g.ref} ${r.po.ref} ${r.po.supplier}`, render: r => <><span className="rec-from"><GrnLink g={r.g} /> · <PoRefCell po={r.po} /></span><small className="rec-kind">{r.po.supplier}</small></> },
      ]}
    />
  );
}

function StageRecords({ stageKey, scope }) {
  const { actions } = useApp();
  const d = currentPipelineData(scope);
  const stage = d.stages.find(s => s.key === stageKey) || { pos: [] };
  const scopedPRs = scope === 'all' ? PRS : PRS.filter(p => p.supplier === scope);
  if (stageKey === 'budget_request') {
    const list = scopedPRs.slice();
    if (!list.length) return <EmptyState>No requisitions yet.</EmptyState>;
    return <RecordsTable columns={PR_COLUMNS} filters={PR_FILTERS} rows={list} defaultSort={{ label: 'Request', dir: 'desc' }} rowKey={p => p.ref} onOpen={p => actions.navigateToPR(p.ref)} searchPlaceholder="Search request, requester, supplier…" />;
  }
  if (stageKey === 'budget_approval') {
    const prs = scopedPRs.filter(p => p.status === 'Pending Approval');
    if (!prs.length) return <EmptyState>Nothing pending approval.</EmptyState>;
    // Everything here is pending, so filter by who/where instead of status; most urgent first.
    return <RecordsTable columns={PR_COLUMNS} filters={PR_FILTERS.slice(1)} rows={prs} rowKey={p => p.ref} onOpen={p => actions.navigateToPR(p.ref)} defaultSort={{ label: 'Required by', dir: 'asc' }} searchPlaceholder="Search pending requests…" />;
  }
  if (stageKey === 'replenishment') {
    if (!REPLENISHMENT.length) return <EmptyState>No replenishment recommendations.</EmptyState>;
    return (
      <RecordsTable
        rows={REPLENISHMENT} rowKey={r => r.sku} onOpen={r => actions.navigateToProduct(r.sku)}
        searchPlaceholder="Search product or SKU…"
        defaultSort={{ label: 'Projected stockout', dir: 'asc' }}
        filters={[
          { label: 'Category', plural: 'categories', value: r => findProduct(r.sku).category },
          { label: 'Status', plural: 'statuses', value: r => r.status },
        ]}
        columns={[
          { label: 'Product', value: r => findProduct(r.sku).name, render: r => <b>{findProduct(r.sku).name}</b> },
          { label: 'SKU', value: r => r.sku },
          { label: 'Category', value: r => findProduct(r.sku).category },
          { label: 'Projected stockout', value: r => r.projectedStockout, type: 'date' },
          { label: 'Order by', value: r => r.suggestedDate, type: 'date' },
          { label: 'Suggested qty', value: r => r.suggestedQty, type: 'number', right: true, render: r => <b>{Number(r.suggestedQty).toLocaleString('en-MY')} {findProduct(r.sku).unit}</b> },
          { label: 'Status', value: r => r.status, render: r => <StatusPill value={r.status} /> },
        ]}
      />
    );
  }
  if (!stage.pos || stage.pos.length === 0) return <EmptyState>No records currently in this stage.</EmptyState>;
  // Each stage opens its own record: shipment, delivery order or GRN — not the PO.
  if (stageKey === 'shipping') return <ShippingDeliveryRecords pos={stage.pos} />;
  if (stageKey === 'receiving') return <ReceivingRecords pos={stage.pos} />;
  if (stageKey === 'storage') return <StorageRecords pos={stage.pos} />;
  const hasDetail = stage.pos.some(x => x.sub);
  return (
    <RecordsTable
      rows={stage.pos} rowKey={x => x.po.ref} onOpen={x => actions.navigateToPO(x.po.ref)}
      searchPlaceholder="Search PO, supplier or source request…"
      filters={[
        { label: 'Source', plural: 'sources', value: x => SOURCE_KIND_LABEL[poSource(x.po).kind] },
        { label: 'Supplier', value: x => x.po.supplier },
        { label: 'PO status', plural: 'PO statuses', value: x => x.po.status },
        ...(hasDetail ? [{ label: 'Detail', plural: 'details', value: x => x.sub }] : []),
      ]}
      columns={[
        { label: 'Purchase order', value: x => x.po.ref, render: x => <b>{x.po.ref}</b> },
        { label: 'Supplier', value: x => x.po.supplier },
        { label: 'Source', value: x => poSource(x.po).label, render: x => <SourceCell po={x.po} /> },
        ...(hasDetail ? [{ label: 'Detail', value: x => x.sub }] : []),
        { label: 'Value', value: x => poTotals(x.po).grand, type: 'number', right: true, render: x => <b>{money(poTotals(x.po).grand)}</b> },
        { label: 'PO status', value: x => x.po.status, render: x => <StatusPill value={x.po.status} /> },
        { label: 'Next', value: x => nextValue('po')(x.po), render: x => <NextCell kind="po" rec={x.po} /> },
      ]}
    />
  );
}

const STAGE_KEYS = ['budget_request', 'budget_approval', 'purchase_order', 'shipping', 'receiving', 'storage', 'replenishment'];

/** Shown in place of a stage's records when the signed-in role can't open them. */
function LockedStage({ stageKey, count }) {
  return (
    <div className="stage-locked-note" role="note">
      <span className="lock-ico" aria-hidden="true">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
      </span>
      <span>
        <b>Handled by {stageOwners(stageKey)}</b>
        {count} record{count === 1 ? '' : 's'} at this step. Your role can follow the flow here, but these records open in a part of SupplyTrace you don't have access to.
      </span>
    </div>
  );
}

function PipelineMain() {
  const { nav, actions } = useApp();
  const { user } = useAuth();
  // Every role sees the whole flow; stages it can't open are dimmed and locked, its own steps are highlighted.
  const locked = new Set(STAGE_KEYS.filter(k => !canOpenStage(user, k)));
  const yours = new Set(STAGE_KEYS.filter(k => isYourStep(user, k)));
  const canRequest = ['PROC', 'MGR'].includes(roleCode(user));
  const attention = roleAttention(user, pipelineOverview().attention);
  const scope = nav.pipelineScope;
  // 'delivery_order' was merged into 'shipping' (Shipping & delivery) — keep old saved sessions working.
  const openStage = nav.pipelineOpenStage === 'delivery_order' ? 'shipping' : nav.pipelineOpenStage;
  const [selected, setSelected] = useState(openStage || 'purchase_order');
  const [detailOpen, setDetailOpen] = useState(!!openStage);
  const [tooltipFromSelect, setTooltipFromSelect] = useState(!!openStage);
  const header = { title: titleFor(scope), sub: subFor(scope) };

  // Keep the open stage in nav state so Back from a record (PR / PO / product) reopens the same stage.
  useEffect(() => {
    const want = detailOpen ? selected : null;
    if ((nav.pipelineOpenStage || null) !== want) actions.update({ pipelineOpenStage: want });
  }, [detailOpen, selected]); // eslint-disable-line react-hooks/exhaustive-deps

  const data = currentPipelineData(scope);
  const overview = pipelineOverview();
  const stageOf = k => data.stages.find(s => s.key === k) || { count: 0 };
  const sel = stageOf(selected);
  // Storage is counted in items stored, not deliveries, so the header matches its table.
  const storage = selected === 'storage' ? (() => {
    const rows = storageRows((data.stages.find(s => s.key === 'storage') || { pos: [] }).pos || []);
    return { rows, noBin: rows.filter(r => !r.bin).length };
  })() : null;
  const tooltip = tooltipFromSelect
    ? { title: (STAGE_META[selected] || { label: selected }).label, sub: `${sel.count} record${sel.count === 1 ? '' : 's'}` }
    : (() => {
      // Before anything is picked, point at the role's own first step (Purchase orders for Procurement).
      const k = [...yours][0] || 'purchase_order';
      return { title: (STAGE_META[k] || { label: k }).label, sub: `${stageOf(k).count} active records${yours.has(k) ? ' · your step' : ''}` };
    })();

  const detailRef = useRef(null);
  const selectStage = (k) => { setSelected(k); setTooltipFromSelect(true); setDetailOpen(true); setScrollToDetail(n => n + 1); };
  // After a stage is picked, bring its details into view without hiding the illustration.
  const [scrollToDetail, setScrollToDetail] = useState(openStage ? 1 : 0);
  useEffect(() => {
    if (scrollToDetail && detailRef.current) detailRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [scrollToDetail]);
  const setScope = (name) => {
    actions.update({ pipelineScope: name });
    setSelected('purchase_order'); setTooltipFromSelect(false); setDetailOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const meta = STAGE_META[selected] || { label: selected };

  return (
    <>
      <PageHead eyebrow="Supply chain control centre" title="Procurement pipeline" sub="Follow every order from budget approval to its final warehouse location.">
        <div className="head-controls">
          <select id="supplierFilter" aria-label="Select supplier" value={scope} onChange={(e) => setScope(e.target.value)}>
            <option value="all">All suppliers</option>
            {SUPPLIERS.map(s => <option key={s.name} value={s.name}>{s.name}</option>)}
          </select>
          <button className="btn" id="resetBtn" onClick={() => setScope('all')}>Reset view</button>
          {canRequest && <button className="btn primary" onClick={() => actions.openDrawer(<NewPrDrawer />)}>＋ New budget request</button>}
        </div>
      </PageHead>
      <section className="metrics" id="pipelineMetrics"><PipelineMetrics scope={scope} /></section>
      <section className="pipeline-card">
        <div className="panel-head">
          <div><div className="panel-title" id="pipelineTitle">{header.title}</div><div className="panel-sub" id="pipelineSubtitle">{header.sub}</div></div>
        </div>
        <div className="scene-wrap" id="sceneView">
          <PipelineScene data={data} selected={detailOpen ? selected : null} onSelect={selectStage} tooltip={tooltip} locked={locked} yours={yours} />
        </div>
      </section>
      {/* Stage details open below the illustration (not in place of it), so both can be compared. */}
      {detailOpen && (
        <section className="pipeline-card stage-details" ref={detailRef} aria-live="polite">
          <div className="detail-view" id="detailView" style={{ display: 'block' }}>
            <div className="detail-top">
              <div><h3 id="detailTitle">{meta.label}</h3><p id="detailDesc">{meta.hint || 'Records currently in this stage'}{scope === 'all' ? '' : ` · ${scope}`}</p></div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {storage
                  ? <span className="status good">{storage.rows.length} item{storage.rows.length === 1 ? '' : 's'} stored</span>
                  : <span className={`status ${sel.count > 0 ? 'warn' : 'good'}`}>{sel.count} record{sel.count === 1 ? '' : 's'}</span>}
                <button className="hdr-back" onClick={() => setDetailOpen(false)} aria-label="Close stage details" title="Close details">✕</button>
              </div>
            </div>
            {locked.has(selected) ? <LockedStage stageKey={selected} count={sel.count} /> : <>
            {storage ? (
              <div className="record-grid">
                <div className="record-box"><small>Items stored</small><b id="detailCount">{storage.rows.length}</b></div>
                <div className="record-box"><small>From deliveries</small><b>{sel.count}</b></div>
                <div className="record-box"><small>No bin assigned</small><b className={storage.noBin ? 'neg' : ''}>{storage.noBin}</b></div>
              </div>
            ) : (
              <div className="record-grid">
                <div className="record-box"><small>Records in this stage</small><b id="detailCount">{sel.count}</b></div>
                <div className="record-box"><small>Scope</small><b>{scope === 'all' ? 'All suppliers' : scope}</b></div>
                <div className="record-box"><small>Updated</small><b>Live data</b></div>
              </div>
            )}
            <div style={{ fontSize: 11, fontWeight: 750, marginBottom: 8 }}>Records</div>
            {/* keyed so search/filter/sort reset when switching stage or supplier */}
            <StageRecords key={`${selected}|${scope}`} stageKey={selected} scope={scope} />
            </>}
          </div>
        </section>
      )}
      {/* Supplier activity + attention only show on the summary view; stage details replace them. */}
      {!detailOpen && <div className="lower-grid" id="lowerGrid">
        <section className="subpanel">
          <div className="subpanel-head"><b id="supplierHeading">Supplier activity</b><span>Click a supplier to explore its pipeline →</span></div>
          <div className="supplier-list" id="supplierList">
            {SUPPLIERS.map(s => {
              const sp = supplierPipeline(s.name);
              const hasEx = supplierExceptions(s.name).some(e => e.status !== 'Resolved');
              return (
                <div key={s.name} className="supplier-row" onClick={() => setScope(s.name)}>
                  <div><div className="supplier-name">{s.name}</div><div className="supplier-meta">{s.code} · {s.leadTimeDays != null ? s.leadTimeDays + 'd lead time' : 'Lead time n/a'}</div></div>
                  <div className="supplier-stat">{sp.poCount} <small>Active POs</small></div>
                  <div className="supplier-stat hide-mobile">{money(sp.totalValue)} <small>Total value</small></div>
                  <span className={`status ${hasEx ? 'warn' : 'good'}`}>{hasEx ? 'Attention' : 'On track'}</span>
                </div>
              );
            })}
          </div>
        </section>
        <section className="subpanel">
          <div className="subpanel-head"><b>Attention required</b><span>{attention.length} open</span></div>
          <div className="attention">
            {attention.length === 0 && <EmptyState>Nothing here needs your attention.</EmptyState>}
            {attention.slice(0, 5).map((it, i) => (
              <div key={i} className="issue" onClick={() => actions.openAttentionItem(it)}><div className="issue-icon">!</div><div><b>{it.label}</b><p>{it.sub || ''}</p></div></div>
            ))}
          </div>
        </section>
      </div>}
    </>
  );
}

export default function Pipeline() {
  const { nav } = useApp();
  const pr = nav.pipelinePRDetailRef ? findPR(nav.pipelinePRDetailRef) : null;
  if (pr) return <PRDetail pr={pr} />;
  return <PipelineMain />;
}
