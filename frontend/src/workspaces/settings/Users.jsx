/* Settings › Users — invite, change role / department, deactivate. Administrators only. */
import { useRef, useState } from 'react';
import { BUDGETS, EXCEPTIONS, POS, ROLES, USERS } from '@shared/data.js';
import { ACCESS_AREAS, CONFIG } from '@shared/settings.js';
import { useApp } from '../../state/AppState.jsx';
import { useAuth } from '../../state/AuthState.jsx';
import { ROLE_CODE, initials } from '../../lib/access.js';
import { changeUserStatus, editUser, invite } from '../../lib/settingsStore.js';
import { ActionDrawer } from '../../components/DetailKit.jsx';
import { actionsFor } from '../../lib/workflow.js';
import { DetailBlock, DetailRow, SectionHead, SettingsDetail, historyFor, useCanEdit } from './kit.jsx';

const DEPTS = () => [...new Set([...Object.keys(BUDGETS), ...USERS.map(u => u.dept), 'Operations', 'Finance'])].sort();
const STATUS_TONE = { Active: 'good', Invited: 'warn', Deactivated: 'bad' };

function roleAreas(role) {
  const code = ROLE_CODE[role];
  return ['Overview', ...ACCESS_AREAS.filter(a => (CONFIG.access[a.key] || []).includes(code)).map(a => a.label)];
}

/** What's on this person's plate right now — so an Admin sees the impact before deactivating them. */
// What this person owns or could act on now — the same to-do list they see on their Overview.
function openWork(u) {
  const third = t => t.replace(/^Your draft request/, 'Draft request').replace(/Returned to you/, 'Returned to them')
    .replace(/assigned to you/, 'assigned to them').replace(/needs your sign-off/, 'needs their sign-off');
  const items = actionsFor(u).map(a => ({ ref: a.ref, text: `${a.verb} — ${third(a.title)}` }));
  const seen = new Set(items.map(i => i.ref));
  EXCEPTIONS.filter(e => e.assignedTo === u.name && e.status !== 'Resolved' && !seen.has(e.ref))
    .forEach(e => items.push({ ref: e.ref, text: `${e.category} — ${e.status}` }));
  POS.filter(p => p.createdBy === u.name && p.status === 'Pending Approval' && !seen.has(p.ref))
    .forEach(p => items.push({ ref: p.ref, text: 'Purchase order — waiting for a Manager' }));
  return items;
}

function UserForm({ initial, onChange, lockRole }) {
  const [f, setF] = useState(initial);
  const set = patch => { const next = { ...f, ...patch }; setF(next); onChange(next); };
  return (
    <>
      {'name' in initial && <div className="field-row"><label>Full name *</label><input value={f.name} autoFocus onChange={e => set({ name: e.target.value })} placeholder="e.g. Nur Aisyah" /></div>}
      {'email' in initial && <div className="field-row"><label>Work email *</label><input type="email" value={f.email} onChange={e => set({ email: e.target.value })} placeholder="name@supplytrace.example" /></div>}
      <div className="field-row"><label>Role *</label>
        <select value={f.role} disabled={!!lockRole} onChange={e => set({ role: e.target.value })}>
          {ROLES.map(r => <option key={r.name} value={r.name}>{r.name}</option>)}
        </select>
        {lockRole && <small className="act-hint">{lockRole}</small>}
        {!lockRole && <small className="act-hint">Can open: {roleAreas(f.role).join(' · ')}</small>}
      </div>
      <div className="field-row"><label>Department *</label>
        <select value={f.dept} onChange={e => set({ dept: e.target.value })}>
          <option value="">Choose…</option>
          {DEPTS().map(d => <option key={d} value={d}>{d}</option>)}
        </select>
        <small className="act-hint">Budget requests they raise are charged to this cost centre.</small>
      </div>
    </>
  );
}

function InviteDrawer() {
  const { user } = useAuth();
  const form = useRef({ name: '', email: '', role: 'Procurement Staff', dept: '' });
  return (
    <ActionDrawer eyebrow="Invite user" title="Invite someone to SupplyTrace" confirm="Send invitation"
      sub="They appear as Invited until they accept; they can’t sign in before then."
      onConfirm={() => invite(user, form.current)}>
      <UserForm initial={form.current} onChange={f => { form.current = f; }} />
    </ActionDrawer>
  );
}

function EditUserDrawer({ u }) {
  const { actions } = useApp();
  const { user } = useAuth();
  const form = useRef({ role: u.role, dept: u.dept });
  const self = user.email === u.email;
  return (
    <ActionDrawer eyebrow="Edit user" title={u.name} sub={u.email} confirm="Save changes"
      onConfirm={() => editUser(user, u.email, form.current)}
      onDone={() => actions.openModal(<UserDetail email={u.email} />)}
      onCancel={() => actions.openModal(<UserDetail email={u.email} />)} cancelLabel="Back">
      <UserForm initial={form.current} onChange={f => { form.current = f; }} lockRole={self ? 'You can’t change your own role — ask another Administrator.' : null} />
    </ActionDrawer>
  );
}

