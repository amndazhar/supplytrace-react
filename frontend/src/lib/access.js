/* Demo role-based access, carried over from the multi-page prototype (prototypes/shared/common.js).
   The React app merges several prototype pages into one workspace, so each workspace's list is the
   union of the prototype pages it contains (noted beside each entry).
   This is a front-end demo: there are no passwords and nothing is enforced server-side. */
import { USERS } from '@shared/data.js';

// The four initial roles from SupplyTrace_Technical_Requirements_v2 §5.3. "Requester" and
// "approver" there are permissions held by these roles, not roles of their own.
export const ROLE_CODE = {
  'Administrator': 'ADM',
  'Procurement Staff': 'PROC',
  'Warehouse Operator': 'WH',
  'Manager / Supervisor': 'MGR',
};

export const WORKSPACE_ACCESS = {
  overview: ['PROC', 'WH', 'MGR', 'ADM'],               // dashboard
  pipeline: ['PROC', 'WH', 'MGR'],                      // pipeline + requisitions + budget approvals
  po: ['PROC', 'MGR'],                                  // purchase orders, suppliers
  shipments: ['PROC', 'WH'],                            // shipments + delivery orders
  receiving: ['PROC', 'WH', 'MGR'],                     // receiving, GRNs, putaway, reconciliation, exceptions
  inventory: ['PROC', 'WH', 'ADM'],                     // stock, issues, replenishment, products
  warehouse: ['PROC', 'WH'],                            // warehouse locations
  performance: ['PROC', 'MGR'],                         // performance, supplier performance, reports
  settings: ['ADM'],                                    // users, approval rules, budgets, warehouse setup, integrations
};

/** Users who can sign in to the demo (invited users have not activated yet). */
export const DEMO_USERS = USERS.filter(u => u.status === 'Active');

export function findDemoUser(name) {
  return DEMO_USERS.find(u => u.name === name) || null;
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

/** First workspace this user may open (overview for every role today). */
export function homeWorkspace(user) {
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

export function initials(name) {
  return name.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
}
