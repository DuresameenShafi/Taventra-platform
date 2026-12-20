import { createContext, useContext, useState, useCallback } from 'react';

// PROTOTYPE ONLY. This session lives in localStorage and is NOT secure.
// Real authentication and per-business authorization must be enforced by the backend.
const KEY = 'taventra.session';
const AuthContext = createContext(null);

const read = () => {
  try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(read);
  const login = useCallback((u) => { localStorage.setItem(KEY, JSON.stringify(u)); setUser(u); }, []);
  const logout = useCallback(() => { localStorage.removeItem(KEY); setUser(null); }, []);
  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
