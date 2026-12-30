/* Demo role-based access, carried over from the multi-page prototype (prototypes/shared/common.js).
   The React app merges several prototype pages into one workspace, so each workspace's list is the
   union of the prototype pages it contains (noted beside each entry).
   This is a front-end demo: there are no passwords and nothing is enforced server-side. */
import { USERS } from '@shared/data.js';
import { CONFIG } from '@shared/settings.js';

// The four initial roles from SupplyTrace_Technical_Requirements_v2 §5.3. "Requester" and
// "approver" there are permissions held by these roles, not roles of their own.
export const ROLE_CODE = {
  'Administrator': 'ADM',
  'Procurement Staff': 'PROC',
  'Warehouse Operator': 'WH',
  'Manager / Supervisor': 'MGR',
};

/* Page access per role. Overview and the operational flow are fixed; everything else comes from
   Settings › Role access (CONFIG.access), applied by syncAccess() — the objects are mutated in place so
   every importer sees the change. */
export const WORKSPACE_ACCESS = {
  overview: ['PROC', 'WH', 'MGR', 'ADM'],               // dashboard (Admin overview for ADM)
  pipeline: ['PROC', 'WH', 'MGR'],                      // operational overview: flow + Your actions
  po: [], shipments: [], receiving: [], inventory: [], warehouse: [], performance: [],
  settings: ['PROC', 'WH', 'MGR', 'ADM'],               // personal settings for all; organisation sections by role
};

/* Pipeline stages, by who may open their records — derived from the area each stage's records live in.
   A stage a role can't open is still drawn, so the flow stays readable, but it is dimmed and locked. */
export const STAGE_ACCESS = {
  budget_request: [], budget_approval: [], purchase_order: [], shipping: [], receiving: [], replenishment: [], storage: [],
};
const STAGE_AREA = {
  budget_request: 'requests', budget_approval: 'requests', purchase_order: 'po', shipping: 'shipments',
  receiving: 'receiving', replenishment: 'inventory', storage: 'inventory',
};

export function syncAccess() {
  ['po', 'shipments', 'receiving', 'inventory', 'warehouse', 'performance'].forEach(ws => { WORKSPACE_ACCESS[ws] = [...(CONFIG.access[ws] || [])]; });
  Object.keys(STAGE_ACCESS).forEach(k => { STAGE_ACCESS[k] = [...(CONFIG.access[STAGE_AREA[k]] || [])]; });
}
syncAccess();

/** May this role open budget request records? */
export const canOpenRequests = user => (CONFIG.access.requests || []).includes(roleCode(user));

// The steps each role actually works on, highlighted as "Your step".
export const YOUR_STEPS = {
  PROC: ['purchase_order', 'shipping'],
  WH: ['shipping', 'receiving', 'storage'],
  MGR: ['budget_approval'],
};

export function canOpenStage(user, stage) {
  const allowed = STAGE_ACCESS[stage];
  return !allowed || allowed.includes(roleCode(user));
}

export function isYourStep(user, stage) {
  return (YOUR_STEPS[roleCode(user)] || []).includes(stage);
}

const ROLE_SHORT = { PROC: 'Procurement', WH: 'Warehouse', MGR: 'Managers', ADM: 'Administrators' };
/** "Procurement & Managers" — who handles a stage, for the lock message. */
export function stageOwners(stage) {
  const names = (STAGE_ACCESS[stage] || []).map(c => ROLE_SHORT[c]);
  return names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`;
}

/** Users who can sign in to the demo (invited users have not activated yet). */
/** People who can sign in right now (Active accounts — changes in Settings › Users apply immediately). */
export const demoUsers = () => USERS.filter(u => u.status === 'Active');

export function findDemoUser(name) {
  return demoUsers().find(u => u.name === name) || null;
}

export function roleCode(user) {
  return user ? ROLE_CODE[user.role] : null;
}

export function canAccess(user, workspace) {
  const allowed = WORKSPACE_ACCESS[workspace];
  if (!allowed) return true;
  return allowed.includes(roleCode(user));
}

/** Role names that may open a workspace, for the "restricted" message. */
export function workspaceRoles(workspace) {
  return (WORKSPACE_ACCESS[workspace] || []).map(code => Object.keys(ROLE_CODE).find(r => ROLE_CODE[r] === code));
}

/** Where a role lands: the operational flow page for Procurement / Warehouse / Managers, else the first page it may open. */
export function homeWorkspace(user) {
  if (canAccess(user, 'pipeline')) return 'pipeline';
  return Object.keys(WORKSPACE_ACCESS).find(ws => canAccess(user, ws)) || 'overview';
}

/** Workspace an attention/notification item opens, mirroring actions.openAttentionItem. */
export function attentionWorkspace(it) {
  const href = it.href || '';
  if (href.includes('exception') || href.includes('grn-detail')) return 'receiving';
  if (href.includes('do-verification')) return 'shipments';
  if (href.includes('product-detail')) return 'inventory';
  if (href.includes('pr-detail') || href.includes('prFrom')) return 'pipeline';
  if (href.includes('po-detail')) return 'po';
  return null;
}

export function canOpenAttention(user, it) {
  const ws = attentionWorkspace(it);
  return ws === null || canAccess(user, ws);
}

/** Attention items this user can actually open. */
export function roleAttention(user, items) {
  return items.filter(it => canOpenAttention(user, it));
}

export function initials(name) {
  return name.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
}
