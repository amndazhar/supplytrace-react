import { useState } from 'react';
import { ArrowRight, ClipboardCheck, Eye, EyeOff, Lock, Mail, Settings2, ShieldCheck, ShoppingCart, Sparkles, Warehouse } from 'lucide-react';
import { ROLES } from '@shared/data.js';
import { demoUsers, initials, roleCode } from '../lib/access.js';
import { useAuth } from '../state/AuthState.jsx';

// What each role tile says: a short label and what that person does in the app.
const ROLE_TILE = {
  PROC: { label: 'Procurement', does: 'Requests, POs & suppliers', icon: ShoppingCart, tone: 'proc' },
  WH: { label: 'Warehouse', does: 'Receive, scan & store stock', icon: Warehouse, tone: 'wh' },
  MGR: { label: 'Manager', does: 'Approvals & oversight', icon: ClipboardCheck, tone: 'mgr' },
  ADM: { label: 'Administrator', does: 'Users, roles & settings', icon: Settings2, tone: 'adm' },
};

/* Demo sign-in screen. Any password works for a listed email, or pick an account below. */
export default function Login() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [showPw, setShowPw] = useState(false);

  const submit = (e) => {
    e.preventDefault();
    const u = demoUsers().find(x => x.email.toLowerCase() === email.trim().toLowerCase());
    if (!u) { setError('No active account uses that email. Pick a demo account below.'); return; }
    if (!password) { setError('Enter any password (this is a demo).'); return; }
    signIn(u.name);
  };

  // One card per role: the first active user who holds it.
  const byRole = ROLES.map(r => demoUsers().find(u => u.role === r.name)).filter(Boolean);

  return (
    <div className="login">
      <section className="login-side">
        <div className="brand"><span className="brand-mark">S</span> supply<span style={{ color: '#a9a9ad', fontWeight: 450 }}>trace</span></div>
        <div>
          <div className="login-kicker">Supply chain control centre</div>
          <h1>Every order, from request to shelf.</h1>
          <p>Requisitions, purchase orders, deliveries, receiving and stock in one connected view, shaped to your role.</p>
        </div>
        <div className="login-foot">
          Demo environment · sample data only
          <div className="login-credit">Photo: FEMA Caribbean Distribution Center, public domain, via <a href="https://commons.wikimedia.org/" target="_blank" rel="noreferrer">Wikimedia Commons</a></div>
        </div>
      </section>

      <section className="login-main">
        <div className="login-wrap">
          <form className="login-card" onSubmit={submit} noValidate>
            <span className="login-badge"><Sparkles size={12} aria-hidden="true" /> Demo workspace</span>
            <h2>Welcome back</h2>
            <p className="login-sub">Sign in with a demo email, or jump straight in as one of the roles below.</p>

            <label className="login-field">
              <span>Work email</span>
              <div><Mail size={16} aria-hidden="true" /><input type="email" autoComplete="username" placeholder="name@supplytrace.example" value={email} onChange={e => { setEmail(e.target.value); setError(''); }} /></div>
            </label>
            <label className="login-field">
              <span>Password <em>Any password works</em></span>
              <div>
                <Lock size={16} aria-hidden="true" />
                <input type={showPw ? 'text' : 'password'} autoComplete="current-password" placeholder="Enter any password" value={password} onChange={e => { setPassword(e.target.value); setError(''); }} />
                <button type="button" className="login-eye" onClick={() => setShowPw(v => !v)} aria-label={showPw ? 'Hide password' : 'Show password'}>
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </label>
            {error && <div className="login-error" role="alert">{error}</div>}
            <button className="login-submit" type="submit">Sign in <ArrowRight size={16} aria-hidden="true" /></button>

            <div className="login-divider"><span>or continue as</span></div>
            <div className="login-accounts">
              {byRole.map(u => {
                const r = ROLE_TILE[roleCode(u)] || ROLE_TILE.ADM;
                const Icon = r.icon;
                return (
                  <button type="button" key={u.name} className={`login-account ${r.tone}`} onClick={() => signIn(u.name)}>
                    <span className="login-role-icon"><Icon size={17} aria-hidden="true" /></span>
                    <span className="login-role-text">
                      <b>{r.label}</b>
                      <small>{r.does}</small>
                      <i><span className="login-mini-av">{initials(u.name)}</span>{u.name}</i>
                    </span>
                    <ArrowRight className="login-go" size={15} aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          </form>
          <p className="login-note"><ShieldCheck size={13} aria-hidden="true" /> Sample data only. Nothing you do here leaves this browser.</p>
        </div>
      </section>
    </div>
  );
}
