import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authService } from '../services';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [loading, setLoading] = useState(true);

  const refreshSetupStatus = useCallback(async () => {
    try {
      const status = await authService.getSetupStatus();
      setNeedsSetup(Boolean(status.needsSetup));
      return Boolean(status.needsSetup);
    } catch {
      return false;
    }
  }, []);

  const loadSession = useCallback(async () => {
    setLoading(true);
    try {
      const setupRequired = await refreshSetupStatus();
      if (setupRequired) {
        sessionStorage.removeItem('medistock_token');
        setUser(null);
        return;
      }

      const token = sessionStorage.getItem('medistock_token');
      if (!token) {
        setUser(null);
        return;
      }

      try {
        const profile = await authService.getProfile();
        setUser(profile);
      } catch {
        sessionStorage.removeItem('medistock_token');
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  }, [refreshSetupStatus]);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const setupInitialAdmin = async (payload) => {
    const res = await authService.setupAdmin(payload);
    setNeedsSetup(false);
    return res;
  };

  const login = async (email, password) => {
    const result = await authService.login({ email, password });
    sessionStorage.setItem('medistock_token', result.token);
    setUser(result.user);
    return result.user;
  };

  const logout = async () => {
    try {
      if (sessionStorage.getItem('medistock_token')) {
        await authService.logout();
      }
    } catch {
      // Clear local session regardless of network outcome
    } finally {
      sessionStorage.removeItem('medistock_token');
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        needsSetup,
        isAuthenticated: Boolean(user),
        isAdmin: user?.role === 'admin',
        setupInitialAdmin,
        refreshSetupStatus,
        login,
        logout,
        refreshUser: loadSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
