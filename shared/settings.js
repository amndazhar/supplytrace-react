/* Organisation settings: the rules SupplyTrace runs on.
   Pure data + validation, so the frontend store (and later a backend API) apply the same checks.
   `CONFIG` is the live copy the workflow reads (shared/data.js, frontend/src/lib/*); `DEFAULTS` never changes. */

export const SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];

// Areas in the role-access matrix → which pages / flow stages each one opens.
export const ACCESS_AREAS = [
  { key: 'requests', label: 'Budget requests & approvals', note: 'Budget request and approval stages, request records' },
  { key: 'po', label: 'Purchase orders', note: 'Purchase Orders page and the PO stage' },
  { key: 'shipments', label: 'Shipments & deliveries', note: 'Shipments, delivery orders and DO checks' },
  { key: 'receiving', label: 'Receiving & GRN', note: 'Receiving, GRNs, putaway, reconciliation and exceptions' },
  { key: 'inventory', label: 'Inventory', note: 'Stock, issues, replenishment and the storage stages' },
  { key: 'warehouse', label: 'Warehouse', note: 'Warehouse locations and the 3D order journey' },
  { key: 'performance', label: 'Performance', note: 'Supplier performance and reports' },
];
export const ACCESS_ROLES = ['PROC', 'WH', 'MGR', 'ADM'];

/** Cells that can't be switched off — each one is a step only that role performs. */
export const REQUIRED_ACCESS = {
  'MGR:requests': 'Managers approve, return or reject budget requests',
  'MGR:po': 'Managers approve purchase orders over the self-approval limit',
  'MGR:receiving': 'Managers assign exceptions and sign off resolutions',
  'PROC:requests': 'Procurement raises purchase orders from approved requests',
  'PROC:po': 'Procurement issues and confirms purchase orders',
  'PROC:receiving': 'Procurement investigates and resolves exceptions',
  'WH:shipments': 'Warehouse checks delivery orders at the dock',
  'WH:receiving': 'Warehouse scans, counts and puts away received goods',
};
/** Cells that can't be switched on. */
export const BLOCKED_ACCESS = {
  'ADM:requests': 'Budget requests open from the operational overview, which Administrators don’t use',
};

export const DEFAULTS = Object.freeze({
  approvals: {
    poSelfApproveLimit: 15000,      // AR-03 / AR-04
    procurementSelfApprove: true,   // AR-03 on/off — off sends every PO to a Manager
    secondApprovalActive: true,     // AR-02
    secondApprovalOver: 25000,      // AR-02 threshold (Procurement-department requests)
  },
  budgets: {
    allocations: { 'Facilities': 9000, 'Warehouse Ops': 15000, 'IT': 6000, 'Procurement': 40000 },
    overBudget: 'override',         // 'override' (Manager gives a reason) | 'block'
  },
  exceptions: { signoff: ['High', 'Critical'] },
  warehouse: {
    capacity: { 'WH1-A-03': 800, 'WH1-B-02': 500, 'WH1-C-01': 1600, 'WH1-D-04': 300, 'WH1-E-01': 100, 'WH1-QUAR-01': 200 },
    warnPct: 85,
  },
  access: {
    requests: ['PROC', 'MGR'], po: ['PROC', 'MGR'], shipments: ['PROC', 'WH'], receiving: ['PROC', 'WH', 'MGR'],
    inventory: ['PROC', 'WH'], warehouse: ['PROC', 'WH'], performance: ['PROC', 'MGR'],
  },
});

const clone = v => JSON.parse(JSON.stringify(v));
export const CONFIG = clone(DEFAULTS);

/** Replace a section of the live config (already validated). */
export function setConfigSection(section, value) {
  CONFIG[section] = clone(value);
}
export function resetConfig() {
  Object.keys(DEFAULTS).forEach(k => { CONFIG[k] = clone(DEFAULTS[k]); });
}

