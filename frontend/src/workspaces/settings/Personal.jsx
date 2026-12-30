/* Personal settings — every signed-in user, for their own account only.
   Opened from the profile menu in the header (components/ProfileMenu.jsx) as a popup with two tabs. */
import { useState } from 'react';
import { ROLES, pipelineOverview } from '@shared/data.js';
import { useApp } from '../../state/AppState.jsx';
import { useAuth } from '../../state/AuthState.jsx';
import { canAccess, canOpenAttention, roleCode } from '../../lib/access.js';
import { ACCESS_AREAS, CONFIG } from '@shared/settings.js';
import { NOTIFY_TYPES, getPrefs, setPrefs, wantsNotification } from '../../lib/settingsStore.js';
import { DrawerHead } from '../../components/ui.jsx';
import { SettingRow, Toggle } from './kit.jsx';

export const PERSONAL_TABS = [['account', 'My account'], ['notifications', 'Notifications']];

export function PersonalModal({ tab = 'account' }) {
  const { user } = useAuth();
  const [t, setT] = useState(tab);
  return (
    <>
      <DrawerHead eyebrow="Your settings" title={user.name} sub={user.email} />
      <div className="drawer-body set-personal">
        <nav className="set-nav set-nav-modal" aria-label="Your settings">
          <div className="set-nav-set">
            {PERSONAL_TABS.map(([k, label]) => (
              <button key={k} type="button" className={k === t ? 'on' : ''} aria-current={k === t ? 'page' : undefined} onClick={() => setT(k)}>{label}</button>
            ))}
          </div>
        </nav>
        {t === 'account' ? <AccountSection /> : <NotificationsSection />}
        <p className="set-note">Only affects you · saved on this browser.</p>
      </div>
    </>
  );
}

function AccountSection() {
  const { actions } = useApp();
  const { user, signOut } = useAuth();
  const [prefs, setP] = useState(() => getPrefs(user));
  const role = ROLES.find(r => r.name === user.role);
  const code = roleCode(user);
  const areas = ACCESS_AREAS.filter(a => (CONFIG.access[a.key] || []).includes(code));
  const toggleStay = on => {
    const r = setPrefs(user, { staySignedIn: on });
    if (!r.ok) return actions.showToast(r.error);
    setP(getPrefs(user));
    actions.showToast(on ? 'You’ll stay signed in on this browser until you sign out.' : 'You’ll be signed out when you close this tab.');
  };
  return (
    <>
      <section className="set-card">
        <dl className="prd-rows">
          <div><dt>Role</dt><dd>{user.role}</dd></div>
          <div><dt>Department</dt><dd>{user.dept}</dd></div>
          <div><dt>Can open</dt><dd>{['Overview', ...areas.map(a => a.label), 'Settings'].join(' · ')}</dd></div>
          <div><dt>Responsibilities</dt><dd>{role ? role.permissions.join(' · ') : '—'}</dd></div>
        </dl>
        <p className="set-note">Your name, role and department are managed by an Administrator{canAccess(user, 'settings') && code === 'ADM' ? ' (Settings › Users)' : ''}.</p>
      </section>
      <section className="set-card">
        <h3>Sign-in</h3>
        <SettingRow label="Stay signed in on this browser" help="Keeps you signed in after you close the tab. Turn off on shared computers.">
          <Toggle checked={prefs.staySignedIn} onChange={toggleStay} label="Stay signed in on this browser" />
        </SettingRow>
        <SettingRow label="Sign out" help="Ends your session on this browser now.">
          <button type="button" className="btn" onClick={() => { actions.closeDrawer(); signOut(); }}>Sign out</button>
        </SettingRow>
      </section>
    </>
  );
}

function NotificationsSection() {
  const { actions } = useApp();
  const { user } = useAuth();
  const [prefs, setP] = useState(() => getPrefs(user));
  const all = pipelineOverview().attention.filter(it => canOpenAttention(user, it));
  const types = NOTIFY_TYPES.filter(t => all.some(it => it.type === t.key) || canSeeType(user, t.key));
  const count = all.filter(it => wantsNotification(user, it)).length;
  const save = patch => {
    const r = setPrefs(user, patch);
    if (!r.ok) return actions.showToast(r.error);
    setP(getPrefs(user));
    actions.showToast('Notification preferences saved.');
    actions.update({}); // refresh the bell count without remounting the page
  };
  return (
    <>
      <p className="set-intro">Choose what appears in the bell at the top of every page. Only items your role can open are ever shown.</p>
      <section className="set-card">
        <div className="set-summary"><b>{count}</b> of {all.length} open item{all.length === 1 ? '' : 's'} currently show in your bell.</div>
        {types.map(t => {
          const n = all.filter(it => it.type === t.key).length;
          return (
            <SettingRow key={t.key} label={t.label} help={`${t.hint} · ${n} open now`}>
              <Toggle checked={prefs.notify[t.key] !== false} onChange={on => save({ notify: { ...prefs.notify, [t.key]: on } })} label={t.label} />
            </SettingRow>
          );
        })}
        {types.some(t => t.key === 'Exception') && (
          <SettingRow label="Which exceptions" help="Limit exception alerts to the serious ones.">
            <select value={prefs.exceptionLevel} disabled={prefs.notify.Exception === false} onChange={e => save({ exceptionLevel: e.target.value })} aria-label="Which exceptions">
              <option value="all">All severities</option>
              <option value="high">High & Critical only</option>
            </select>
          </SettingRow>
        )}
        {types.length === 0 && <p className="set-empty">Your role has no operational alerts — nothing will appear in your bell.</p>}
      </section>
    </>
  );
}

// A type with nothing open today still gets a switch if the role could receive it.
function canSeeType(user, type) {
  const ws = { 'Exception': 'receiving', 'DO Verification': 'shipments', 'GRN Exception': 'receiving', 'Replenishment': 'inventory' }[type];
  return canAccess(user, ws);
}
