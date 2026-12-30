import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

/* Mirrors the prototype's navigation model:
   - one state object holding every workspace's tab / detail ref (the prototype's module globals)
   - a navHistory stack so every detail page's "Back" returns to wherever the user came from
   - the snapshot is persisted to sessionStorage so a browser refresh restores the same view
   Every "showWorkspace"/re-render in the prototype replaced #appContent's innerHTML; here that is
   a renderKey bump, which remounts the active workspace (resetting its local UI state the same way). */

const NAV_STORAGE_KEY = 'supplytrace_complete_nav_state';

const HISTORY_STORAGE_KEY = 'supplytrace_complete_nav_history';

const SNAPSHOT_KEYS = [
  'workspace', 'pipelinePRDetailRef', 'pipelineScope', 'pipelineOpenStage',
  'poTab', 'poFilter', 'poDetailRef', 'poSupplierDetailName',
  'shipTab', 'shipDetailRef', 'doDetailRef', 'doVerifyRef', 'doVerifyLines',
  'recvTab', 'grnDetailRef', 'exceptionDetailRef', 'recvSessionRef', 'recvSessionLines',
  'invTab', 'productDetailRef',
  'whView', 'whTrackPO',
  'settingsTab',
];

const INITIAL_NAV = {
  workspace: 'overview',
  pipelinePRDetailRef: null,
  poTab: 'list', poFilter: 'All', poDetailRef: null, poSupplierDetailName: null,
  shipTab: 'shipments', shipDetailRef: null, doDetailRef: null, doVerifyRef: null, doVerifyLines: null,
  recvTab: 'queue', grnDetailRef: null, exceptionDetailRef: null, recvSessionRef: null, recvSessionLines: null,
  invTab: 'stock', productDetailRef: null,
  whView: '3d', whTrackPO: null, // Warehouse page: '3d' order journey or 'table'
  settingsTab: 'users',
  // Pipeline: supplier focus + which stage's details are open (kept so Back returns to the same view)
  pipelineScope: 'all',
  pipelineOpenStage: null,
  // Session-only state (not part of the Back/refresh snapshot, same as the prototype)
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
    if (k === 'pipelineScope') { next.pipelineScope = s.pipelineScope || 'all'; return; }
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
// The Back stack is persisted too, so a refresh (or dev hot-reload) doesn't strand Back on the Overview.
function loadHistory() {
  try {
    const raw = sessionStorage.getItem(HISTORY_STORAGE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch (e) { return []; }
}
function saveHistory(list) {
  try { sessionStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(list.slice(-30))); } catch (e) {}
}
// Where Back goes when there is no history: the list/landing view of the current page, not the Overview.
const PARENT_OF_DETAIL = {
  pipeline: { pipelinePRDetailRef: null },
  po: { poDetailRef: null, poSupplierDetailName: null },
  shipments: { shipDetailRef: null, doDetailRef: null, doVerifyRef: null, doVerifyLines: null },
  receiving: { grnDetailRef: null, exceptionDetailRef: null, recvSessionRef: null, recvSessionLines: null },
  inventory: { productDetailRef: null },
};
function parentPatch(nav) {
  const p = PARENT_OF_DETAIL[nav.workspace];
  return p && Object.keys(p).some(k => nav[k] != null) ? p : null;
}

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [nav, setNav] = useState(() => {
    const boot = loadPersisted();
    return boot ? applySnapshot(INITIAL_NAV, boot) : INITIAL_NAV;
  });
  const navRef = useRef(nav);
  const historyRef = useRef(null);
  if (historyRef.current === null) historyRef.current = loadHistory();
  const highlightRef = useRef(null);

  const [toasts, setToasts] = useState([]);
  const [drawer, setDrawer] = useState(null);
  const [drawerModal, setDrawerModal] = useState(false);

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
    const pushNavHistory = () => { historyRef.current.push(captureSnapshot(cur())); saveHistory(historyRef.current); };

    const a = {
      update, rerender, showWorkspace,
      // The sidebar always opens a page's main view, not whichever record was open there last.
      sidebarNavigate(key) { historyRef.current.length = 0; saveHistory(historyRef.current); showWorkspace(key, PARENT_OF_DETAIL[key] || {}); },
      goBack() {
        if (historyRef.current.length === 0) {
          const parent = parentPatch(cur());
          if (parent) rerender(parent); else showWorkspace('overview');
          return;
        }
        const s = historyRef.current.pop();
        saveHistory(historyRef.current);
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
      navigateToGRN(ref) { pushNavHistory(); showWorkspace('receiving', { recvTab: 'grns', grnDetailRef: ref, exceptionDetailRef: null, recvSessionRef: null, recvSessionLines: null }); },
      // Warehouse Operator's scan & count session for a delivery that has arrived with a verified DO.
      navigateToReceivingSession(doRef) { pushNavHistory(); showWorkspace('receiving', { recvTab: 'queue', recvSessionRef: doRef, recvSessionLines: null, grnDetailRef: null, exceptionDetailRef: null }); },
      navigateToException(ref) { pushNavHistory(); showWorkspace('receiving', { recvTab: 'exceptions', exceptionDetailRef: ref, grnDetailRef: null, recvSessionRef: null }); },
      navigateToProduct(sku) { pushNavHistory(); showWorkspace('inventory', { invTab: 'stock', productDetailRef: sku }); },
      navigateToWarehouseJourney(poRef) { pushNavHistory(); showWorkspace('warehouse', { whView: '3d', whTrackPO: poRef }); },
      navigateToPipelineStage(key) { pushNavHistory(); showWorkspace('pipeline', { pipelinePRDetailRef: null, pipelineOpenStage: key === 'delivery_order' ? 'shipping' : key }); },

      // Attention items carry legacy page hrefs (e.g. "exception-detail.html?ref=EX-1"); route them in-app.
      openAttentionItem(it) {
        if (it.href.includes('exception')) return a.navigateToException(it.href.split('ref=')[1]);
        if (it.href.includes('do-verification')) return a.navigateToDOVerify(it.href.split('ref=')[1]);
        if (it.href.includes('grn-detail')) return a.navigateToGRN(it.href.split('ref=')[1]);
        if (it.href.includes('product-detail')) return a.navigateToProduct(it.href.split('sku=')[1]);
        showToast(`Opening ${it.label}...`);
      },

      openDrawer(node) { setDrawerModal(false); setDrawer(node); },
      // Same content contract as a drawer, shown as a centred dialog (Settings details and forms).
      openModal(node) { setDrawerModal(true); setDrawer(node); },
      closeDrawer() { setDrawer(null); },
      showToast,
    };
    return a;
  }, [showToast]);

  const value = { nav, actions, toasts, drawer, drawerModal, highlightRef };
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  return useContext(AppContext);
}
