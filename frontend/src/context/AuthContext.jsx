import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { BACKEND_ORIGIN } from '../config';

// In production, point axios at the backend so relative /api/... paths resolve correctly.
// Locally BACKEND_ORIGIN is empty — CRA's proxy handles it.
if (BACKEND_ORIGIN) axios.defaults.baseURL = BACKEND_ORIGIN;

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  // Keep a ref so the interceptor can call the latest logout without stale closure
  const logoutRef = useRef(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      axios.get('/api/auth/me')
        .then(res => setUser(res.data.user))
        .catch(() => localStorage.removeItem('token'))
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  // Global 401 interceptor — expired/invalid token on any request → auto logout
  useEffect(() => {
    const interceptorId = axios.interceptors.response.use(
      res => res,
      err => {
        if (err.response?.status === 401 && logoutRef.current) {
          logoutRef.current();
          window.location.href = '/login';
        }
        return Promise.reject(err);
      }
    );
    return () => axios.interceptors.response.eject(interceptorId);
  }, []);

  const login = async (email, password) => {
    const res = await axios.post('/api/auth/login', { email, password });
    localStorage.setItem('token', res.data.token);
    axios.defaults.headers.common['Authorization'] = `Bearer ${res.data.token}`;
    setUser(res.data.user);
  };

  const register = async (name, email, password) => {
    const res = await axios.post('/api/auth/register', { name, email, password });
    localStorage.setItem('token', res.data.token);
    axios.defaults.headers.common['Authorization'] = `Bearer ${res.data.token}`;
    setUser(res.data.user);
  };

  const logout = () => {
    localStorage.removeItem('token');
    delete axios.defaults.headers.common['Authorization'];
    setUser(null);
  };

  // Keep the ref pointing at the current logout function
  logoutRef.current = logout;

  // Merge updated fields (name, email, avatar) into user state after a profile save
  const updateUser = (data) => setUser(prev => ({ ...prev, ...data }));

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
