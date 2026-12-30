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
import { catalogueGaps } from '../lib/catalogue.js';
import { ROLE_DUTIES } from '../lib/workflow.js';

/** Catalogue gaps the Administrator can fix — items seen on DOs / GRNs with no product, unmapped supplier SKUs. */
function CatalogueGaps() {
  const { actions } = useApp();
  const g = catalogueGaps();
  const open = () => actions.showWorkspace('settings', { settingsTab: 'products' });
  if (!g.total) return <EmptyState>Every received item is in the catalogue and mapped to its supplier.</EmptyState>;
  return [
    ...g.uncatalogued.map(x => ({ key: x.name, tag: 'Not in catalogue', tone: 'bad', title: x.name, sub: `${x.supplier} · ${x.refs.join(', ')}` })),
    ...g.unmapped.map(x => ({ key: x.supplierSku, tag: 'Not mapped', tone: 'warn', title: `${x.supplierSku} · ${x.desc}`, sub: `${x.supplier} · ${x.ref}` })),
    ...g.incomplete.map(x => ({ key: x.product.sku, tag: 'Incomplete', tone: 'warn', title: x.product.name, sub: `Missing ${x.missing.join(', ')}` })),
  ].slice(0, 6).map(r => (
    <div key={r.key} className="list-row" style={{ gridTemplateColumns: '1fr 120px 22px' }} onClick={open}>
      <div><div className="row-title">{r.title}</div><div className="row-sub">{r.sub}</div></div>
      <span className={`status ${r.tone}`} style={{ justifySelf: 'end' }}>{r.tag}</span>
      <Chevron />
    </div>
  ));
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
    const gaps = catalogueGaps();
    return {
      eyebrow: 'Administration', title: 'Administration overview',
      sub: 'Users, roles, approval rules and budgets that keep SupplyTrace configured correctly.',
      metrics: [
        { label: 'Active users', value: active, note: `${USERS.length} accounts in total`, ws: 'settings', go: settings('users') },
        { label: 'Pending invitations', value: invited, valueClass: invited ? 'orange' : '', note: 'Invited, not yet activated', ws: 'settings', go: settings('users') },
        { label: 'Roles', value: ROLES.length, note: 'Access levels configured', ws: 'settings', go: settings('users') },
        { label: 'Active approval rules', value: activeRules, note: `${APPROVAL_RULES.length - activeRules} inactive`, ws: 'settings', go: settings('rules') },
        { label: 'Cost centres', value: Object.keys(BUDGETS).length, valueClass: overBudget ? 'orange' : '', note: overBudget ? `${overBudget} over allocation` : 'All within allocation', ws: 'settings', go: settings('budgets') },
        { label: 'Products catalogued', value: PRODUCTS.length, valueClass: gaps.total ? 'orange' : '', note: gaps.total ? `${gaps.total} catalogue gap${gaps.total === 1 ? '' : 's'} to fix` : 'All received items catalogued', ws: 'settings', go: settings('products') },
      ],
      rows: [
        [{ kind: 'card', title: 'Users by role', sub: 'Each role, what it may do, and who holds it', body: <UsersByRole /> }, 'actions'],
        [{ title: 'Catalogue gaps', link: { label: 'Open catalogue →', ws: 'settings', go: settings('products') }, body: <CatalogueGaps /> },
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
