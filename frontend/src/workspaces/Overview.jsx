/* Role-specific overview. Every role gets the same layout:
     page head → metric row → (procurement progress, if the role can open the
     pipeline) → two rows of two panels.
   What fills each slot comes from ROLE_VIEWS below, and every link is checked against the role's
   page access, so a card never leads to a page the role can't open. */
import {
  APPROVAL_RULES, BUDGETS, DELIVERY_ORDERS, POS, PRODUCTS, PRS, ROLES, SHIPMENTS, USERS,
  budgetAvailable, money, pipelineOverview, poTotals, prTotal, putawayQueue, receivingQueue,
} from '@shared/data.js';
import { useApp } from '../state/AppState.jsx';
import { useAuth } from '../state/AuthState.jsx';
import { canAccess, canOpenAttention, canOpenStage, isYourStep, roleCode, stageOwners } from '../lib/access.js';
import { Chevron, EmptyState, Metric, PageHead, RankBar } from '../components/ui.jsx';
import {
  attentionAge, attentionWhyNext, budgetUtilization, inventoryHealthBuckets, openDiscrepancies,
  openPOs, openPOValue, overdueShipments, poValueByDate, stockAtRisk, supplierSnapshot,
} from '../lib/metrics.js';
import { WH_ZONES, WH_ZONE_LABELS, whBinStats, whOverallStats, whZoneBin } from '../lib/warehouse.js';
import { ROLE_DUTIES, actionsFor, ageText, waitingOnOthers } from '../lib/workflow.js';

/* ---------- shared panels ---------- */

