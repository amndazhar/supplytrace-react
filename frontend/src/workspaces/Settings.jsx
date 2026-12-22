import { APPROVAL_RULES, BUDGETS, USERS, budgetAvailable, money } from '@shared/data.js';
import { useApp } from '../state/AppState.jsx';
import { Issue, PageHead, TabRow } from '../components/ui.jsx';
import { WH_ZONES } from '../lib/warehouse.js';

function SettingsBody({ tab }) {
  if (tab === 'users') return <div className="attention">{USERS.map(u => <Issue key={u.name} icon="◫" title={u.name} sub={`${u.role} · ${u.dept} · ${u.status}`} />)}</div>;
  if (tab === 'rules') return <div className="attention">{APPROVAL_RULES.map((r, i) => <Issue key={i} icon="▤" title={`${r.workflow} — ${r.amountRange}`} sub={`${r.scope} · approver: ${r.approverRole}`} />)}</div>;
  if (tab === 'budgets') return <div className="attention">{Object.keys(BUDGETS).map(d => { const b = budgetAvailable(d); return <Issue key={d} icon="⌁" title={d} sub={`Allocated ${money(b.allocated)} · Available ${money(b.available)}`} />; })}</div>;
  if (tab === 'warehouse') return <div className="attention">{WH_ZONES.map(z => <Issue key={z.id} icon="⌖" title={`Zone ${z.id}`} sub={`${z.bins.length} bin(s) configured`} />)}</div>;
  return (
    <div className="attention">
      <Issue icon="⇢" title="Supplier document portal" sub="Not yet connected" />
      <Issue icon="▦" title="Accounting export" sub="Not yet connected" />
    </div>
  );
}

export default function Settings() {
  const { nav, actions } = useApp();
  return (
    <>
      <PageHead eyebrow="Administration" title="Settings" sub="Users, approval rules, budgets, warehouse setup and integrations." />
      <TabRow
        tabs={[{ key: 'users', label: 'Users & Roles' }, { key: 'rules', label: 'Approval Rules' }, { key: 'budgets', label: 'Budget Settings' }, { key: 'warehouse', label: 'Warehouse Setup' }, { key: 'integrations', label: 'Integrations' }]}
        active={nav.settingsTab} onSelect={k => actions.rerender({ settingsTab: k })} />
      <section className="subpanel" id="settingsBody"><SettingsBody tab={nav.settingsTab} /></section>
    </>
  );
}
