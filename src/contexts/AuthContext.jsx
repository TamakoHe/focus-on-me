import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  getStoredToken,
  setStoredToken,
  clearStoredToken,
  setStoredUser,
  getStoredUser,
  apiLogin,
  apiRegister,
  apiTasksGet,
  apiTasksPut,
} from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setTokenState] = useState(null);
  const [loading, setLoading] = useState(true);

  // 一来就显示登录页：先不自动带 token，等一次 effect 里用存储的 token 校验
  useEffect(() => {
    const stored = getStoredToken();
    if (!stored) {
      setLoading(false);
      return;
    }
    apiTasksGet(stored)
      .then((tasks) => {
        if (tasks !== null) {
          setTokenState(stored);
          const u = getStoredUser();
          setUser(u || { id: 'ok', username: '用户' });
        }
      })
      .catch(() => {
        clearStoredToken();
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const login = useCallback(async (username, password, rememberMe) => {
    const data = await apiLogin(username, password);
    const u = data.user || { id: 'ok', username };
    setStoredToken(data.token, rememberMe);
    setStoredUser(u, rememberMe);
    setTokenState(data.token);
    setUser(u);
    return { data };
  }, []);

  const register = useCallback(async (username, password, rememberMe) => {
    const data = await apiRegister(username, password);
    const u = data.user || { id: 'ok', username };
    setStoredToken(data.token, rememberMe);
    setStoredUser(u, rememberMe);
    setTokenState(data.token);
    setUser(u);
    return { data };
  }, []);

  const logout = useCallback(() => {
    clearStoredToken();
    setTokenState(null);
    setUser(null);
  }, []);

  const loadTasks = useCallback(async () => {
    const t = token || getStoredToken();
    if (!t) return [];
    const list = await apiTasksGet(t);
    return list === null ? [] : list;
  }, [token]);

  const saveTasks = useCallback(
    async (tasks) => {
      const t = token || getStoredToken();
      if (!t) return;
      await apiTasksPut(t, tasks);
    },
    [token]
  );

  const value = {
    user,
    token,
    loading,
    login,
    register,
    logout,
    loadTasks,
    saveTasks,
    isAuthenticated: !!user,
    requiresAuth: true,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
