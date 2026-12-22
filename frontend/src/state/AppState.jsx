import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

/* Mirrors the prototype's navigation model:
   - one state object holding every workspace's tab / detail ref (the prototype's module globals)
   - a navHistory stack so every detail page's "Back" returns to wherever the user came from
   - the snapshot is persisted to sessionStorage so a browser refresh restores the same view
   Every "showWorkspace"/re-render in the prototype replaced #appContent's innerHTML; here that is
   a renderKey bump, which remounts the active workspace (resetting its local UI state the same way). */

const NAV_STORAGE_KEY = 'supplytrace_complete_nav_state';

const SNAPSHOT_KEYS = [
  'workspace', 'pipelinePRDetailRef',
  'poTab', 'poFilter', 'poDetailRef', 'poSupplierDetailName',
  'shipTab', 'shipDetailRef', 'doDetailRef', 'doVerifyRef', 'doVerifyLines',
  'recvTab', 'grnDetailRef', 'exceptionDetailRef',
  'invTab', 'productDetailRef',
  'whView', 'whTrackPO',
  'settingsTab',
];

const INITIAL_NAV = {
  workspace: 'overview',
  pipelinePRDetailRef: null,
  poTab: 'list', poFilter: 'All', poDetailRef: null, poSupplierDetailName: null,
  shipTab: 'shipments', shipDetailRef: null, doDetailRef: null, doVerifyRef: null, doVerifyLines: null,
  recvTab: 'queue', grnDetailRef: null, exceptionDetailRef: null,
  invTab: 'stock', productDetailRef: null,
  whView: '3d', whTrackPO: null, // Warehouse page: '3d' order journey or 'table'
  settingsTab: 'users',
  // Session-only state (not part of the Back/refresh snapshot, same as the prototype)
  pipelineScope: 'all',
  pipelineOpenStage: null,
  perfTab: 'suppliers',
  renderKey: 0,
};

function captureSnapshot(nav) {
  const s = {};
  SNAPSHOT_KEYS.forEach(k => { s[k] = nav[k]; });
  return s;
}
function applySnapshot(nav, s) {
  const next = { ...nav };
  SNAPSHOT_KEYS.forEach(k => {
    if (k === 'settingsTab') { if (s.settingsTab) next.settingsTab = s.settingsTab; return; }
    if (k === 'whView') { next.whView = s.whView === 'table' ? 'table' : '3d'; return; }
    next[k] = s[k] === undefined ? null : s[k];
  });
  return next;
}
function loadPersisted() {
  try {
    const raw = sessionStorage.getItem(NAV_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
}

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [nav, setNav] = useState(() => {
    const boot = loadPersisted();
    return boot ? applySnapshot(INITIAL_NAV, boot) : INITIAL_NAV;
  });
  const navRef = useRef(nav);
  const historyRef = useRef([]);
  const highlightRef = useRef(null);

  const [toasts, setToasts] = useState([]);
  const [drawer, setDrawer] = useState(null);

  useEffect(() => {
    try { sessionStorage.setItem(NAV_STORAGE_KEY, JSON.stringify(captureSnapshot(nav))); } catch (e) {}
  }, [nav]);

  const showToast = useCallback((msg) => {
    const id = Math.random().toString(36).slice(2);
    setToasts(t => [...t, { id, msg }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 2600);
  }, []);

  const actions = useMemo(() => {
    const commit = (next) => { navRef.current = next; setNav(next); };
    const cur = () => navRef.current;
    // Change state without remounting the workspace (partial DOM updates in the prototype).
    const update = (patch) => commit({ ...cur(), ...patch });
    // Re-render the current workspace from scratch.
    const rerender = (patch = {}) => commit({ ...cur(), ...patch, renderKey: cur().renderKey + 1 });
    const showWorkspace = (key, patch = {}) => commit({ ...cur(), ...patch, workspace: key, renderKey: cur().renderKey + 1 });
    const pushNavHistory = () => historyRef.current.push(captureSnapshot(cur()));

    const a = {
      update, rerender, showWorkspace,
      sidebarNavigate(key) { historyRef.current.length = 0; showWorkspace(key); },
      goBack() {
        if (historyRef.current.length === 0) { showWorkspace('overview'); return; }
        const s = historyRef.current.pop();
        const restored = applySnapshot(cur(), s);
        commit({ ...restored, renderKey: cur().renderKey + 1 });
      },
      goToExceptions() { showWorkspace('receiving', { recvTab: 'exceptions', grnDetailRef: null, exceptionDetailRef: null }); },
      goToBudgets() { showWorkspace('settings', { settingsTab: 'budgets' }); },

      navigateToPO(ref) { pushNavHistory(); showWorkspace('po', { poDetailRef: ref }); },
      navigateToPR(ref) { pushNavHistory(); showWorkspace('pipeline', { pipelinePRDetailRef: ref }); },
      navigateToSupplierPO(name) { pushNavHistory(); showWorkspace('po', { poTab: 'suppliers', poSupplierDetailName: name }); },
      navigateToShipment(ref) { pushNavHistory(); showWorkspace('shipments', { shipTab: 'shipments', shipDetailRef: ref, doDetailRef: null, doVerifyRef: null }); },
      navigateToDO(ref) { pushNavHistory(); showWorkspace('shipments', { shipTab: 'dos', doDetailRef: ref, shipDetailRef: null, doVerifyRef: null }); },
      navigateToDOVerify(ref) { pushNavHistory(); showWorkspace('shipments', { shipTab: 'dos', doVerifyRef: ref, doVerifyLines: null, shipDetailRef: null, doDetailRef: null }); },
      navigateToDOVerifyLine(doRef, idx) { highlightRef.current = idx; a.navigateToDOVerify(doRef); },
      navigateToGRN(ref) { pushNavHistory(); showWorkspace('receiving', { recvTab: 'grns', grnDetailRef: ref, exceptionDetailRef: null }); },
      navigateToException(ref) { pushNavHistory(); showWorkspace('receiving', { recvTab: 'exceptions', exceptionDetailRef: ref, grnDetailRef: null }); },
      navigateToProduct(sku) { pushNavHistory(); showWorkspace('inventory', { invTab: 'stock', productDetailRef: sku }); },
      navigateToWarehouseJourney(poRef) { pushNavHistory(); showWorkspace('warehouse', { whView: '3d', whTrackPO: poRef }); },
      navigateToPipelineStage(key) { pushNavHistory(); showWorkspace('pipeline', { pipelinePRDetailRef: null, pipelineOpenStage: key }); },

      // Attention items carry legacy page hrefs (e.g. "exception-detail.html?ref=EX-1"); route them in-app.
      openAttentionItem(it) {
        if (it.href.includes('exception')) return a.navigateToException(it.href.split('ref=')[1]);
        if (it.href.includes('do-verification')) return a.navigateToDOVerify(it.href.split('ref=')[1]);
        if (it.href.includes('grn-detail')) return a.navigateToGRN(it.href.split('ref=')[1]);
        if (it.href.includes('product-detail')) return a.navigateToProduct(it.href.split('sku=')[1]);
        showToast(`Opening ${it.label}...`);
      },

      openDrawer(node) { setDrawer(node); },
      closeDrawer() { setDrawer(null); },
      showToast,
    };
    return a;
  }, [showToast]);

  const value = { nav, actions, toasts, drawer, highlightRef };
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  return useContext(AppContext);
}
