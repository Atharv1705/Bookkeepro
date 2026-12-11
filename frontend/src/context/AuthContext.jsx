/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from './ToastContext';

const AuthContext = createContext();

const CHAT_STORAGE_KEYS = ['user_chat_session_id', 'admin_chat_session_id'];

function clearChatStorage() {
  for (const key of CHAT_STORAGE_KEYS) {
    localStorage.removeItem(key);
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('token')));
  const navigate = useNavigate();
  const { showToast } = useToast();

  const tokenRef = useRef(token);
  const logoutInFlightRef = useRef(false);

  const performLogout = useCallback(
    ({ expired = false, silent = false } = {}) => {
      if (logoutInFlightRef.current) return;
      logoutInFlightRef.current = true;

      const activeToken = tokenRef.current;
      if (activeToken && !expired) {
        fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${activeToken}` },
        }).catch(() => {});
      }

      tokenRef.current = null;
      localStorage.removeItem('token');
      clearChatStorage();
      setToken(null);
      setUser(null);
      setLoading(false);

      if (expired && !silent) {
        showToast('Your session has expired. Please log in again.', 'error');
      }
      navigate('/login');
      setTimeout(() => {
        logoutInFlightRef.current = false;
      }, 250);
    },
    [navigate, showToast],
  );

  const logout = useCallback(() => {
    performLogout({ expired: false });
  }, [performLogout]);

  const fetchUser = useCallback(
    async (activeToken) => {
      if (!activeToken) {
        setUser(null);
        setLoading(false);
        return;
      }
      try {
        const res = await fetch('/api/auth/me', {
          headers: { Authorization: `Bearer ${activeToken}` },
        });
        if (res.ok) {
          const data = await res.json();
          setUser(data);
        } else if (res.status === 401 || res.status === 403) {
          performLogout({ expired: true });
        } else {
          showToast('Unable to verify session right now. Please try again shortly.', 'error');
        }
      } catch (err) {
        console.error('Auth network error:', err);
        showToast('Network error verifying your session. Your login was preserved.', 'error');
      } finally {
        setLoading(false);
      }
    },
    [performLogout, showToast],
  );

  useEffect(() => {
    tokenRef.current = token;
    if (token) {
      localStorage.setItem('token', token);
      fetchUser(token);
    } else {
      localStorage.removeItem('token');
      setUser(null);
      setLoading(false);
    }
  }, [token, fetchUser]);

  const login = useCallback((newToken) => {
    clearChatStorage();
    tokenRef.current = newToken;
    setLoading(true);
    setToken(newToken);
  }, []);

  const authFetch = useCallback(
    async (url, options = {}) => {
      const headers = new Headers(options.headers || {});
      const currentToken = tokenRef.current;
      if (currentToken) {
        headers.set('Authorization', `Bearer ${currentToken}`);
      }
      const res = await fetch(url, { ...options, headers });
      if (res.status === 401 && tokenRef.current) {
        performLogout({ expired: true });
      }
      return res;
    },
    [performLogout],
  );

  return (
    <AuthContext.Provider value={{ token, user, login, logout, authFetch, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
