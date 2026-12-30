/* Settings persistence — the only place settings are read from or written to storage.
   Storage is this browser (localStorage) for now; to move to the database, replace read()/write()
   with API calls. Every write goes through a permission check and the shared validators, is applied to
   the live app (CONFIG, access, users, catalogue), and is recorded in the audit log.
   All functions return { ok, error?, errors?, next? } like the workflow actions. */
import {
  PRODUCTS, USERS, addProduct, findProduct, mapSupplierSku, inviteUser, setUserStatus, syncFromConfig, updateProduct, updateUser,
} from '@shared/data.js';
import { CONFIG, DEFAULTS, canEditSection, resetConfig, setConfigSection, validate } from '@shared/settings.js';
import { roleCode, syncAccess } from './access.js';
import { rebuildBins } from './warehouse.js';

const KEY = 'supplytrace_settings_v1';
const REMEMBER_KEY = 'supplytrace_remember_user';
const ORG_SECTIONS = ['approvals', 'budgets', 'exceptions', 'warehouse', 'access'];
const empty = () => ({ version: 1, sections: {}, users: { patches: {}, added: [] }, products: { patches: {}, added: [], mappings: [] }, prefs: {}, audit: [] });

let state = empty();
let seed = null; // the original users/products, so a patch can be undone

function read() {
  try { const raw = localStorage.getItem(KEY); return raw ? { ...empty(), ...JSON.parse(raw) } : empty(); } catch (e) { return empty(); }
}
function write() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch (e) { return false; }
}
const fail = error => ({ ok: false, error });
const stamp = () => new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const clone = v => JSON.parse(JSON.stringify(v));

function audit(user, section, summary, before, after, target) {
  state.audit.unshift({ at: stamp(), by: user.name, role: user.role, section, summary, before, after, target });
  state.audit = state.audit.slice(0, 200);
}

/** Apply everything saved on top of the seed data. Safe to run again (patches are absolute values). */
function applyAll() {
  if (!seed) seed = { users: clone(USERS), products: PRODUCTS.map(p => clone({ sku: p.sku, reorderPoint: p.reorderPoint, safetyStock: p.safetyStock, leadTimeDays: p.leadTimeDays, status: p.status, mappings: p.mappings })) };
  resetConfig();
  ORG_SECTIONS.forEach(k => { if (state.sections[k]) setConfigSection(k, { ...clone(DEFAULTS[k]), ...state.sections[k] }); });
  syncFromConfig();
  syncAccess();
  // users: restore the seed, then re-add / re-patch
  USERS.length = 0; seed.users.forEach(u => USERS.push(clone(u)));
  state.users.added.forEach(u => { if (!USERS.some(x => x.email === u.email)) USERS.push(clone(u)); });
  Object.entries(state.users.patches).forEach(([email, patch]) => { const u = USERS.find(x => x.email === email); if (u) Object.assign(u, patch); });
  // catalogue
  seed.products.forEach(s => { const p = findProduct(s.sku); if (p) Object.assign(p, clone(s)); });
  for (let i = PRODUCTS.length - 1; i >= 0; i--) if (PRODUCTS[i].addedAt && !state.products.added.some(a => a.sku === PRODUCTS[i].sku)) PRODUCTS.splice(i, 1);
  state.products.added.forEach(p => { if (!findProduct(p.sku)) PRODUCTS.push(clone(p)); });
  Object.entries(state.products.patches).forEach(([sku, patch]) => { const p = findProduct(sku); if (p) Object.assign(p, patch); });
  state.products.mappings.forEach(m => { const p = findProduct(m.sku); if (p && !(p.mappings || []).some(x => x.supplier === m.supplier && x.supplierSku === m.supplierSku)) (p.mappings = p.mappings || []).push({ supplier: m.supplier, supplierSku: m.supplierSku }); });
  rebuildBins();
}

/** Load saved settings before the first render. Other tabs pick up changes through the storage event. */
export function boot() {
  state = read();
  applyAll();
  window.addEventListener('storage', e => {
    if (e.key !== KEY) return;
    state = read(); applyAll();
    window.dispatchEvent(new Event('supplytrace-settings'));
  });
}

function persist(user, section, summary, before, after, target) {
  audit(user, section, summary, before, after, target);
  if (!write()) return fail('Couldn’t save — this browser’s storage is full or blocked.');
  return { ok: true };
}
const guard = (user, section) => (!user ? fail('Sign in first.') : canEditSection(roleCode(user), section) ? null : fail('You don’t have permission to change this setting.'));

/* ---------- organisation sections (approvals, budgets, exceptions, warehouse, access) ---------- */

export function saveSection(user, section, value, summary) {
  const denied = guard(user, section); if (denied) return denied;
  const v = validate(section, value);
  if (!v.ok) return { ok: false, error: 'Fix the highlighted fields.', errors: v.errors };
  const before = clone(CONFIG[section]);
  if (JSON.stringify(before) === JSON.stringify(value)) return { ok: true, next: 'No changes to save.' };
  state.sections[section] = clone(value);
  applyAll();
  const r = persist(user, section, summary || 'Updated', before, clone(value));
  return r.ok ? { ok: true, next: 'Settings saved — they apply straight away.' } : r;
}

export function resetSection(user, section) {
  const denied = guard(user, section); if (denied) return denied;
  const before = clone(CONFIG[section]);
  delete state.sections[section];
  applyAll();
  const r = persist(user, section, 'Reset to defaults', before, clone(DEFAULTS[section]));
  return r.ok ? { ok: true, next: 'Back to the default settings.' } : r;
}

/* ---------- users ---------- */

