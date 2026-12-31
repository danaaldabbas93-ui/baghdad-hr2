import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, useMockApi } from '../api';
import type { CreateAccountInput, User } from '../types/models';

interface AuthContextValue {
  user: User | null;
  booting: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  createAccount: (input: CreateAccountInput) => Promise<void>;
}

const demoCredentials = {
  email: 'ahmad.mansour@amgrandhotel.com',
  password: 'hotel-demo',
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    let active = true;
    async function initialize() {
      try {
        let currentUser = await api.getCurrentUser();
        if (!currentUser && useMockApi) {
          const signedInUser = await api.login(demoCredentials);
          currentUser = await api.getCurrentUser() ?? signedInUser;
        }
        if (active) setUser(currentUser);
      } catch {
        if (useMockApi) {
          try {
            const signedInUser = await api.login(demoCredentials);
            if (active) setUser(signedInUser);
          } catch {
            if (active) setUser(null);
          }
        } else if (active) {
          setUser(null);
        }
      } finally {
        if (active) setBooting(false);
      }
    }
    void initialize();
    return () => {
      active = false;
    };
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    booting,
    async signIn(email, password) {
      setUser(await api.login({ email, password }));
    },
    async signOut() {
      await api.logout();
      setUser(null);
    },
    async createAccount(input) {
      setUser(await api.createAccount(input));
    },
  }), [booting, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
