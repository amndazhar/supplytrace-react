import { useApp } from '../state/AppState.jsx';

const NAV_ITEMS = [
  { ws: 'overview', icon: '◫', label: 'Overview' },
  { ws: 'pipeline', icon: '⌁', label: 'Procurement Pipeline' },
  { ws: 'po', icon: '▤', label: 'Purchase Orders' },
  { ws: 'shipments', icon: '⇢', label: 'Shipments & Deliveries' },
  { ws: 'receiving', icon: '▦', label: 'Receiving & GRN' },
  { ws: 'inventory', icon: '▥', label: 'Inventory' },
  { ws: 'warehouse', icon: '⌖', label: 'Warehouse' },
  { ws: 'performance', icon: '⌁', label: 'Performance' },
  { sep: true },
  { ws: 'settings', icon: '⚙', label: 'Settings' },
];

export default function Sidebar() {
  const { nav, actions } = useApp();
  return (
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark">S</span> supply<span style={{ color: '#a9a9ad', fontWeight: 450 }}>trace</span></div>
      <div>
        <div className="workspace-label">Workspace</div>
        <nav className="nav" id="sideNav">
          {NAV_ITEMS.map((it, i) => it.sep
            ? <div key={`sep-${i}`} className="nav-sep" />
            : (
              <a key={it.ws} data-ws={it.ws} className={nav.workspace === it.ws ? 'active' : ''} onClick={() => actions.sidebarNavigate(it.ws)}>
                <span className="nav-icon">{it.icon}</span> {it.label}
              </a>
            ))}
        </nav>
      </div>
      <div className="side-bottom">
        SUPPLY CHAIN OPERATIONS
        <div className="user">
          <div className="avatar">AM</div>
          <div><b style={{ display: 'block' }}>Amanda M.</b><span style={{ color: '#888' }}>Administrator</span></div>
        </div>
      </div>
    </aside>
  );
}
