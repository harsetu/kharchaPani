import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { api, clearSession, saveSession } from './lib/api';
import { Role, User } from './lib/types';

interface AuthCtx {
  user: User | null;
  loading: boolean;
  error: string | null;
  signIn: (username: string, password: string) => Promise<void>;
  signOut: () => void;
}

const Ctx = createContext<AuthCtx>(null!);

const USER_KEY = 'kp_user';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const raw = localStorage.getItem(USER_KEY);
    if (raw) {
      try {
        setUser(JSON.parse(raw));
      } catch {
        localStorage.removeItem(USER_KEY);
      }
    }
  }, []);

  async function signIn(username: string, password: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await api.login(username, password);
      const u: User = { username: res.username || username, token: res.token, role: res.role, name: res.name };
      saveSession(res.token);
      localStorage.setItem(USER_KEY, JSON.stringify(u));
      setUser(u);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
      throw err;
    } finally {
      setLoading(false);
    }
  }

  function signOut() {
    clearSession();
    localStorage.removeItem(USER_KEY);
    setUser(null);
  }

  return <Ctx.Provider value={{ user, loading, error, signIn, signOut }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  return useContext(Ctx);
}

export const can = {
  delete: (r: Role) => r === 'admin',
  createBill: (r: Role) => r === 'admin' || r === 'user',
  createExpense: (r: Role) => r === 'admin' || r === 'user',
  exportData: (r: Role) => r === 'admin' || r === 'ca',
};

export type { Role };
