/* Administrator overview. Procurement, Warehouse and Managers don't land here: their Overview is the
   operational flow page (Pipeline.jsx) — flow first, Your actions beside it. The Administrator has no
   pipeline access; their job is configuration, so this page is users, rules, budgets and the catalogue. */
import {
  APPROVAL_RULES, BUDGETS, PRODUCTS, ROLES, USERS, budgetAvailable,
} from '@shared/data.js';
import { useApp } from '../state/AppState.jsx';
import { useAuth } from '../state/AuthState.jsx';
import { canAccess } from '../lib/access.js';
import { Chevron, EmptyState, Metric, PageHead } from '../components/ui.jsx';
import YourActions from '../components/YourActions.jsx';
import { inventoryHealthBuckets, stockAtRisk } from '../lib/metrics.js';
import { ROLE_DUTIES } from '../lib/workflow.js';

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

function adminView(a) {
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
        [{ kind: 'card', title: 'Users by role', sub: 'Each role, what it may do, and who holds it', body: <UsersByRole /> }, 'actions'],
        [{ title: 'Inventory health', aside: `${PRODUCTS.length} products tracked`, body: <InventoryHealth /> },
         { title: 'Approval rules', aside: `${activeRules} active`, body: <ApprovalRulesList /> }],
      ],
    };
  }

function Panel({ p }) {
  const { user } = useAuth();
  if (p === 'actions') return <YourActions />;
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
  const view = adminView(actions);
  const allowed = (ws) => !ws || canAccess(user, ws);
  const firstName = user.name.split(' ')[0];

  return (
    <>
      <PageHead eyebrow={view.eyebrow} title={view.title} sub={`Welcome back, ${firstName}. ${ROLE_DUTIES[user.role] || view.sub}`} />

      <section className="metrics metrics-n" style={{ '--n': view.metrics.length }}>
        {view.metrics.map(m => (
          <Metric key={m.label} label={m.label} value={m.value} note={m.note} valueClass={m.valueClass || undefined}
            valueStyle={m.big ? { fontSize: 19 } : undefined}
            onClick={m.go && allowed(m.ws) ? m.go : undefined} />
        ))}
      </section>

      {view.rows.map((row, i) => (
        <div key={i} className="lower-grid" style={i > 0 ? { marginTop: 15 } : undefined}>
          {row.map((p, j) => <Panel key={j} p={p} />)}
        </div>
      ))}
    </>
  );
}