/** The signed-in user's to-do list: one row per thing only they (or their role) can move forward. */
function YourActions() {
  const { actions } = useApp();
  const { user } = useAuth();
  const items = actionsFor(user);
  const waiting = waitingOnOthers(user);
  return (
    <section className="pipeline-card your-actions" style={{ marginBottom: 18 }} aria-labelledby="ya-title">
      <div className="panel-head">
        <div><div className="panel-title" id="ya-title">Your actions</div><div className="panel-sub">{items.length ? 'Waiting on you — most urgent first' : 'Nothing is waiting on you'}</div></div>
        <span className={`ya-count${items.length ? ' on' : ''}`}>{items.length}</span>
      </div>
      {items.length === 0
        ? <div className="ya-empty">✓ You're all caught up.</div>
        : <ul className="ya-list">
            {items.map(it => (
              <li key={it.key} className={`ya-row ${it.tone}`}>
                <span className="ya-verb">{it.verb}</span>
                <div className="ya-text"><b>{it.ref} · {it.title}</b><small>{it.sub}</small></div>
                <span className="ya-age">{it.age != null ? ageText(it.age) : ''}</span>
                <button type="button" className="btn sm primary" onClick={() => it.open(actions)}>{it.verb} ›</button>
              </li>
            ))}
          </ul>}
      {waiting.length > 0 && (
        <div className="ya-waiting">
          <div className="ya-waiting-head">Waiting on others <span>{waiting.length}</span></div>
          <ul>
            {waiting.map(w => (
              <li key={w.key} onClick={() => w.open(actions)} role="button" tabIndex={0} onKeyDown={e => { if (e.key === 'Enter') w.open(actions); }}>
                <b>{w.ref}</b><span>{w.title}</span><span className="ya-who">{w.waitingOn} · {w.verb}</span><span className="ya-age">{ageText(w.age)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** Recent decisions this manager made — so approvals don't vanish without a trace. */
function RecentDecisions() {
  const { actions } = useApp();
  const { user } = useAuth();
  const rows = [
    ...PRS.flatMap(p => p.approvals.filter(a => a.approver === user.name).map(a => ({ ref: p.ref, kind: 'pr', what: `${money(prTotal(p))} · ${p.requester}`, a }))),
    ...POS.filter(p => p.approval && p.approval.approver === user.name && p.approval.rule === 'AR-04').map(p => ({ ref: p.ref, kind: 'po', what: `${money(poTotals(p).grand)} · ${p.supplier}`, a: p.approval })),
  ].sort((x, y) => (Date.parse(y.a.decisionAt) || 0) - (Date.parse(x.a.decisionAt) || 0)).slice(0, 6);
  if (!rows.length) return <EmptyState>You haven't decided anything yet.</EmptyState>;
  const tone = d => d === 'Approved' ? 'good' : d === 'Rejected' ? 'bad' : 'warn';
  return rows.map(r => (
    <div key={r.ref + r.a.decisionAt} className="list-row" style={{ gridTemplateColumns: '1fr 110px 22px' }} onClick={() => r.kind === 'pr' ? actions.navigateToPR(r.ref) : actions.navigateToPO(r.ref)}>
      <div><div className="row-title">{r.ref} · {r.what}</div><div className="row-sub">{r.a.decisionAt}{r.a.comments ? ` — “${r.a.comments}”` : ''}</div></div>
      <span className={`status ${tone(r.a.decision)}`}>{r.a.decision === 'Returned' ? 'Returned' : r.a.decision}</span>
      <Chevron />
    </div>
  ));
}

/** "Your part of the flow": the pipeline stages at a glance, with this role's own steps highlighted
    and the stages it can't open shown locked (same rules as the pipeline illustration). */
function FlowMiniMap() {
  const { actions } = useApp();
  const { user } = useAuth();
  const stages = pipelineOverview().stages;
  return (
    <div className="flow-mini">
      {stages.map(s => {
        const locked = !canOpenStage(user, s.key);
        const yours = !locked && isYourStep(user, s.key);
        return (
          <button type="button" key={s.key} className={`flow-mini-tile${locked ? ' locked' : ''}${yours ? ' yours' : ''}`}
            disabled={locked} aria-disabled={locked}
            title={locked ? `${s.label} — handled by ${stageOwners(s.key)}` : `Open ${s.label} in the pipeline`}
            onClick={locked ? undefined : () => actions.navigateToPipelineStage(s.key)}>
            <small>{s.label}</small>
            <b className={locked ? '' : s.tone === 'bad' ? 'bad' : s.tone === 'warn' ? 'warn' : ''}>{s.count}</b>
            {yours && <em>Your step</em>}
            {locked && <em>🔒 {stageOwners(s.key)}</em>}
          </button>
        );
      })}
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

/** Alerts across the flow this role can open, minus anything already in "Your actions". */
function roleAttention(user) {
  const mine = actionsFor(user).map(a => a.ref);
  return pipelineOverview().attention.filter(it => canOpenAttention(user, it) && !mine.some(r => it.label.startsWith(r)));
}

function AttentionQueue() {
  const { actions } = useApp();
  const { user } = useAuth();
  const items = roleAttention(user);
  if (items.length === 0) return <EmptyState>No other open issues across the flow.</EmptyState>;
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
    <div style={{ padding: '14px 16px 0' }}>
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
    </div>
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

/* ---------- Manager / Supervisor panels ---------- */

const pendingPRs = () => PRS.filter(p => p.status === 'Pending Approval');
const pendingPOs = () => POS.filter(p => p.status === 'Pending Approval' || p.status === 'Pending Review');
const managerPOs = () => POS.filter(p => p.status === 'Pending Approval');

function BudgetByDepartment() {
  const rows = Object.keys(BUDGETS).map(d => {
    const b = budgetAvailable(d);
    const used = b.committed + b.actualSpend;
    return { dept: d, b, pct: b.allocated > 0 ? used / b.allocated * 100 : 0 };
  }).sort((a, c) => c.pct - a.pct);
  return (
    <div style={{ padding: '14px 16px' }}>
      {rows.map(r => (
        <RankBar key={r.dept} label={r.dept} value={Math.min(r.pct, 100)} max={100} wide
          color={r.b.available < 0 ? 'var(--red)' : r.pct > 85 ? 'var(--amber)' : 'var(--green)'}
          display={`${r.pct.toFixed(0)}% · ${r.b.available < 0 ? 'over by ' + money(-r.b.available) : money(r.b.available) + ' left'}`} />
      ))}
      <p style={{ fontSize: 10, color: '#888', margin: '10px 0 0' }}>Committed + actual spend against each cost centre's allocation.</p>
    </div>
  );
}

/* ---------- Warehouse Operator panels ---------- */

function ReceivingQueueList() {
  const { actions } = useApp();
  const q = receivingQueue();
  if (q.length === 0) return <EmptyState>No deliveries are waiting to be received.</EmptyState>;
  return q.map(r => (
    <div key={r.po} className="list-row" style={{ gridTemplateColumns: '1fr 90px 130px 22px' }}
      onClick={() => r.receivable ? actions.showWorkspace('receiving', { recvTab: 'queue', grnDetailRef: null, exceptionDetailRef: null })
        : r.doRef && r.doRef.startsWith('DO-') ? actions.navigateToDOVerify(r.doRef) : actions.showWorkspace('shipments')}>
      <div><div className="row-title">{r.po} · {r.doRef}</div><div className="row-sub">{r.supplier} — {r.receivable ? 'Ready to receive' : r.blockedNote}</div></div>
      <div className="row-sub" style={{ textAlign: 'right' }}>{r.eta}</div>
      <span className={`status ${r.receivable ? 'good' : r.vtone === 'bad' ? 'bad' : 'warn'}`}>{r.receivable ? 'Receivable' : r.verification}</span>
      <Chevron />
    </div>
  ));
}

function PutawayList() {
  const { actions } = useApp();
  const items = putawayQueue();
  if (items.length === 0) return <EmptyState>Nothing is waiting for putaway.</EmptyState>;
  return items.slice(0, 6).map((it, i) => (
    <div key={i} className="list-row" style={{ gridTemplateColumns: '1fr 80px 22px' }} onClick={() => actions.showWorkspace('receiving', { recvTab: 'putaway', grnDetailRef: null, exceptionDetailRef: null })}>
      <div><div className="row-title">{it.product}</div><div className="row-sub">{it.grn} · {it.blocked ? it.blockedNote : it.blockedNote || 'Ready to assign a location'}</div></div>
      <div className="row-sub" style={{ textAlign: 'right' }}>{it.qty} {it.unit}</div>
      <Chevron />
    </div>
  ));
}

function WarehouseOccupancy() {
  return (
    <div style={{ padding: '14px 16px' }}>
      {WH_ZONES.map(z => {
        const st = whBinStats(whZoneBin(z.id));
        const hex = st.tone === 'bad' ? 'var(--red)' : st.tone === 'warn' ? 'var(--amber)' : 'var(--green)';
        return <RankBar key={z.id} label={WH_ZONE_LABELS[z.id]} value={st.pct} max={100} color={hex} display={`${st.pct.toFixed(0)}%`} />;
      })}
      <p style={{ fontSize: 10, color: '#888', margin: '10px 0 0' }}>Bin occupancy against capacity, Warehouse 1.</p>
    </div>
  );
}

/* ---------- Administrator panels ---------- */

function UsersByRole() {
  return ROLES.map(r => {
    const users = USERS.filter(u => u.role === r.name);
    const invited = users.filter(u => u.status !== 'Active').length;
    return (
      <div key={r.name} className="list-row" style={{ gridTemplateColumns: '1fr 70px 80px' }}>
        <div><div className="row-title">{r.name}</div><div className="row-sub">{r.permissions.join(' · ')}</div></div>
        <div className="row-title" style={{ textAlign: 'right' }}>{users.length} user{users.length === 1 ? '' : 's'}</div>
        <span className={`status ${invited ? 'warn' : 'good'}`}>{invited ? `${invited} invited` : 'All active'}</span>
      </div>
    );
  });
}

function ApprovalRulesList() {
  return APPROVAL_RULES.map(r => (
    <div key={r.id} className="list-row" style={{ gridTemplateColumns: '1fr 80px' }}>
      <div><div className="row-title">{r.workflow} · {r.amountRange}</div><div className="row-sub">{r.scope} → {r.approverRole}</div></div>
      <span className={`status ${r.active ? 'good' : 'warn'}`}>{r.active ? 'Active' : 'Inactive'}</span>
    </div>
  ));
}

/* ---------- role configuration ---------- */

const pct = n => (n != null ? n.toFixed(0) + '%' : '—');

const ROLE_VIEWS = {
  PROC: (a) => {
    const disc = openDiscrepancies();
    return {
      eyebrow: 'Procurement', title: 'Procurement overview',
      sub: 'Orders, deliveries and discrepancies you are responsible for moving forward.',
      metrics: [
        { label: 'Open PO value', value: money(openPOValue()), big: true, note: 'Committed, not yet closed/cancelled', ws: 'po', go: () => a.showWorkspace('po') },
        { label: 'POs to confirm / approve', value: pendingPOs().length, valueClass: pendingPOs().length ? 'orange' : '', note: 'Imports to confirm, or over RM15k with a Manager', ws: 'po', go: () => a.showWorkspace('po') },
        { label: 'Overdue shipments', value: overdueShipments().length, valueClass: 'orange', note: 'Past expected arrival', ws: 'shipments', go: () => a.showWorkspace('shipments') },
        { label: 'Open discrepancies', value: disc.open.length, valueClass: 'orange', note: Object.keys(disc.bySeverity).map(k => `${disc.bySeverity[k]} ${k.toLowerCase()}`).join(', ') || 'None open', ws: 'receiving', go: a.goToExceptions },
        { label: 'Stock at risk', value: stockAtRisk().length, note: 'At or below reorder point', ws: 'inventory', go: () => a.showWorkspace('inventory') },
        { label: 'Awaiting receiving', value: receivingQueue().length, note: 'Not yet fully received', ws: 'receiving', go: () => a.showWorkspace('receiving') },
      ],
      rows: [
        [{ kind: 'card', title: 'Committed PO value', sub: 'Open purchase orders, by order date and by supplier', pad: true, body: <PoValueTrend /> }, 'attention'],
        [{ title: 'Inventory health', aside: `${PRODUCTS.length} products tracked`, body: <InventoryHealth /> },
         { title: 'Supplier snapshot', link: { label: 'Full comparison →', ws: 'performance', go: () => a.showWorkspace('performance') }, body: <SupplierSnapshotList /> }],
      ],
    };
  },

  MGR: (a) => {
    const disc = openDiscrepancies();
    const budget = budgetUtilization();
    const prs = pendingPRs();
    return {
      eyebrow: 'Management', title: 'Management overview',
      sub: 'Decisions waiting on you, spend against budget, and the issues that need an owner.',
      metrics: [
        { label: 'Requisitions to approve', value: prs.length, valueClass: prs.length ? 'orange' : '', note: money(prs.reduce((s, p) => s + prTotal(p), 0)) + ' requested', ws: 'pipeline', go: () => a.showWorkspace('pipeline') },
        { label: 'POs to approve', value: managerPOs().length, valueClass: managerPOs().length ? 'orange' : '', note: 'Over RM15,000 (rule AR-04)', ws: 'po', go: () => a.showWorkspace('po') },
        { label: 'Open PO value', value: money(openPOValue()), big: true, note: 'Committed, not yet closed/cancelled', ws: 'po', go: () => a.showWorkspace('po') },
        { label: 'Budget utilization', value: pct(budget.totalPct), big: true, note: 'Committed + actual ÷ allocated' },
        { label: 'Open discrepancies', value: disc.open.length, valueClass: 'orange', note: Object.keys(disc.bySeverity).map(k => `${disc.bySeverity[k]} ${k.toLowerCase()}`).join(', ') || 'None open', ws: 'receiving', go: a.goToExceptions },
        { label: 'Overdue shipments', value: overdueShipments().length, valueClass: 'orange', note: 'Past expected arrival' },
      ],
      rows: [
        [{ kind: 'card', title: 'Budget by cost centre', sub: 'Committed + actual spend against each allocation — check before approving', body: <BudgetByDepartment /> }, 'attention'],
        [{ title: 'Your recent decisions', aside: 'Budget requests & POs', body: <RecentDecisions /> },
         { title: 'Supplier snapshot', link: { label: 'Full comparison →', ws: 'performance', go: () => a.showWorkspace('performance') }, body: <SupplierSnapshotList /> }],
      ],
    };
  },

  WH: (a) => {
    const q = receivingQueue();
    const putaway = putawayQueue();
    const doPending = DELIVERY_ORDERS.filter(d => d.verification !== 'Verified');
    const inbound = SHIPMENTS.filter(s => ['In Transit', 'Expected', 'Delayed', 'Partially Delivered'].includes(s.status));
    const occ = whOverallStats();
    return {
      eyebrow: 'Warehouse operations', title: 'Warehouse overview',
      sub: "Today's inbound deliveries, receiving and putaway work, and the state of Warehouse 1.",
      metrics: [
        { label: 'Awaiting receiving', value: q.length, note: `${q.filter(r => r.receivable).length} ready to receive now`, ws: 'receiving', go: () => a.showWorkspace('receiving') },
        { label: 'DOs to verify', value: doPending.length, valueClass: doPending.length ? 'orange' : '', note: 'Before goods can be received', ws: 'shipments', go: () => a.showWorkspace('shipments', { shipTab: 'dos', shipDetailRef: null, doDetailRef: null, doVerifyRef: null }) },
        { label: 'Putaway pending', value: putaway.length, note: `${putaway.filter(p => p.blocked).length} held for review`, ws: 'receiving', go: () => a.showWorkspace('receiving', { recvTab: 'putaway', grnDetailRef: null, exceptionDetailRef: null }) },
        { label: 'Inbound shipments', value: inbound.length, note: `${overdueShipments().length} overdue`, ws: 'shipments', go: () => a.showWorkspace('shipments') },
        { label: 'Stock at risk', value: stockAtRisk().length, note: 'At or below reorder point', ws: 'inventory', go: () => a.showWorkspace('inventory') },
        { label: 'Warehouse occupancy', value: pct(occ.pct), big: true, note: `${occ.totalItems} item lines in ${WH_ZONES.length} zones`, ws: 'warehouse', go: () => a.showWorkspace('warehouse', { whView: 'table' }) },
      ],
      rows: [
        [{ kind: 'card', title: 'Receiving queue', sub: 'Deliveries expected or arrived, and what is blocking each one', body: <ReceivingQueueList /> }, 'attention'],
        [{ title: 'Putaway', aside: `${putaway.length} line${putaway.length === 1 ? '' : 's'}`, body: <PutawayList /> },
         { title: 'Warehouse occupancy', link: { label: 'Open warehouse →', ws: 'warehouse', go: () => a.showWorkspace('warehouse') }, body: <WarehouseOccupancy /> }],
      ],
    };
  },

  ADM: (a) => {
    const active = USERS.filter(u => u.status === 'Active').length;
    const invited = USERS.length - active;
    const activeRules = APPROVAL_RULES.filter(r => r.active).length;
    const overBudget = Object.keys(BUDGETS).filter(d => budgetAvailable(d).available < 0).length;
    const settings = (tab) => () => a.showWorkspace('settings', { settingsTab: tab });
    return {
      eyebrow: 'Administration', title: 'Administration overview',
      sub: 'Users, roles, approval rules and budgets that keep SupplyTrace configured correctly.',
      metrics: [
        { label: 'Active users', value: active, note: `${USERS.length} accounts in total`, ws: 'settings', go: settings('users') },
        { label: 'Pending invitations', value: invited, valueClass: invited ? 'orange' : '', note: 'Invited, not yet activated', ws: 'settings', go: settings('users') },
        { label: 'Roles', value: ROLES.length, note: 'Access levels configured', ws: 'settings', go: settings('users') },
        { label: 'Active approval rules', value: activeRules, note: `${APPROVAL_RULES.length - activeRules} inactive`, ws: 'settings', go: settings('rules') },
        { label: 'Cost centres', value: Object.keys(BUDGETS).length, valueClass: overBudget ? 'orange' : '', note: overBudget ? `${overBudget} over allocation` : 'All within allocation', ws: 'settings', go: settings('budgets') },
        { label: 'Products catalogued', value: PRODUCTS.length, note: 'Across all suppliers', ws: 'inventory', go: () => a.showWorkspace('inventory') },
      ],
      rows: [
        [{ kind: 'card', title: 'Users by role', sub: 'Each role, what it may do, and who holds it', body: <UsersByRole /> }, 'attention'],
        [{ title: 'Inventory health', aside: `${PRODUCTS.length} products tracked`, body: <InventoryHealth /> },
         { title: 'Approval rules', aside: `${activeRules} active`, body: <ApprovalRulesList /> }],
      ],
    };
  },
};

/* ---------- layout ---------- */

function Panel({ p }) {
  const { user } = useAuth();
  if (p === 'attention') {
    return (
      <section className="subpanel">
        <div className="subpanel-head"><b>Watch list</b><span>{roleAttention(user).length} open issues · others are handling these</span></div>
        <div className="attention"><AttentionQueue /></div>
      </section>
    );
  }
  if (p.kind === 'card') {
    return (
      <section className="pipeline-card">
        <div className="panel-head"><div><div className="panel-title">{p.title}</div><div className="panel-sub">{p.sub}</div></div></div>
        <div style={p.pad ? { padding: '16px 20px' } : undefined}>{p.body}</div>
      </section>
    );
  }
  const link = p.link && canAccess(user, p.link.ws) ? p.link : null;
  return (
    <section className="subpanel">
      <div className="subpanel-head"><b>{p.title}</b><span>{link
        ? <a style={{ color: 'var(--orange)', textDecoration: 'none', cursor: 'pointer' }} onClick={link.go}>{link.label}</a>
        : p.aside}</span></div>
      {p.body}
    </section>
  );
}

export default function Overview() {
  const { actions } = useApp();
  const { user } = useAuth();
  const build = ROLE_VIEWS[roleCode(user)] || ROLE_VIEWS.PROC;
  const view = build(actions);
  const allowed = (ws) => !ws || canAccess(user, ws);
  const firstName = user.name.split(' ')[0];

  return (
    <>
      <PageHead eyebrow={view.eyebrow} title={view.title} sub={`Welcome back, ${firstName}. ${view.sub}`} />
      {ROLE_DUTIES[user.role] && <p className="role-duties"><b>Your role</b> {ROLE_DUTIES[user.role]}</p>}

      <YourActions />

      <section className="metrics metrics-n" style={{ '--n': view.metrics.length }}>
        {view.metrics.map(m => (
          <Metric key={m.label} label={m.label} value={m.value} note={m.note} valueClass={m.valueClass || undefined}
            valueStyle={m.big ? { fontSize: 19 } : undefined}
            onClick={m.go && allowed(m.ws) ? m.go : undefined} />
        ))}
      </section>

      {canAccess(user, 'pipeline') && (
        <section className="pipeline-card" style={{ marginBottom: 18 }}>
          <div className="panel-head"><div><div className="panel-title">Your part of the flow</div><div className="panel-sub">Your steps are highlighted · open a stage to see its records in the pipeline</div></div></div>
          <div style={{ padding: '16px 20px' }}><FlowMiniMap /></div>
        </section>
      )}

      {view.rows.map((row, i) => (
        <div key={i} className="lower-grid" style={i > 0 ? { marginTop: 15 } : undefined}>
          {row.map((p, j) => <Panel key={j} p={p} />)}
        </div>
      ))}
    </>
  );
}
