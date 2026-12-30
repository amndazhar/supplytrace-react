/* The avatar in the header: who you are, your own settings (account, notifications) and sign out.
   Organisation settings stay on the Settings page; personal ones open here as a popup. */
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../state/AppState.jsx';
import { useAuth } from '../state/AuthState.jsx';
import { initials } from '../lib/access.js';
import { PersonalModal } from '../workspaces/settings/Personal.jsx';

export default function ProfileMenu({ bellCount }) {
  const { actions } = useApp();
  const { user, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);
  const button = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = e => { if (wrap.current && !wrap.current.contains(e.target)) setOpen(false); };
    const onKey = e => { if (e.key === 'Escape') { setOpen(false); button.current?.focus(); } };
    document.addEventListener('click', onDoc);
    document.addEventListener('keydown', onKey);
    wrap.current?.querySelector('[role=menuitem]')?.focus();
    return () => { document.removeEventListener('click', onDoc); document.removeEventListener('keydown', onKey); };
  }, [open]);

  // Arrow keys move between menu items.
  const onMenuKey = e => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const items = [...wrap.current.querySelectorAll('[role=menuitem]')];
    const i = items.indexOf(document.activeElement);
    items[(i + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length]?.focus();
  };
  const go = fn => () => { setOpen(false); fn(); };

  return (
    <div className="profile" ref={wrap}>
      <button ref={button} type="button" className="profile-btn" aria-haspopup="menu" aria-expanded={open}
        aria-label={`Your profile and settings — ${user.name}`} title={`${user.name} · ${user.role}`} onClick={() => setOpen(o => !o)}>
        <span className="avatar">{initials(user.name)}</span>
      </button>
      {open && (
        <div className="profile-menu" role="menu" aria-label="Your profile" onKeyDown={onMenuKey}>
          <div className="profile-who">
            <span className="avatar">{initials(user.name)}</span>
            <div><b>{user.name}</b><small>{user.role} · {user.dept}</small><small>{user.email}</small></div>
          </div>
          <button type="button" role="menuitem" onClick={go(() => actions.openModal(<PersonalModal tab="account" />))}>
            <Icon d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" />My account
          </button>
          <button type="button" role="menuitem" onClick={go(() => actions.openModal(<PersonalModal tab="notifications" />))}>
            <Icon d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0" />Notifications
            {bellCount > 0 && <em>{bellCount > 9 ? '9+' : bellCount}</em>}
          </button>
          <div className="profile-sep" />
          <button type="button" role="menuitem" className="danger" onClick={go(signOut)}>
            <Icon d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />Sign out
          </button>
        </div>
      )}
    </div>
  );
}

function Icon({ d }) {
  return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
}
