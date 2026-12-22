import { useEffect } from 'react';
import { AppProvider, useApp } from './state/AppState.jsx';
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
  const { drawer, actions } = useApp();
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e) => { if (e.key === 'Escape') actions.closeDrawer(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [drawer, actions]);
  if (!drawer) return <div id="drawerHost" />;
  return (
    <div id="drawerHost">
      <div className="drawer-overlay" onClick={(e) => { if (e.target === e.currentTarget) actions.closeDrawer(); }}>
        <div className="drawer-panel">{drawer}</div>
      </div>
    </div>
  );
}

function ToastHost() {
  const { toasts } = useApp();
  return <div className="toast-host" id="toastHost">{toasts.map(t => <div key={t.id} className="toast">{t.msg}</div>)}</div>;
}

function Shell() {
  const { nav } = useApp();
  const Workspace = WORKSPACES[nav.workspace] || Overview;
  return (
    <>
      <div className="app">
        <Sidebar />
        <main>
          <Topbar />
          <div className="content" id="appContent">
            <Workspace key={nav.renderKey} />
          </div>
        </main>
      </div>
      <DrawerHost />
      <ToastHost />
    </>
  );
}

export default function App() {
  return <AppProvider><Shell /></AppProvider>;
}
