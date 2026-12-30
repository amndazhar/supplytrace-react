import { useEffect, useRef, useState } from 'react';
import { EXCEPTIONS, pipelineOverview } from '@shared/data.js';
import { useApp } from '../state/AppState.jsx';
import { useAuth } from '../state/AuthState.jsx';
import { canAccess, canOpenAttention } from '../lib/access.js';
import ProfileMenu from './ProfileMenu.jsx';
import { wantsNotification } from '../lib/settingsStore.js';

export const WS_LABELS = {
  overview: 'Overview', pipeline: 'Overview', po: 'Purchase Orders', shipments: 'Shipments & Deliveries',
  receiving: 'Receiving & GRN', inventory: 'Inventory', warehouse: 'Warehouse', performance: 'Performance', settings: 'Settings',
};

function SystemStatus() {
  const critical = EXCEPTIONS.filter(e => e.severity === 'Critical' && e.status !== 'Resolved').length;
  const ok = critical === 0;
  const label = ok ? 'System operational' : `${critical} critical exception${critical === 1 ? '' : 's'}`;
  return (
    <>
      <span className="top-status-dot" style={{ background: ok ? '#27866b' : '#c34b3f' }} />
      <span style={{ color: ok ? '#26785f' : '#c34b3f' }}>{label}</span>
    </>
  );
}

export default function Topbar() {
  const { nav, actions } = useApp();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const panelRef = useRef(null);
  // Only what this role can open, and only the kinds the user wants (profile menu › Notifications).
  const items = pipelineOverview().attention.filter(it => canOpenAttention(user, it) && wantsNotification(user, it));
  const canSeeExceptions = canAccess(user, 'receiving');
  const count = items.length;

  useEffect(() => {
    if (!open) return;
    const onDoc = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target) && !e.target.closest('.notif-bell-btn')) setOpen(false);
    };
    document.addEventListener('click', onDoc);
    return () => document.removeEventListener('click', onDoc);
  }, [open]);

  return (
    <header className="topbar">
      <div className="crumb" id="crumb">Operations{'\u00a0 / \u00a0'}<strong>{WS_LABELS[nav.workspace]}</strong></div>
      <div className="top-actions">
        {canSeeExceptions
          ? <span className="top-status" style={{ cursor: 'pointer' }} onClick={actions.goToExceptions} title="View exceptions"><SystemStatus /></span>
          : <span className="top-status"><SystemStatus /></span>}
        <div style={{ position: 'relative' }}>
          <button className="gear-btn notif-bell-btn" title="Notifications" onClick={(e) => { e.stopPropagation(); setOpen(o => !o); }}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></svg>
            <span>{count > 0 && <span className="notif-badge">{count > 9 ? '9+' : count}</span>}</span>
          </button>
          {open && (
            <div ref={panelRef} className="notif-panel" style={{ display: 'block' }}>
              <div className="notif-panel-head"><span>Notifications</span><span style={{ fontWeight: 500, color: '#888' }}>{items.length} open</span></div>
              {items.length === 0
                ? <div className="empty-note">You're all caught up.</div>
                : items.slice(0, 12).map((it, i) => (
                  <div key={i} className="issue" style={{ padding: '12px 16px' }} onClick={() => { setOpen(false); actions.openAttentionItem(it); }}>
                    <div className="issue-icon">!</div>
                    <div><b>{it.label}</b><p>{it.sub || ''}</p></div>
                  </div>
                ))}
            </div>
          )}
        </div>
        <ProfileMenu bellCount={count} />
      </div>
    </header>
  );
}
