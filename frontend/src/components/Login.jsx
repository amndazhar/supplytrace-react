import { useState } from 'react';
import { ArrowRight, Lock, Mail } from 'lucide-react';
import { ROLES } from '@shared/data.js';
import { DEMO_USERS, initials } from '../lib/access.js';
import { useAuth } from '../state/AuthState.jsx';

/* Demo sign-in screen. Any password works for a listed email, or pick an account below. */
export default function Login() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const submit = (e) => {
    e.preventDefault();
    const u = DEMO_USERS.find(x => x.email.toLowerCase() === email.trim().toLowerCase());
    if (!u) { setError('No active account uses that email. Pick a demo account below.'); return; }
    if (!password) { setError('Enter any password (this is a demo).'); return; }
    signIn(u.name);
  };

  // One card per role: the first active user who holds it.
  const byRole = ROLES.map(r => DEMO_USERS.find(u => u.role === r.name)).filter(Boolean);

  return (
    <div className="login">
      <section className="login-side">
        <div className="brand"><span className="brand-mark">S</span> supply<span style={{ color: '#a9a9ad', fontWeight: 450 }}>trace</span></div>
        <div>
          <div className="login-kicker">Supply chain control centre</div>
          <h1>Every order, from request to shelf.</h1>
          <p>Requisitions, purchase orders, deliveries, receiving and stock in one connected view, shaped to your role.</p>
        </div>
        <div className="login-foot">Demo environment · sample data only</div>
      </section>

      <section className="login-main">
        <form className="login-card" onSubmit={submit} noValidate>
          <h2>Sign in</h2>
          <p className="login-sub">Use a demo account. Any password works.</p>

          <label className="login-field">
            <span>Work email</span>
            <div><Mail size={15} aria-hidden="true" /><input type="email" autoComplete="username" placeholder="name@supplytrace.example" value={email} onChange={e => { setEmail(e.target.value); setError(''); }} /></div>
          </label>
          <label className="login-field">
            <span>Password</span>
            <div><Lock size={15} aria-hidden="true" /><input type="password" autoComplete="current-password" placeholder="••••••••" value={password} onChange={e => { setPassword(e.target.value); setError(''); }} /></div>
          </label>
          {error && <div className="login-error" role="alert">{error}</div>}
          <button className="btn primary login-submit" type="submit">Sign in <ArrowRight size={15} aria-hidden="true" /></button>

          <div className="login-divider"><span>or continue as</span></div>
          <div className="login-accounts">
            {byRole.map(u => (
              <button type="button" key={u.name} className="login-account" onClick={() => signIn(u.name)}>
                <span className="avatar">{initials(u.name)}</span>
                <span><b>{u.name}</b><small>{u.role}</small></span>
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            ))}
          </div>
        </form>
      </section>
    </div>
  );
}
