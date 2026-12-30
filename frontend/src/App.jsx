import { useEffect } from 'react';
import { AppProvider, useApp } from './state/AppState.jsx';
import { AuthProvider, useAuth } from './state/AuthState.jsx';
import { canAccess } from './lib/access.js';
import Login from './components/Login.jsx';
import AccessDenied from './components/AccessDenied.jsx';
import Sidebar from './components/Sidebar.jsx';
import Topbar from './components/Topbar.jsx';
import Overview from './workspaces/Overview.jsx';
import Pipeline from './workspaces/Pipeline.jsx';
import PurchaseOrders from './workspaces/PurchaseOrders.jsx';
import Shipments from './workspaces/Shipments.jsx';
import Receiving from './workspaces/Receiving.jsx';
import Inventory from './workspaces/Inventory.jsx';
import Warehouse from './workspaces/Warehouse.jsx';
import Performance from './workspaces/Performance.jsx';
import Settings from './workspaces/Settings.jsx';

const WORKSPACES = {
  overview: Overview, pipeline: Pipeline, po: PurchaseOrders, shipments: Shipments, receiving: Receiving,
  inventory: Inventory, warehouse: Warehouse, performance: Performance, settings: Settings,
};

function DrawerHost() {
  const { drawer, drawerModal, actions } = useApp();
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e) => { if (e.key === 'Escape') actions.closeDrawer(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [drawer, actions]);
  if (!drawer) return <div id="drawerHost" />;
  return (
    <div id="drawerHost">
      <div className={`drawer-overlay${drawerModal ? ' modal' : ''}`} onClick={(e) => { if (e.target === e.currentTarget) actions.closeDrawer(); }}>
        <div className={`drawer-panel${drawerModal ? ' modal' : ''}`} role={drawerModal ? 'dialog' : undefined} aria-modal={drawerModal || undefined}>{drawer}</div>
      </div>
    </div>
  );
}

function ToastHost() {
  const { toasts } = useApp();
  return <div className="toast-host" id="toastHost">{toasts.map(t => <div key={t.id} className="toast">{t.msg}</div>)}</div>;
}

function Shell() {
  const { nav, actions } = useApp();
  // Settings changed in another tab → redraw with them.
  useEffect(() => {
    const h = () => actions.rerender();
    window.addEventListener('supplytrace-settings', h);
    return () => window.removeEventListener('supplytrace-settings', h);
  }, [actions]);
  const { user } = useAuth();
  const asked = WORKSPACES[nav.workspace] ? nav.workspace : 'overview';
  // Procurement, Warehouse and Managers have one Overview: the operational flow page.
  const ws = asked === 'overview' && canAccess(user, 'pipeline') ? 'pipeline' : asked;
  const Workspace = WORKSPACES[ws];
  return (
    <>
      <div className="app">
        <Sidebar />
        <main>
          <Topbar />
          <div className="content" id="appContent">
            {canAccess(user, ws) ? <Workspace key={nav.renderKey} /> : <AccessDenied key={nav.renderKey} workspace={ws} />}
          </div>
        </main>
      </div>
      <DrawerHost />
      <ToastHost />
    </>
  );
}

function SignedInApp() {
  const { user } = useAuth();
  if (!user) return <Login />;
  // Keyed by user so switching user starts from a fresh navigation state.
  return <AppProvider key={user.name}><Shell /></AppProvider>;
}

export default function App() {
  return <AuthProvider><SignedInApp /></AuthProvider>;
}
