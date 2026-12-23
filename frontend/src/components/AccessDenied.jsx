import { ShieldAlert } from 'lucide-react';
import { useApp } from '../state/AppState.jsx';
import { useAuth } from '../state/AuthState.jsx';
import { homeWorkspace, workspaceRoles } from '../lib/access.js';
import { WS_LABELS } from './Topbar.jsx';

/* Shown when a link leads somewhere the current role can't open (the sidebar already hides it). */
export default function AccessDenied({ workspace }) {
  const { actions } = useApp();
  const { user } = useAuth();
  const roles = workspaceRoles(workspace);
  return (
    <section className="access-denied">
      <div className="access-denied-icon"><ShieldAlert size={22} aria-hidden="true" /></div>
      <h2>{WS_LABELS[workspace] || 'This page'} isn't available for {user.role}</h2>
      <p>It's restricted to {roles.length ? roles.join(', ') : 'a different role'}. Sign in with one of those roles to see it.</p>
      <button className="btn" onClick={() => actions.sidebarNavigate(homeWorkspace(user))}>Back to {WS_LABELS[homeWorkspace(user)]}</button>
    </section>
  );
}
