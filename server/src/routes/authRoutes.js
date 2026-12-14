import express from 'express';
import {
  loginWithGoogle,
  loginWithEmail,
  registerWithEmail,
  getCurrentUser,
  updateProfile,
  logout,
} from '../controllers/authController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = express.Router();

// Google Authentication Endpoint (GIS ID Token)
router.post('/google', loginWithGoogle);

// Direct Email / Gmail and Password Authentication
router.post('/login', loginWithEmail);
router.post('/register', registerWithEmail);

// Current User Profile (Requires valid session)
router.get('/me', requireAuth, getCurrentUser);

// Update Merchant Profile
router.put('/profile', requireAuth, updateProfile);

// Logout (Clears session cookie)
router.post('/logout', logout);

export default router;
