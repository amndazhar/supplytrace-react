import { money } from '@shared/data.js';
import { useApp } from '../state/AppState.jsx';

export function Status({ tone, style, children }) {
  return <span className={`status ${tone || ''}`} style={style}>{children}</span>;
}

export function EmptyState({ children }) {
  return <div className="empty-note">{children}</div>;
}

export function TabRow({ tabs, active, onSelect }) {
  return (
    <div className="tab-row">
      {tabs.map(t => (
        <button key={t.key} className={`tab-btn ${t.key === active ? 'active' : ''}`} onClick={() => onSelect(t.key)}>{t.label}</button>
      ))}
    </div>
  );
}

export function RankBar({ label, value, display, max, color, money: isMoney, wide }) {
  const pct = max > 0 ? (value / max * 100) : 0;
  return (
    <div className="rank-row">
      <span className="rank-label">{label}</span>
      <div className="rank-track"><div className="rank-fill" style={{ width: `${pct}%`, background: color || 'var(--orange)' }} /></div>
      <span className="rank-val" style={isMoney || wide ? { width: 'auto', whiteSpace: 'nowrap' } : undefined}>{isMoney ? money(value) : (display ?? value)}</span>
    </div>
  );
}

export function PageHead({ eyebrow, title, sub, children }) {
  return (
    <div className="page-head">
      <div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p className="sub">{sub}</p></div>
      {children}
    </div>
  );
}

/* Detail page header: round back button + eyebrow/title/sub, status on the right. */
export function DetailHead({ backLabel, eyebrow, title, sub, children }) {
  const { actions } = useApp();
  return (
    <div className="page-head">
      <div className="hdr-row">
        <button className="hdr-back" onClick={actions.goBack} aria-label={backLabel} title={backLabel}>‹</button>
        <div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1>{sub != null && <p className="sub">{sub}</p>}</div>
      </div>
      {children}
    </div>
  );
}

export function Metric({ label, value, note, valueClass, valueStyle, onClick }) {
  return (
    <div className={`metric${onClick ? ' clickable' : ''}`} onClick={onClick}>
      <div className="metric-top">{label}</div>
      <div className={`metric-value${valueClass ? ' ' + valueClass : ''}`} style={valueStyle}>{value}</div>
      {note != null && <div className="metric-note">{note}</div>}
    </div>
  );
}

export function Issue({ icon = '!', title, sub, onClick, style, children }) {
  return (
    <div className="issue" style={onClick ? style : { cursor: 'default', ...style }} onClick={onClick}>
      <div className="issue-icon">{icon}</div>
      <div style={children ? { flex: 1 } : undefined}><b>{title}</b>{sub != null && <p>{sub}</p>}{children}</div>
    </div>
  );
}

export function ActivityList({ activity }) {
  return (
    <div className="attention">
      {activity.slice().reverse().map((a, i) => <Issue key={i} icon="◫" title={a.e} sub={a.t} />)}
    </div>
  );
}

export const Chevron = () => <span style={{ color: '#aaa' }}>›</span>;

export function DrawerHead({ eyebrow, title, sub }) {
  const { actions } = useApp();
  return (
    <div className="drawer-head">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h3 style={{ margin: '0 0 4px', fontSize: 18, letterSpacing: '-.02em' }}>{title}</h3>
        {sub && <p style={{ margin: 0, fontSize: 11, color: '#888' }}>{sub}</p>}
      </div>
      <button className="drawer-close" onClick={actions.closeDrawer}>✕</button>
    </div>
  );
}
