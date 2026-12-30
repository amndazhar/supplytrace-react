/* Demo sign-in: who is "logged in" and which role they view the app as.
   Kept in sessionStorage (like the prototype's role switch), so a refresh keeps you signed in
   and closing the tab signs you out. No passwords; see lib/access.js. */
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { findDemoUser } from '../lib/access.js';
import { forgetUser, getPrefs, rememberedUser, setPrefs } from '../lib/settingsStore.js';

const USER_KEY = 'supplytrace_current_user';
const NAV_KEY = 'supplytrace_complete_nav_state';
const HISTORY_KEY = 'supplytrace_complete_nav_history';

function readUser() {
  // This tab's sign-in first, then a device the user chose to stay signed in on (profile menu › My account).
  // findDemoUser only returns Active accounts, so a deactivated user is signed out here.
  try { return findDemoUser(sessionStorage.getItem(USER_KEY)) || findDemoUser(rememberedUser()); } catch (e) { return null; }
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readUser);

  const signIn = useCallback((name) => {
    const u = findDemoUser(name);
    if (!u) return;
    try {
      sessionStorage.setItem(USER_KEY, u.name);
      if (getPrefs(u).staySignedIn) setPrefs(u, { staySignedIn: true }); // remember again on this browser
      sessionStorage.removeItem(NAV_KEY); sessionStorage.removeItem(HISTORY_KEY); // each user starts on their own home page
    } catch (e) {}
    setUser(u);
  }, []);

  const signOut = useCallback(() => {
    forgetUser();
    try { sessionStorage.removeItem(USER_KEY); sessionStorage.removeItem(NAV_KEY); sessionStorage.removeItem(HISTORY_KEY); } catch (e) {}
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, signIn, signOut }), [user, signIn, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
