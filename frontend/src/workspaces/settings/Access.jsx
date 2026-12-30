/* Settings › Role access — which areas each role can open. Administrators only.
   Cells a workflow step depends on are locked on; removing access asks for confirmation. */
import { ROLES, USERS } from '@shared/data.js';
import { ACCESS_AREAS, ACCESS_ROLES, BLOCKED_ACCESS, CONFIG, REQUIRED_ACCESS } from '@shared/settings.js';
import { useApp } from '../../state/AppState.jsx';
import { useAuth } from '../../state/AuthState.jsx';
import { ROLE_CODE } from '../../lib/access.js';
import { saveSection } from '../../lib/settingsStore.js';
import { ActionDrawer } from '../../components/DetailKit.jsx';
import { DetailBlock, SaveBar, SectionHead, SettingsDetail, historyFor, useCanEdit, useSectionForm } from './kit.jsx';

const ROLE_NAME = Object.fromEntries(Object.entries(ROLE_CODE).map(([n, c]) => [c, n]));
const SHORT = { PROC: 'Procurement', WH: 'Warehouse', MGR: 'Manager', ADM: 'Admin' };

function diff(before, after) {
  const added = [], removed = [];
  ACCESS_AREAS.forEach(a => ACCESS_ROLES.forEach(r => {
    const was = (before[a.key] || []).includes(r), now = (after[a.key] || []).includes(r);
    if (!was && now) added.push(`${SHORT[r]} → ${a.label}`);
    if (was && !now) removed.push(`${SHORT[r]} → ${a.label}`);
  }));
  return { added, removed };
}
const summarise = (b, a) => { const d = diff(b, a); return [d.added.length && `Granted ${d.added.join(', ')}`, d.removed.length && `Removed ${d.removed.join(', ')}`].filter(Boolean).join(' · ') || 'Updated'; };

function RoleDetail({ code }) {
  const name = ROLE_NAME[code];
  const role = ROLES.find(r => r.name === name);
  const people = USERS.filter(u => u.role === name);
  return (
    <SettingsDetail eyebrow="Role" title={name} sub={`${people.filter(u => u.status === 'Active').length} active user${people.length === 1 ? '' : 's'}`}
      rows={[['Always opens', code === 'ADM' ? 'Admin overview · Settings' : 'Overview (operational flow) · Settings']]}>
      <DetailBlock title="Responsibilities">{role && <ul className="set-list">{role.permissions.map(p => <li key={p}>{p}</li>)}</ul>}</DetailBlock>
      <DetailBlock title="Area access">
        <ul className="set-list">
          {ACCESS_AREAS.map(a => {
            const on = (CONFIG.access[a.key] || []).includes(code);
            const lock = REQUIRED_ACCESS[`${code}:${a.key}`] || BLOCKED_ACCESS[`${code}:${a.key}`];
            return <li key={a.key}><span className={`status ${on ? 'good' : ''}`}>{on ? 'Can open' : 'No access'}</span> <b>{a.label}</b>{lock && <small className="set-why"> · locked — {lock}</small>}</li>;
          })}
        </ul>
      </DetailBlock>
      <DetailBlock title={`People (${people.length})`} empty="Nobody holds this role.">
        {people.length > 0 && <ul className="set-list">{people.map(u => <li key={u.email}><b>{u.name}</b> · {u.dept} · {u.status}</li>)}</ul>}
      </DetailBlock>
      <DetailBlock title="Change history">
        <ol className="set-history">{historyFor('access').filter(h => h.summary.includes(SHORT[code])).slice(0, 6).map((h, i) => <li key={i}><b>{h.summary}</b><small>{h.by} · {h.at}</small></li>)}</ol>
      </DetailBlock>
    </SettingsDetail>
  );
}

function ConfirmRemove({ draft, removed }) {
  const { user } = useAuth();
  return (
    <ActionDrawer eyebrow="Remove access" title={`Remove ${removed.length} permission${removed.length === 1 ? '' : 's'}?`} danger confirm="Remove access & save"
      sub="People with these roles lose these pages straight away; links to them are hidden."
      onConfirm={() => saveSection(user, 'access', draft, summarise(CONFIG.access, draft))}>
      <ul className="set-list">{removed.map(r => <li key={r}>{r}</li>)}</ul>
    </ActionDrawer>
  );
}

export default function AccessSection() {
  const { actions } = useApp();
  const canEdit = useCanEdit('access');
  const form = useSectionForm('access', summarise);
  const flip = (area, code) => form.set(d => {
    const roles = d[area] || [];
    return { [area]: roles.includes(code) ? roles.filter(r => r !== code) : [...roles, code] };
  });
  const save = () => {
    const { removed } = diff(CONFIG.access, form.draft);
    if (removed.length) return actions.openModal(<ConfirmRemove draft={form.draft} removed={removed} />);
    form.save();
  };
  return (
    <>
      <SectionHead section="access" resettable title="Role access" desc="Which areas each role can open. Overview and Settings are always available; locked cells are steps only that role performs." />
      <section className="set-card flush">
        <div className="table-scroll">
          <table className="data-table set-matrix">
            <thead>
              <tr><th>Area</th>{ACCESS_ROLES.map(c => (
                <th key={c} className="c"><button type="button" className="link-btn" onClick={() => actions.openModal(<RoleDetail code={c} />)} title={`${ROLE_NAME[c]} details`}>{SHORT[c]}</button></th>
              ))}</tr>
            </thead>
            <tbody>
              {ACCESS_AREAS.map(a => (
                <tr key={a.key} className="no-open">
                  <td><b>{a.label}</b><small className="grn-sku">{a.note}</small></td>
                  {ACCESS_ROLES.map(c => {
                    const cell = `${c}:${a.key}`;
                    const on = (form.draft[a.key] || []).includes(c);
                    const lock = REQUIRED_ACCESS[cell] || BLOCKED_ACCESS[cell];
                    const changed = on !== (CONFIG.access[a.key] || []).includes(c);
                    return (
                      <td key={c} className={`c${changed ? ' changed' : ''}`}>
                        <label className={`set-check${lock ? ' locked' : ''}`} title={lock || `${on ? 'Remove' : 'Give'} ${ROLE_NAME[c]} access to ${a.label}`}>
                          <input type="checkbox" checked={on} disabled={!canEdit || !!lock} onChange={() => flip(a.key, c)} aria-label={`${ROLE_NAME[c]} — ${a.label}`} />
                          {lock && <span className="set-lock-ico" aria-hidden="true">🔒</span>}
                        </label>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="set-note pad">🔒 Locked cells keep the order flow working — hover one to see why. Click a role to see its responsibilities and people.</p>
      </section>
      <SaveBar form={{ ...form, save }} canEdit={canEdit} />
    </>
  );
}