const userPatch = u => { state.users.patches[u.email] = { role: u.role, dept: u.dept, status: u.status }; };

export function invite(user, form) {
  const denied = guard(user, 'users'); if (denied) return denied;
  const r = inviteUser(form); if (!r.ok) return r;
  state.users.added.push(clone(r.user));
  const p = persist(user, 'users', `Invited ${r.user.name} as ${r.user.role}`, null, { email: r.user.email, role: r.user.role, dept: r.user.dept }, r.user.email);
  return p.ok ? r : p;
}
export function editUser(user, email, changes) {
  const denied = guard(user, 'users'); if (denied) return denied;
  const r = updateUser(user, email, changes); if (!r.ok) return r;
  const u = USERS.find(x => x.email === email); userPatch(u);
  const p = persist(user, 'users', `Updated ${u.name}`, r.before, { role: u.role, dept: u.dept }, email);
  return p.ok ? r : p;
}
export function changeUserStatus(user, email, status) {
  const denied = guard(user, 'users'); if (denied) return denied;
  const r = setUserStatus(user, email, status); if (!r.ok) return r;
  const u = USERS.find(x => x.email === email); userPatch(u);
  if (status === 'Deactivated') { try { if (localStorage.getItem(REMEMBER_KEY) === u.name) localStorage.removeItem(REMEMBER_KEY); } catch (e) {} }
  const p = persist(user, 'users', `${status === 'Deactivated' ? 'Deactivated' : r.before.status === 'Invited' ? 'Activated' : 'Reactivated'} ${u.name}`, r.before, { status }, email);
  return p.ok ? r : p;
}

/* ---------- product catalogue ---------- */

export function editProduct(user, sku, patch) {
  const denied = guard(user, 'catalogue'); if (denied) return denied;
  const r = updateProduct(sku, patch); if (!r.ok) return r;
  const p = findProduct(sku);
  const saved = { reorderPoint: p.reorderPoint, safetyStock: p.safetyStock, leadTimeDays: p.leadTimeDays, status: p.status };
  const added = state.products.added.find(a => a.sku === sku);
  if (added) Object.assign(added, saved); else state.products.patches[sku] = saved;
  const s = persist(user, 'catalogue', `Updated ${p.name}`, r.before, saved, sku);
  return s.ok ? r : s;
}
export function addToCatalogue(user, form) {
  const denied = guard(user, 'catalogue'); if (denied) return denied;
  const r = addProduct(form); if (!r.ok) return r;
  state.products.added.push(clone(r.product));
  const s = persist(user, 'catalogue', `Added ${r.product.name} (${r.product.sku})`, null, { sku: r.product.sku }, r.product.sku);
  return s.ok ? r : s;
}
export function mapSku(user, sku, supplier, supplierSku) {
  const denied = guard(user, 'catalogue'); if (denied) return denied;
  const r = mapSupplierSku(sku, supplier, supplierSku); if (!r.ok) return r;
  state.products.mappings.push({ sku, supplier, supplierSku: supplierSku.trim() });
  const s = persist(user, 'catalogue', `Mapped ${supplierSku.trim()} → ${findProduct(sku).name}`, null, { sku, supplier, supplierSku }, sku);
  return s.ok ? r : s;
}

/* ---------- personal preferences ---------- */

export const NOTIFY_TYPES = [
  { key: 'Exception', label: 'Exceptions', hint: 'Delivery discrepancies being investigated' },
  { key: 'DO Verification', label: 'Delivery order checks', hint: 'DOs waiting to be verified' },
  { key: 'GRN Exception', label: 'Goods-receipt issues', hint: 'GRN lines held for review' },
  { key: 'Replenishment', label: 'Replenishment', hint: 'Products recommended for reorder' },
];
const DEFAULT_PREFS = { notify: Object.fromEntries(NOTIFY_TYPES.map(t => [t.key, true])), exceptionLevel: 'all', staySignedIn: false };

export function getPrefs(user) {
  const saved = (user && state.prefs[user.email]) || {};
  return { ...DEFAULT_PREFS, ...saved, notify: { ...DEFAULT_PREFS.notify, ...(saved.notify || {}) } };
}
export function setPrefs(user, patch) {
  if (!user) return fail('Sign in first.');
  if (patch.exceptionLevel && !['all', 'high'].includes(patch.exceptionLevel)) return fail('Unknown option.');
  const next = { ...getPrefs(user), ...patch };
  state.prefs[user.email] = next;
  if ('staySignedIn' in patch) { try { if (patch.staySignedIn) localStorage.setItem(REMEMBER_KEY, user.name); else localStorage.removeItem(REMEMBER_KEY); } catch (e) {} }
  if (!write()) return fail('Couldn’t save — this browser’s storage is full or blocked.');
  return { ok: true, next: 'Preferences saved.' };
}
/** The remembered user name, if "Stay signed in" is on. */
export function rememberedUser() { try { return localStorage.getItem(REMEMBER_KEY); } catch (e) { return null; } }
export function forgetUser() { try { localStorage.removeItem(REMEMBER_KEY); } catch (e) {} }

/** Should this attention item show in the user's bell? */
export function wantsNotification(user, item) {
  const p = getPrefs(user);
  if (p.notify[item.type] === false) return false;
  if (item.type === 'Exception' && p.exceptionLevel === 'high' && !['High', 'Critical'].includes(item.severity)) return false;
  return true;
}

/* ---------- history ---------- */

export const auditLog = (filter = {}) => state.audit.filter(a => (!filter.section || a.section === filter.section) && (!filter.target || a.target === filter.target));
export const lastChange = section => state.audit.find(a => a.section === section) || null;
export const isCustomised = section => !!state.sections[section];
