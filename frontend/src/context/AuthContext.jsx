import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';
import { useToast } from './ToastContext';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('quickbite_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(localStorage.getItem('quickbite_token') || null);
  const [restaurant, setRestaurant] = useState(null);
  const [loading, setLoading] = useState(false);
  const { showToast } = useToast();

  // Load user data on mount if token exists
  useEffect(() => {
    const fetchCurrentUser = async () => {
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const res = await api.get('/auth/me');
        if (res.data.success) {
          setUser(res.data.user);
          localStorage.setItem('quickbite_user', JSON.stringify(res.data.user));
          if (res.data.restaurant) {
            setRestaurant(res.data.restaurant);
          }
        }
      } catch (err) {
        // Only invalidate if server explicitly returned 401 Unauthorized
        if (err.response && err.response.status === 401) {
          console.warn('Auth token expired or invalid:', err.message);
          logout();
        } else {
          console.warn('Backend currently unreachable, using saved session');
        }
      } finally {
        setLoading(false);
      }
    };

    fetchCurrentUser();
  }, [token]);

  // Login handler
  const login = async (email, password) => {
    try {
      const res = await api.post('/auth/login', { email, password });
      if (res.data.success) {
        localStorage.setItem('quickbite_token', res.data.token);
        localStorage.setItem('quickbite_user', JSON.stringify(res.data.user));
        setToken(res.data.token);
        setUser(res.data.user);
        showToast(res.data.message || 'Logged in successfully!', 'success');
        return { success: true, user: res.data.user };
      }
    } catch (err) {
      const message =
        err.response?.data?.message ||
        (err.code === 'ECONNABORTED' || !err.response
          ? 'Server is starting up or unreachable. Please wait a few seconds and try again.'
          : 'Login failed. Please check credentials.');
      showToast(message, 'error');
      return { success: false, message };
    }
  };

  // Google Sign-In handler
  const googleLogin = async (tokenPayload) => {
    try {
      const res = await api.post('/auth/google', tokenPayload);
      if (res.data.success) {
        localStorage.setItem('quickbite_token', res.data.token);
        localStorage.setItem('quickbite_user', JSON.stringify(res.data.user));
        setToken(res.data.token);
        setUser(res.data.user);
        showToast(res.data.message || 'Signed in with Google!', 'success');
        return { success: true, user: res.data.user };
      }
    } catch (err) {
      const message = err.response?.data?.message || 'Google sign-in failed.';
      showToast(message, 'error');
      return { success: false, message };
    }
  };

  // Email -> Send 6-digit OTP (password optional; required for Admin direct login)
  const sendLoginOtp = async (email, password) => {
    try {
      const payload = { email };
      if (password) payload.password = password;
      const res = await api.post('/auth/login-otp/send', payload);
      if (res.data.success) {
        if (res.data.token && res.data.user) {
          if (res.data.user.role === 'admin' && typeof window !== 'undefined' && window.innerWidth < 1024) {
            const msg = 'Admin Panel keval Laptop / Desktop (1024px+) par hi login ho sakta hai.';
            showToast(msg, 'error');
            return { success: false, message: msg };
          }
          localStorage.setItem('quickbite_token', res.data.token);
          localStorage.setItem('quickbite_user', JSON.stringify(res.data.user));
          setToken(res.data.token);
          setUser(res.data.user);
          showToast(res.data.message || 'Welcome back!', 'success');
          return {
            success: true,
            directLogin: true,
            user: res.data.user
          };
        }
        showToast(res.data.message || 'OTP sent to your email!', res.data.mocked ? 'info' : 'success');
        return {
          success: true,
          email: res.data.email,
          mocked: res.data.mocked,
          devOtp: res.data.devOtp
        };
      }
    } catch (err) {
      const message =
        err.response?.data?.message ||
        (err.code === 'ECONNABORTED' || !err.response
          ? 'Server is starting up or unreachable. Please wait a few seconds and try again.'
          : 'Could not verify credentials. Please try again.');
      showToast(message, 'error');
      return { success: false, message };
    }
  };

  // Verify 6-digit Email OTP & Complete Login
  const verifyLoginOtp = async (email, otp) => {
    try {
      const res = await api.post('/auth/login-otp/verify', { email, otp });
      if (res.data.success) {
        localStorage.setItem('quickbite_token', res.data.token);
        localStorage.setItem('quickbite_user', JSON.stringify(res.data.user));
        setToken(res.data.token);
        setUser(res.data.user);
        showToast(res.data.message || 'Logged in successfully!', 'success');
        return { success: true, user: res.data.user };
      }
    } catch (err) {
      const message = err.response?.data?.message || 'Invalid or expired OTP.';
      showToast(message, 'error');
      return { success: false, message };
    }
  };

  // Register handler
  const register = async (userData) => {
    try {
      const res = await api.post('/auth/register', userData);
      if (res.data.success) {
        localStorage.setItem('quickbite_token', res.data.token);
        localStorage.setItem('quickbite_user', JSON.stringify(res.data.user));
        setToken(res.data.token);
        setUser(res.data.user);
        showToast('Registration successful! Welcome to QuickBite.', 'success');
        return { success: true, user: res.data.user };
      }
    } catch (err) {
      const message = err.response?.data?.message || 'Registration failed.';
      showToast(message, 'error');
      return { success: false, message };
    }
  };

  // Logout handler
  const logout = () => {
    localStorage.removeItem('quickbite_token');
    localStorage.removeItem('quickbite_user');
    api.clearCache();
    setToken(null);
    setUser(null);
    setRestaurant(null);
    showToast('Logged out. See you soon!', 'info');
  };

  // Update profile
  const updateProfile = async (data) => {
    try {
      const res = await api.put('/auth/profile', data);
      if (res.data.success) {
        setUser(res.data.user);
        localStorage.setItem('quickbite_user', JSON.stringify(res.data.user));
        showToast('Profile updated!', 'success');
        return { success: true };
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update profile', 'error');
      return { success: false };
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        token,
        restaurant,
        setRestaurant,
        role: user?.role || 'guest',
        isAuthenticated: !!user,
        loading,
        login,
        sendLoginOtp,
        verifyLoginOtp,
        googleLogin,
        register,
        logout,
        updateProfile
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
