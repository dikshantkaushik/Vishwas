import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  loginWithGoogleApi,
  loginWithEmailApi,
  registerWithEmailApi,
  getCurrentUserApi,
  updateProfileApi,
  logoutApi,
} from '../api/authApi';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authError, setAuthError] = useState(null);

  // Restore authenticated session from localStorage or cookie on initial load
  useEffect(() => {
    const initializeAuth = async () => {
      try {
        const storedToken = localStorage.getItem('vishwas_token');
        const storedUser = localStorage.getItem('vishwas_user');

        if (storedToken && storedUser) {
          try {
            const parsedUser = JSON.parse(storedUser);
            setToken(storedToken);
            setUser(parsedUser);
          } catch (_) {}
        }

        // Validate session with backend
        try {
          const res = await getCurrentUserApi(storedToken);
          if (res?.success && res.user) {
            setUser(res.user);
            localStorage.setItem('vishwas_user', JSON.stringify(res.user));
          }
        } catch (err) {
          // If token expired or invalid, clear stored session
          if (err?.response?.status === 401 || err?.status === 401) {
            console.warn('Stored session expired or invalid:', err);
            localStorage.removeItem('vishwas_token');
            localStorage.removeItem('vishwas_user');
            setToken(null);
            setUser(null);
          }
        }
      } catch (err) {
        console.error('Error initializing auth:', err);
      } finally {
        setLoading(false);
      }
    };

    initializeAuth();
  }, []);

  // Login with verified Google credential token
  const loginWithGoogle = useCallback(async (credential) => {
    setAuthError(null);
    try {
      const res = await loginWithGoogleApi(credential);
      if (res?.success && res.user && res.token) {
        setUser(res.user);
        setToken(res.token);
        localStorage.setItem('vishwas_token', res.token);
        localStorage.setItem('vishwas_user', JSON.stringify(res.user));
        setIsAuthModalOpen(false);

        return {
          success: true,
          user: res.user,
          isNewUser: Boolean(res.isNewUser),
          isProfileComplete: Boolean(res.isProfileComplete),
        };
      }
      throw new Error(res?.message || 'Authentication failed');
    } catch (err) {
      const errorMsg =
        err.message ||
        err.response?.data?.message ||
        'Google authentication failed. Please verify your Google account.';
      setAuthError(errorMsg);
      throw err;
    }
  }, []);

  // Login with direct Email & Password
  const loginWithEmail = useCallback(async (email, password) => {
    setAuthError(null);
    try {
      const res = await loginWithEmailApi(email, password);
      if (res?.success && res.user && res.token) {
        setUser(res.user);
        setToken(res.token);
        localStorage.setItem('vishwas_token', res.token);
        localStorage.setItem('vishwas_user', JSON.stringify(res.user));
        setIsAuthModalOpen(false);

        return {
          success: true,
          user: res.user,
          isNewUser: false,
          isProfileComplete: Boolean(res.isProfileComplete),
        };
      }
      throw new Error(res?.message || 'Authentication failed');
    } catch (err) {
      const errorMsg =
        err.message ||
        err.response?.data?.message ||
        'Sign in failed. Please check your email and password.';
      setAuthError(errorMsg);
      throw err;
    }
  }, []);

  // Register with direct Email & Password
  const registerWithEmail = useCallback(async (email, password, name) => {
    setAuthError(null);
    try {
      const res = await registerWithEmailApi(email, password, name);
      if (res?.success && res.user && res.token) {
        setUser(res.user);
        setToken(res.token);
        localStorage.setItem('vishwas_token', res.token);
        localStorage.setItem('vishwas_user', JSON.stringify(res.user));
        setIsAuthModalOpen(false);

        return {
          success: true,
          user: res.user,
          isNewUser: true,
          isProfileComplete: false,
        };
      }
      throw new Error(res?.message || 'Registration failed');
    } catch (err) {
      const errorMsg =
        err.message ||
        err.response?.data?.message ||
        'Registration failed. Please check your details.';
      setAuthError(errorMsg);
      throw err;
    }
  }, []);

  // Logout handler
  const logout = useCallback(async () => {
    try {
      await logoutApi();
    } catch (_) {}
    localStorage.removeItem('vishwas_token');
    localStorage.removeItem('vishwas_user');
    setUser(null);
    setToken(null);
    setAuthError(null);
  }, []);

  // Update merchant profile
  const updateProfile = useCallback(
    async (profileData) => {
      try {
        const res = await updateProfileApi(token, profileData);
        if (res?.success && res.user) {
          setUser(res.user);
          localStorage.setItem('vishwas_user', JSON.stringify(res.user));
          return res.user;
        }
      } catch (err) {
        console.error('Error updating profile:', err);
        throw err;
      }
    },
    [token]
  );

  // Refresh user data from backend
  const refreshUser = useCallback(async () => {
    try {
      const res = await getCurrentUserApi(token);
      if (res?.success && res.user) {
        setUser(res.user);
        localStorage.setItem('vishwas_user', JSON.stringify(res.user));
        return res.user;
      }
    } catch (err) {
      console.warn('Failed to refresh user:', err);
    }
  }, [token]);

  const openAuthModal = useCallback(() => {
    setAuthError(null);
    setIsAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthError(null);
    setIsAuthModalOpen(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: !!user,
        isProfileComplete: Boolean(user?.isProfileComplete),
        isAuthModalOpen,
        authError,
        setAuthError,
        openAuthModal,
        closeAuthModal,
        loginWithGoogle,
        loginWithEmail,
        registerWithEmail,
        logout,
        updateProfile,
        refreshUser,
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

export default AuthContext;
