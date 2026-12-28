import { Boxes, ClipboardList, LayoutDashboard, LogOut, PackageCheck, Settings, TrendingUp, Truck, Warehouse, Workflow } from 'lucide-react';
import { useApp } from '../state/AppState.jsx';
import { useAuth } from '../state/AuthState.jsx';
import { canAccess, initials } from '../lib/access.js';
import { actionsFor } from '../lib/workflow.js';

const NAV_ITEMS = [
  { ws: 'overview', icon: LayoutDashboard, label: 'Overview' },
  { ws: 'pipeline', icon: Workflow, label: 'Procurement Pipeline' },
  { ws: 'po', icon: ClipboardList, label: 'Purchase Orders' },
  { ws: 'shipments', icon: Truck, label: 'Shipments & Deliveries' },
  { ws: 'receiving', icon: PackageCheck, label: 'Receiving & GRN' },
  { ws: 'inventory', icon: Boxes, label: 'Inventory' },
  { ws: 'warehouse', icon: Warehouse, label: 'Warehouse' },
  { ws: 'performance', icon: TrendingUp, label: 'Performance' },
  { sep: true },
  { ws: 'settings', icon: Settings, label: 'Settings' },
];

export default function Sidebar() {
  const { nav, actions } = useApp();
  const { user, signOut } = useAuth();
  // Only the pages this role may open; drop the separator when nothing follows it.
  const items = NAV_ITEMS.filter(it => it.sep || canAccess(user, it.ws));
  const visible = items.filter((it, i) => !it.sep || (i > 0 && i < items.length - 1));
  const todo = actionsFor(user).length; // recomputed on every navigation/re-render, so it drops as you act
  return (
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark">S</span> supply<span style={{ color: '#a9a9ad', fontWeight: 450 }}>trace</span></div>
      <div>
        <div className="workspace-label">Workspace</div>
        <nav className="nav" id="sideNav">
          {visible.map((it, i) => it.sep
            ? <div key={`sep-${i}`} className="nav-sep" />
            : (
              <a key={it.ws} data-ws={it.ws} className={nav.workspace === it.ws ? 'active' : ''} onClick={() => actions.sidebarNavigate(it.ws)}>
                <span className="nav-icon"><it.icon size={16} strokeWidth={1.8} aria-hidden="true" /></span> {it.label}
                {it.ws === 'overview' && todo > 0 && <span className="nav-badge" title={`${todo} action${todo === 1 ? '' : 's'} waiting on you`} aria-label={`${todo} actions waiting on you`}>{todo}</span>}
              </a>
            ))}
        </nav>
      </div>
      <div className="side-bottom">
        SUPPLY CHAIN OPERATIONS
        <div className="user">
          <div className="avatar">{initials(user.name)}</div>
          <div style={{ minWidth: 0, flex: 1 }}><b style={{ display: 'block' }}>{user.name}</b><span style={{ color: '#888' }}>{user.role}</span></div>
          <button className="side-signout" onClick={signOut} title="Sign out" aria-label="Sign out"><LogOut size={15} aria-hidden="true" /></button>
        </div>      </div>
    </aside>
  );
}