function StatusDrawer({ u, status }) {
  const { actions } = useApp();
  const { user } = useAuth();
  const work = openWork(u);
  const deactivate = status === 'Deactivated';
  const back = () => actions.openModal(<UserDetail email={u.email} />);
  return (
    <ActionDrawer eyebrow={deactivate ? 'Deactivate user' : u.status === 'Invited' ? 'Activate invitation' : 'Reactivate user'} title={u.name} sub={u.email}
      danger={deactivate} confirm={deactivate ? 'Deactivate' : u.status === 'Invited' ? 'Mark accepted & activate' : 'Reactivate'}
      onConfirm={() => changeUserStatus(user, u.email, status)} onDone={back} onCancel={back} cancelLabel="Back">
      <p className={`act-check ${deactivate ? 'warn' : 'good'}`}>
        {deactivate
          ? `${u.name} will be signed out and can’t sign in. Their records and history stay as they are.`
          : u.status === 'Invited' ? `Use this when ${u.name} has accepted the invitation by email. They can sign in straight away.` : `${u.name} can sign in again with the same role.`}
      </p>
      {deactivate && work.length > 0 && (
        <div className="prd-exceptions"><b>{work.length} open item{work.length === 1 ? '' : 's'} — reassign them after deactivating</b>
          {work.map(w => <span key={w.ref}>{w.ref} · {w.text}</span>)}
        </div>
      )}
    </ActionDrawer>
  );
}

export function UserDetail({ email }) {
  const { actions } = useApp();
  const { user } = useAuth();
  const canEdit = useCanEdit('users');
  const u = USERS.find(x => x.email === email);
  if (!u) return <SettingsDetail eyebrow="User" title="Not found" />;
  const work = openWork(u);
  const role = ROLES.find(r => r.name === u.role);
  const self = user.email === u.email;
  const open = node => () => actions.openModal(node);
  const buttons = !canEdit ? [] : [
    { label: 'Edit role & department', primary: true, onClick: open(<EditUserDrawer u={u} />) },
    u.status === 'Invited' && { label: 'Mark invite accepted', onClick: open(<StatusDrawer u={u} status="Active" />) },
    u.status === 'Deactivated' && { label: 'Reactivate', onClick: open(<StatusDrawer u={u} status="Active" />) },
    u.status !== 'Deactivated' && !self && { label: 'Deactivate', danger: true, onClick: open(<StatusDrawer u={u} status="Deactivated" />) },
  ].filter(Boolean);
  return (
    <SettingsDetail eyebrow="User" title={u.name} sub={u.email} buttons={buttons} history={historyFor('users', u.email)}
      rows={[
        ['Status', <span className={`status ${STATUS_TONE[u.status] || ''}`}>{u.status}</span>],
        ['Role', u.role], ['Department', u.dept],
        ['Last active', u.lastActive || '—'],
        u.invitedAt && ['Invited', u.invitedAt],
        self && ['Note', 'This is your account — you can’t change your own role or deactivate yourself.'],
      ]}>
      <DetailBlock title="What this role can open"><p className="set-tags">{roleAreas(u.role).map(a => <span key={a}>{a}</span>)}</p></DetailBlock>
      <DetailBlock title="Responsibilities">{role && <ul className="set-list">{role.permissions.map(p => <li key={p}>{p}</li>)}</ul>}</DetailBlock>
      <DetailBlock title={`Open work (${work.length})`} empty="Nothing assigned or waiting on them.">
        {work.length > 0 && <ul className="set-list">{work.map(w => <li key={w.ref}><b>{w.ref}</b> · {w.text}</li>)}</ul>}
      </DetailBlock>
    </SettingsDetail>
  );
}

export default function UsersSection() {
  const { actions } = useApp();
  const canEdit = useCanEdit('users');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const list = USERS.filter(u => (status === 'all' || u.status === status) && `${u.name} ${u.email} ${u.role} ${u.dept}`.toLowerCase().includes(q.toLowerCase()));
  const counts = s => USERS.filter(u => u.status === s).length;
  return (
    <>
      <SectionHead section="users" title="Users" desc="Who can sign in, their role and their cost centre. Roles decide what each person can open and approve.">
        {canEdit && <button type="button" className="btn primary" onClick={() => actions.openModal(<InviteDrawer />)}>＋ Invite user</button>}
      </SectionHead>
      <section className="set-card flush">
        <div className="set-toolbar">
          <input type="search" placeholder="Search name, email, role…" value={q} onChange={e => setQ(e.target.value)} aria-label="Search users" />
          <div className="grn-toggle" role="group" aria-label="Filter by status">
            {['all', 'Active', 'Invited', 'Deactivated'].map(s => (
              <button key={s} type="button" className={status === s ? 'on' : ''} onClick={() => setStatus(s)}>{s === 'all' ? `All (${USERS.length})` : `${s} (${counts(s)})`}</button>
            ))}
          </div>
        </div>
        {list.length === 0 && <p className="set-empty pad">No users match.</p>}
        {list.map(u => (
          <DetailRow key={u.email} label={`${u.name} details`} className="person" onOpen={() => actions.openModal(<UserDetail email={u.email} />)}>
            <span className="avatar">{initials(u.name)}</span>
            <span className="set-item-main"><b>{u.name}</b><small>{u.email}</small></span>
            <span className="set-item-col">{u.role}<small>{u.dept}</small></span>
            <span className={`status ${STATUS_TONE[u.status] || ''}`}>{u.status}</span>
          </DetailRow>
        ))}
      </section>
    </>
  );
}
