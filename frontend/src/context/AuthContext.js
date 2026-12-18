import React, { createContext, useState, useEffect, useContext } from 'react';
import { authAPI, notificationAPI } from '../services/api';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    const loadUser = async () => {
      try {
        const { data } = await authAPI.getMe();
        setUser(data);
      } catch {
        setUser(null);
      } finally {
        setLoading(false);
      }
    };
    loadUser();
  }, []);

  useEffect(() => {
    const handleDeactivated = (event) => {
      const message = event.detail?.message || '';
      const reason = event.detail?.reason || '';
      const deleted = /deleted/i.test(message);
      let text = deleted
        ? 'Your account has been deleted.'
        : 'Your account has been deactivated.';
      if (deleted || event.detail?.code === 'ADMIN_DEACTIVATED') {
        text += ' Please contact support for assistance.';
      }
      if (reason) text += ` Reason: ${reason}`;
      sessionStorage.setItem('authError', text);
      setUser(null);
      setNotifications([]);
      if (window.location.pathname !== '/login') {
        window.location.replace('/login');
      }
    };
    window.addEventListener('account-deactivated', handleDeactivated);
    return () => window.removeEventListener('account-deactivated', handleDeactivated);
  }, []);

  useEffect(() => {
    if (!user) return;
    const fetchNotifications = async () => {
      try {
        const { data } = await notificationAPI.get();
        setNotifications(data);
      } catch {  }
    };
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, [user]);

  const login = async (email, password) => {
    const { data } = await authAPI.login({ email, password });
    setUser(data);
    return data;
  };

  const register = async (formData) => {
    const { data } = await authAPI.register(formData);
    setUser(data);
    return data;
  };

  const reactivate = async (email, password) => {
    const { data } = await authAPI.reactivate({ email, password });
    setUser(data);
    return data;
  };

  const logout = async () => {
    try {
      await authAPI.logout();
    } catch {  }
    setUser(null);
    setNotifications([]);
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, reactivate, notifications, setNotifications, unreadCount }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);