/* Who may see / change each Settings section. 'self' = every signed-in user, for their own account. */
export const SECTIONS = {
  account:       { group: 'Personal', label: 'My account', view: 'all', edit: 'self' },
  notifications: { group: 'Personal', label: 'Notifications', view: 'all', edit: 'self' },
  users:         { group: 'Organisation', label: 'Users', view: ['ADM'], edit: ['ADM'] },
  access:        { group: 'Organisation', label: 'Role access', view: ['ADM'], edit: ['ADM'] },
  approvals:     { group: 'Organisation', label: 'Approval rules', view: ['ADM', 'MGR'], edit: ['ADM'] },
  budgets:       { group: 'Organisation', label: 'Budgets', view: ['ADM', 'MGR'], edit: ['ADM'] },
  exceptions:    { group: 'Organisation', label: 'Exception policy', view: ['ADM', 'MGR'], edit: ['ADM'] },
  catalogue:     { group: 'Organisation', label: 'Product catalogue', view: ['ADM', 'PROC'], edit: ['ADM', 'PROC'] },
  warehouse:     { group: 'Organisation', label: 'Warehouse setup', view: ['ADM', 'WH'], edit: ['ADM'] },
  history:       { group: 'Organisation', label: 'Change history', view: ['ADM'], edit: [] },
};
export const canViewSection = (code, key) => { const s = SECTIONS[key]; return !!s && (s.view === 'all' || s.view.includes(code)); };
export const canEditSection = (code, key) => { const s = SECTIONS[key]; return !!s && (s.edit === 'self' || s.edit.includes(code)); };

const isMoney = n => typeof n === 'number' && isFinite(n) && n >= 0;

/** { ok, errors: { field: message } } */
export function validate(section, v) {
  const errors = {};
  if (section === 'approvals') {
    if (!isMoney(v.poSelfApproveLimit) || v.poSelfApproveLimit < 100) errors.poSelfApproveLimit = 'Enter an amount of at least RM100.';
    if (v.poSelfApproveLimit > 1000000) errors.poSelfApproveLimit = 'Keep the limit at or below RM1,000,000.';
    if (v.secondApprovalActive && (!isMoney(v.secondApprovalOver) || v.secondApprovalOver < 1000)) errors.secondApprovalOver = 'Enter an amount of at least RM1,000.';
  }
  if (section === 'budgets') {
    Object.entries(v.allocations || {}).forEach(([d, n]) => { if (!isMoney(n)) errors['alloc:' + d] = 'Enter an amount of RM0 or more.'; });
    if (!['override', 'block'].includes(v.overBudget)) errors.overBudget = 'Choose a policy.';
  }
  if (section === 'exceptions') {
    if (!Array.isArray(v.signoff) || !v.signoff.length) errors.signoff = 'Keep at least one severity that needs Manager sign-off.';
    else if (v.signoff.some(s => !SEVERITIES.includes(s))) errors.signoff = 'Unknown severity.';
  }
  if (section === 'warehouse') {
    Object.entries(v.capacity || {}).forEach(([b, n]) => { if (!Number.isInteger(n) || n < 1 || n > 100000) errors['cap:' + b] = 'Whole number from 1 to 100,000.'; });
    if (!Number.isInteger(v.warnPct) || v.warnPct < 50 || v.warnPct > 100) errors.warnPct = 'Between 50% and 100%.';
  }
  if (section === 'access') {
    ACCESS_AREAS.forEach(a => {
      const roles = v[a.key] || [];
      Object.keys(REQUIRED_ACCESS).forEach(cell => { const [r, k] = cell.split(':'); if (k === a.key && !roles.includes(r)) errors[cell] = REQUIRED_ACCESS[cell]; });
      Object.keys(BLOCKED_ACCESS).forEach(cell => { const [r, k] = cell.split(':'); if (k === a.key && roles.includes(r)) errors[cell] = BLOCKED_ACCESS[cell]; });
    });
  }
  return { ok: Object.keys(errors).length === 0, errors };
}
