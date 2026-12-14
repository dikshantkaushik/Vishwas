import axios from 'axios';

const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const API_BASE = `${API_ORIGIN}/api/agreements`;

// Configure Axios defaults to pass cookies with requests
axios.defaults.withCredentials = true;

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
 * Fetch all agreements with optional filters
 */
export const getAgreements = async (params = {}, token) => {
  try {
    const res = await axios.get(API_BASE, {
      params,
      ...getAuthHeaders(token),
    });
    return res.data;
  } catch (error) {
    console.error('API Error [getAgreements]:', error);
    throw error;
  }
};

/**
 * Fetch dashboard statistics
 */
export const getAgreementStats = async (token) => {
  try {
    const res = await axios.get(`${API_BASE}/stats/summary`, getAuthHeaders(token));
    return res.data;
  } catch (error) {
    console.error('API Error [getAgreementStats]:', error);
    throw error;
  }
};

/**
 * Fetch a single agreement by MongoDB ID or agreementId
 */
export const getAgreementById = async (id, token) => {
  try {
    const res = await axios.get(`${API_BASE}/${id}`, getAuthHeaders(token));
    return res.data;
  } catch (error) {
    console.error(`API Error [getAgreementById - ${id}]:`, error);
    throw error;
  }
};

/**
 * Create a new agreement
 */
export const createAgreement = async (payload, token) => {
  try {
    const res = await axios.post(API_BASE, payload, getAuthHeaders(token));
    return res.data;
  } catch (error) {
    console.error('API Error [createAgreement]:', error);
    throw error;
  }
};

/**
 * Update an existing agreement
 */
export const updateAgreement = async (id, payload, token) => {
  try {
    const res = await axios.put(`${API_BASE}/${id}`, payload, getAuthHeaders(token));
    return res.data;
  } catch (error) {
    console.error(`API Error [updateAgreement - ${id}]:`, error);
    throw error;
  }
};

/**
 * Upload a handwritten slip photograph and run OCR extraction
 */
export const uploadSlipImage = async (imageFile) => {
  try {
    const formData = new FormData();
    formData.append('slipImage', imageFile);

    const token = localStorage.getItem('vishwas_token');
    const headers = {
      'Content-Type': 'multipart/form-data',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };

    const res = await axios.post(`${API_BASE}/upload-slip`, formData, { headers });
    return res.data;
  } catch (error) {
    console.error('API Error [uploadSlipImage]:', error);
    throw error;
  }
};

/**
 * Regenerate agreement customer invitation token
 */
export const regenerateInvitationApi = async (id, token) => {
  try {
    const res = await axios.post(`${API_BASE}/${id}/invitation/regenerate`, {}, getAuthHeaders(token));
    return res.data;
  } catch (error) {
    console.error(`API Error [regenerateInvitation - ${id}]:`, error);
    throw error;
  }
};

/**
 * Revoke agreement customer invitation token
 */
export const revokeInvitationApi = async (id, token) => {
  try {
    const res = await axios.post(`${API_BASE}/${id}/invitation/revoke`, {}, getAuthHeaders(token));
    return res.data;
  } catch (error) {
    console.error(`API Error [revokeInvitation - ${id}]:`, error);
    throw error;
  }
};

// ==========================================
// CUSTOMER PUBLIC ENDPOINTS (No Auth Required)
// ==========================================

/**
 * Retrieve agreement details for customer review using invitation token
 */
export const getAgreementByInvitationApi = async (token) => {
  try {
    const res = await axios.get(`${API_BASE}/review/${token}`);
    return res.data;
  } catch (error) {
    console.error(`API Error [getAgreementByInvitationApi - ${token}]:`, error);
    throw error.response?.data || { success: false, message: 'Failed to load agreement' };
  }
};

/**
 * Customer responds to agreement (accept, reject, or request changes)
 */
export const respondToAgreementInvitationApi = async (token, responsePayload) => {
  try {
    const res = await axios.post(`${API_BASE}/review/${token}/respond`, responsePayload);
    return res.data;
  } catch (error) {
    console.error(`API Error [respondToAgreementInvitationApi - ${token}]:`, error);
    throw error.response?.data || { success: false, message: 'Failed to submit response' };
  }
};

/**
 * Diagnostic check for backend service health
 */
export const checkHealth = async () => {
  try {
    const res = await axios.get(`${API_ORIGIN}/api/health`);
    return res.data;
  } catch (error) {
    console.error('API Error [checkHealth]:', error);
    throw error;
  }
};
