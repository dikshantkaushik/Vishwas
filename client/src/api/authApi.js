import axios from 'axios';

const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const API_BASE = `${API_ORIGIN}/api/auth`;

// Configure Axios defaults to pass cookies with requests
axios.defaults.withCredentials = true;

/**
 * Helper to build auth headers
 */
const getAuthHeaders = (token) => {
  const resolvedToken = token || localStorage.getItem('vishwas_token');
  return resolvedToken
    ? {
        headers: {
          Authorization: `Bearer ${resolvedToken}`,
        },
      }
    : {};
};

/**
 * Authenticate with Google (via verified Google Identity Services credential token)
 */
export const loginWithGoogleApi = async (credential) => {
  try {
    const payload = typeof credential === 'string' ? { credential } : credential;
    const res = await axios.post(`${API_BASE}/google`, payload);
    return res.data;
  } catch (error) {
    console.error('Error logging in with Google:', error);
    throw error.response?.data || { success: false, message: 'Google authentication failed' };
  }
};

/**
 * Sign in directly with Email / Gmail and Password
 */
export const loginWithEmailApi = async (email, password) => {
  try {
    const res = await axios.post(`${API_BASE}/login`, { email, password });
    return res.data;
  } catch (error) {
    console.error('Error logging in with email:', error);
    throw error.response?.data || { success: false, message: 'Sign in failed' };
  }
};

/**
 * Register directly with Email / Gmail and Password
 */
export const registerWithEmailApi = async (email, password, name) => {
  try {
    const res = await axios.post(`${API_BASE}/register`, { email, password, name });
    return res.data;
  } catch (error) {
    console.error('Error registering with email:', error);
    throw error.response?.data || { success: false, message: 'Registration failed' };
  }
};

/**
 * Retrieve current authenticated user profile
 */
export const getCurrentUserApi = async (token) => {
  try {
    const res = await axios.get(`${API_BASE}/me`, getAuthHeaders(token));
    return res.data;
  } catch (error) {
    console.error('Error fetching current user:', error);
    throw error.response?.data || { success: false, message: 'Failed to fetch user' };
  }
};

/**
 * Update merchant business details
 */
export const updateProfileApi = async (token, profileData) => {
  try {
    const res = await axios.put(`${API_BASE}/profile`, profileData, getAuthHeaders(token));
    return res.data;
  } catch (error) {
    console.error('Error updating profile:', error);
    throw error.response?.data || { success: false, message: 'Failed to update profile' };
  }
};

/**
 * Logout current session
 */
export const logoutApi = async () => {
  try {
    const res = await axios.post(`${API_BASE}/logout`, {});
    return res.data;
  } catch (error) {
    console.warn('Logout API warning:', error);
    return { success: true };
  }
};
