/* Settings — Personal (every user) and Organisation (by role, see SECTIONS in shared/settings.js).
   Each section's controls change real behaviour; storage, permissions and history live in lib/settingsStore.js. */
import { useEffect, useRef, useState } from 'react';
import { SECTIONS, canEditSection, canViewSection } from '@shared/settings.js';
import { USERS } from '@shared/data.js';
import { useApp } from '../state/AppState.jsx';
import { useAuth } from '../state/AuthState.jsx';
import { roleCode } from '../lib/access.js';
import { catalogueGaps } from '../lib/catalogue.js';
import { PageHead } from '../components/ui.jsx';
import UsersSection from './settings/Users.jsx';
import AccessSection from './settings/Access.jsx';
import ApprovalsSection from './settings/Approvals.jsx';
import { BudgetsSection, ExceptionsSection } from './settings/Budgets.jsx';
import CatalogueSection from './settings/Catalogue.jsx';
import { HistorySection, WarehouseSection } from './settings/Warehouse.jsx';

const VIEWS = {
  users: UsersSection, access: AccessSection,
  approvals: ApprovalsSection, budgets: BudgetsSection, exceptions: ExceptionsSection, catalogue: CatalogueSection,
  warehouse: WarehouseSection, history: HistorySection,
};

// Older saved tabs → the new sections. Personal settings (account, notifications) live in the header's profile menu.
const LEGACY = { rules: 'approvals', products: 'catalogue' };

export default function Settings() {
  const { nav, actions } = useApp();
  const { user } = useAuth();
  const code = roleCode(user);
  const visible = Object.keys(SECTIONS).filter(k => SECTIONS[k].group === 'Organisation' && canViewSection(code, k));
  const asked = LEGACY[nav.settingsTab] || nav.settingsTab;
  const active = visible.includes(asked) ? asked : visible[0];
  const View = VIEWS[active];
  const badge = { users: USERS.filter(u => u.status === 'Invited').length, catalogue: catalogueGaps().total };
  // On narrow screens the tab row scrolls: keep the open tab in view and fade whichever edge has more tabs.
  const navRef = useRef(null);
  const [edges, setEdges] = useState('');
  useEffect(() => {
    const n = navRef.current; if (!n) return;
    const measure = () => setEdges([n.scrollLeft > 2 && 'fade-l', n.scrollLeft + n.clientWidth < n.scrollWidth - 2 && 'fade-r'].filter(Boolean).join(' '));
    n.querySelector('button.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    measure();
    n.addEventListener('scroll', measure, { passive: true }); window.addEventListener('resize', measure);
    return () => { n.removeEventListener('scroll', measure); window.removeEventListener('resize', measure); };
  }, [active]);
  return (
    <>
      <PageHead eyebrow={code === 'ADM' ? 'Administration' : 'Settings'} title="Settings"
        sub={code === 'ADM' ? 'Users, access, approval rules, budgets, the product catalogue and warehouse setup — changes apply straight away.' : 'The organisation settings your role can see. Your own account and notifications are under your profile picture, top right.'} />
      {!View ? <p className="set-empty">Your role has no organisation settings.</p> : <>
      {/* One row of section tabs under the page title — the app sidebar stays the only sidebar. Hidden when there's just one. */}
      {visible.length > 1 && <nav ref={navRef} className={`set-nav ${edges}`} aria-label="Settings sections">
          <div className="set-nav-set">
            {visible.map(k => (
              <button key={k} type="button" className={k === active ? 'on' : ''} aria-current={k === active ? 'page' : undefined}
                onClick={() => actions.rerender({ settingsTab: k })}>
                {SECTIONS[k].label}
                {!canEditSection(code, k) && SECTIONS[k].group === 'Organisation' && k !== 'history' && <small>View</small>}
                {badge[k] > 0 && canEditSection(code, k) && <em>{badge[k]}</em>}
              </button>
            ))}
          </div>
      </nav>}
      <div className="set-main" id="settingsBody"><View /></div>
      </>}
    </>
  );
}
