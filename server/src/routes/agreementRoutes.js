import express from 'express';
import {
  getAgreements,
  getAgreementById,
  createAgreement,
  updateAgreement,
  getAgreementStats,
  uploadSlipAndExtract,
  getOCRStatus,
  getAgreementByInvitation,
  respondToAgreementInvitation,
  regenerateInvitation,
  revokeInvitation,
} from '../controllers/agreementController.js';
import { requireAuth, requireMerchant } from '../middleware/authMiddleware.js';
import uploadSlipMiddleware from '../middleware/uploadMiddleware.js';

const router = express.Router();

// ==========================================
// 1. PUBLIC CUSTOMER INVITATION ROUTES
// (No registration required, secured via token)
// ==========================================
router.get('/review/:token', getAgreementByInvitation);
router.post('/review/:token/respond', respondToAgreementInvitation);

// Aliases for /invite/
router.get('/invite/:token', getAgreementByInvitation);
router.post('/invite/:token/respond', respondToAgreementInvitation);

// ==========================================
// 2. OCR ENGINE DIAGNOSTICS & EXTRACTION
// ==========================================
router.get('/ocr/status', getOCRStatus);
router.post('/upload-slip', uploadSlipMiddleware, uploadSlipAndExtract);

// ==========================================
// 3. MERCHANT PROTECTED ROUTES
// (Requires merchant authentication session)
// ==========================================
// Dashboard summary metrics route (placed before /:id)
router.get('/stats/summary', requireAuth, getAgreementStats);

// Invitation link management by merchant
router.post('/:id/invitation/regenerate', requireAuth, regenerateInvitation);
router.post('/:id/invitation/revoke', requireAuth, revokeInvitation);

// Standard CRUD endpoints
router.get('/', requireAuth, getAgreements);
router.post('/', requireAuth, createAgreement);
router.get('/:id', requireAuth, getAgreementById);
router.put('/:id', requireAuth, updateAgreement);

export default router;
