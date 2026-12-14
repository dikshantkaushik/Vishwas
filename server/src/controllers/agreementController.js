import mongoose from 'mongoose';
import Agreement, { generateInvitationToken } from '../models/Agreement.js';
import { isDBConnected } from '../config/db.js';
import ocrService from '../services/ocrService.js';

// Helper to check DB status before operations
const checkDatabase = (res) => {
  if (!isDBConnected()) {
    res.status(503).json({
      success: false,
      message: 'Database connection is not available. Please verify MongoDB is running or check server/.env connection string.',
    });
    return false;
  }
  return true;
};

/**
 * Build ownership query for merchant
 * Matches only agreements belonging strictly to req.user._id
 */
const getMerchantOwnershipFilter = (req) => {
  if (!req.user || !req.user._id) return { _id: null }; // Blocks if unauthenticated
  return { userId: req.user._id };
};

/**
 * GET /api/agreements
 * Retrieve all agreements belonging to the authenticated merchant
 */
export const getAgreements = async (req, res) => {
  if (!checkDatabase(res)) return;

  try {
    const { status, search } = req.query;
    const filter = { ...getMerchantOwnershipFilter(req) };

    // Filter by status if provided (and not 'All')
    if (status && status !== 'All') {
      filter.status = status;
    }

    // Search keyword across multiple relevant fields
    if (search && search.trim() !== '') {
      const regex = new RegExp(search.trim(), 'i');
      filter.$and = [
        {
          $or: [
            { agreementId: regex },
            { customerName: regex },
            { merchantName: regex },
            { transactionTitle: regex },
          ],
        },
      ];
    }

    const agreements = await Agreement.find(filter).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: agreements.length,
      data: agreements,
    });
  } catch (error) {
    console.error('Error in getAgreements:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve agreements',
      error: error.message,
    });
  }
};

/**
 * GET /api/agreements/stats/summary
 * Aggregate metrics for the authenticated merchant
 */
export const getAgreementStats = async (req, res) => {
  if (!checkDatabase(res)) return;

  try {
    const ownershipFilter = getMerchantOwnershipFilter(req);

    const total = await Agreement.countDocuments(ownershipFilter);
    const pending = await Agreement.countDocuments({ ...ownershipFilter, status: 'Pending' });
    const confirmed = await Agreement.countDocuments({ ...ownershipFilter, status: 'Confirmed' });
    const completed = await Agreement.countDocuments({ ...ownershipFilter, status: 'Completed' });
    const draft = await Agreement.countDocuments({ ...ownershipFilter, status: 'Draft' });
    const cancelled = await Agreement.countDocuments({ ...ownershipFilter, status: 'Cancelled' });
    const rejected = await Agreement.countDocuments({ ...ownershipFilter, status: 'Rejected' });

    // Financial sum calculations
    const aggregates = await Agreement.aggregate([
      { $match: ownershipFilter },
      {
        $group: {
          _id: null,
          totalAgreedValue: { $sum: '$totalAmount' },
          totalAdvanceReceived: { $sum: '$advanceAmount' },
          totalPendingBalance: { $sum: '$remainingAmount' },
        },
      },
    ]);

    const financialMetrics = aggregates[0] || {
      totalAgreedValue: 0,
      totalAdvanceReceived: 0,
      totalPendingBalance: 0,
    };

    return res.status(200).json({
      success: true,
      data: {
        total,
        pending,
        confirmed,
        completed,
        draft,
        cancelled: cancelled + rejected,
        ...financialMetrics,
      },
    });
  } catch (error) {
    console.error('Error in getAgreementStats:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve agreement statistics',
      error: error.message,
    });
  }
};

/**
 * GET /api/agreements/:id
 * Retrieve a single agreement by MongoDB _id OR custom agreementId with merchant ownership check
 */
export const getAgreementById = async (req, res) => {
  if (!checkDatabase(res)) return;

  try {
    const { id } = req.params;

    let agreement = null;
    if (mongoose.Types.ObjectId.isValid(id)) {
      agreement = await Agreement.findById(id);
    }

    if (!agreement) {
      agreement = await Agreement.findOne({ agreementId: id });
    }

    if (!agreement) {
      return res.status(404).json({
        success: false,
        message: `Agreement not found with ID: ${id}`,
      });
    }

    // Ownership check: Enforce strict merchant ownership
    if (!agreement.userId || (!agreement.userId.equals(req.user._id) && req.user.role !== 'admin')) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You do not own this agreement record',
      });
    }

    return res.status(200).json({
      success: true,
      data: agreement,
    });
  } catch (error) {
    console.error('Error in getAgreementById:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve agreement details',
      error: error.message,
    });
  }
};

/**
 * POST /api/agreements
 * Create a new digital agreement for the authenticated merchant
 */
export const createAgreement = async (req, res) => {
  if (!checkDatabase(res)) return;

  try {
    const {
      merchantName,
      merchantContact,
      customerName,
      customerContact,
      transactionTitle,
      workDescription,
      totalAmount,
      advanceAmount,
      paymentTerms,
      startDate,
      expectedCompletionDate,
      status,
    } = req.body;

    // Required fields check
    if (!customerName || !customerName.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Customer name is required',
      });
    }

    if (!customerContact || !customerContact.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Customer contact information is required',
      });
    }

    if (!transactionTitle || !transactionTitle.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Transaction title is required',
      });
    }

    if (!workDescription || !workDescription.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Detailed work or service description is required',
      });
    }

    if (!paymentTerms || !paymentTerms.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Payment terms and schedule description are required',
      });
    }

    if (!startDate || !expectedCompletionDate) {
      return res.status(400).json({
        success: false,
        message: 'Both start date and expected completion date are required',
      });
    }

    // Numerical validation
    const numTotal = Number(totalAmount);
    const numAdvance = Number(advanceAmount || 0);

    if (isNaN(numTotal) || numTotal <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Total amount must be greater than zero',
      });
    }

    if (isNaN(numAdvance) || numAdvance < 0) {
      return res.status(400).json({
        success: false,
        message: 'Advance amount cannot be negative',
      });
    }

    if (numAdvance > numTotal) {
      return res.status(400).json({
        success: false,
        message: 'Advance amount cannot exceed total agreed amount',
      });
    }

    // Date validation
    if (new Date(startDate) > new Date(expectedCompletionDate)) {
      return res.status(400).json({
        success: false,
        message: 'Start date cannot be later than expected completion date',
      });
    }

    // Ensure merchant authentication
    if (!req.user || !req.user._id) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required to create an agreement',
      });
    }

    const resolvedMerchantName =
      (merchantName && merchantName.trim()) || req.user.businessName || req.user.name || 'Merchant';
    const resolvedMerchantContact =
      (merchantContact && merchantContact.trim()) || req.user.contactPhone || req.user.phone || req.user.email || '';

    const agreementPayload = {
      merchantName: resolvedMerchantName,
      merchantContact: resolvedMerchantContact,
      customerName: customerName.trim(),
      customerContact: customerContact.trim(),
      transactionTitle: transactionTitle.trim(),
      workDescription: workDescription.trim(),
      totalAmount: numTotal,
      advanceAmount: numAdvance,
      paymentTerms: paymentTerms.trim(),
      startDate,
      expectedCompletionDate,
      status: status || 'Pending',
      userId: req.user._id,
      invitationToken: generateInvitationToken(),
      invitationExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
      isInvitationRevoked: false,
    };

    // Attach source handwritten slip reference if provided from review workflow
    if (req.body.sourceSlip && typeof req.body.sourceSlip === 'object') {
      agreementPayload.sourceSlip = {
        imageUrl: req.body.sourceSlip.imageUrl || null,
        originalFilename: req.body.sourceSlip.originalFilename || null,
        uploadedAt: req.body.sourceSlip.uploadedAt || new Date(),
        ocrRawText: req.body.sourceSlip.ocrRawText || '',
        extractedFields: req.body.sourceSlip.extractedFields || null,
        extractionStatus: req.body.sourceSlip.extractionStatus || 'none',
        isReviewedByMerchant: true,
      };
    }

    const newAgreement = new Agreement(agreementPayload);
    const savedAgreement = await newAgreement.save();

    return res.status(201).json({
      success: true,
      message: 'Agreement created successfully',
      data: savedAgreement,
    });
  } catch (error) {
    console.error('Error in createAgreement:', error);

    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map((val) => val.message);
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: messages,
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Failed to create agreement',
      error: error.message,
    });
  }
};

/**
 * PUT /api/agreements/:id
 * Update an existing agreement or update its lifecycle status
 */
export const updateAgreement = async (req, res) => {
  if (!checkDatabase(res)) return;

  try {
    const { id } = req.params;
    const updateData = { ...req.body };

    // Prevent direct override of immutable fields
    delete updateData.agreementId;
    delete updateData.createdAt;
    delete updateData.userId;

    // Find agreement to check ownership
    let existing = null;
    if (mongoose.Types.ObjectId.isValid(id)) {
      existing = await Agreement.findById(id);
    }
    if (!existing) {
      existing = await Agreement.findOne({ agreementId: id });
    }

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Agreement not found to update',
      });
    }

    // Ownership check: Enforce strict merchant ownership
    if (!existing.userId || (!existing.userId.equals(req.user._id) && req.user?.role !== 'admin')) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You do not have permission to modify this agreement',
      });
    }

    // Recalculate remaining amount if financial figures changed
    if (updateData.totalAmount !== undefined || updateData.advanceAmount !== undefined) {
      const total = updateData.totalAmount !== undefined ? Number(updateData.totalAmount) : existing.totalAmount;
      const advance = updateData.advanceAmount !== undefined ? Number(updateData.advanceAmount) : existing.advanceAmount;

      if (advance > total) {
        return res.status(400).json({
          success: false,
          message: 'Advance amount cannot exceed total agreed amount',
        });
      }

      updateData.remainingAmount = Math.max(0, total - advance);
    }

    const updatedAgreement = await Agreement.findByIdAndUpdate(
      existing._id,
      { $set: updateData },
      { new: true, runValidators: true }
    );

    return res.status(200).json({
      success: true,
      message: 'Agreement updated successfully',
      data: updatedAgreement,
    });
  } catch (error) {
    console.error('Error in updateAgreement:', error);

    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map((val) => val.message);
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: messages,
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Failed to update agreement',
      error: error.message,
    });
  }
};

/**
 * POST /api/agreements/:id/invitation/regenerate
 * Regenerate a fresh invitation token for an agreement
 */
export const regenerateInvitation = async (req, res) => {
  if (!checkDatabase(res)) return;

  try {
    const { id } = req.params;

    const agreement = mongoose.Types.ObjectId.isValid(id)
      ? await Agreement.findById(id)
      : await Agreement.findOne({ agreementId: id });

    if (!agreement) {
      return res.status(404).json({
        success: false,
        message: 'Agreement not found',
      });
    }

    if (!agreement.userId || (!agreement.userId.equals(req.user._id) && req.user?.role !== 'admin')) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You do not own this agreement',
      });
    }

    agreement.invitationToken = generateInvitationToken();
    agreement.invitationExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    agreement.isInvitationRevoked = false;
    await agreement.save();

    return res.status(200).json({
      success: true,
      message: 'New invitation link generated successfully',
      data: {
        invitationToken: agreement.invitationToken,
        invitationExpiresAt: agreement.invitationExpiresAt,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to regenerate invitation',
      error: error.message,
    });
  }
};

/**
 * POST /api/agreements/:id/invitation/revoke
 * Revoke an agreement invitation link
 */
export const revokeInvitation = async (req, res) => {
  if (!checkDatabase(res)) return;

  try {
    const { id } = req.params;

    const agreement = mongoose.Types.ObjectId.isValid(id)
      ? await Agreement.findById(id)
      : await Agreement.findOne({ agreementId: id });

    if (!agreement) {
      return res.status(404).json({
        success: false,
        message: 'Agreement not found',
      });
    }

    if (!agreement.userId || (!agreement.userId.equals(req.user._id) && req.user?.role !== 'admin')) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You do not own this agreement',
      });
    }

    agreement.isInvitationRevoked = true;
    await agreement.save();

    return res.status(200).json({
      success: true,
      message: 'Invitation link has been revoked',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to revoke invitation',
      error: error.message,
    });
  }
};

// ==========================================
// CUSTOMER-FACING PUBLIC INVITATION ENDPOINTS
// (No login required - secured via unique token)
// ==========================================

/**
 * GET /api/agreements/review/:token
 * Customer reads an agreement using their secure invitation token
 */
export const getAgreementByInvitation = async (req, res) => {
  if (!checkDatabase(res)) return;

  try {
    const { token } = req.params;

    if (!token || typeof token !== 'string' || token.trim().length < 10) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or missing invitation token format',
      });
    }

    const agreement = await Agreement.findOne({ invitationToken: token.trim() });

    if (!agreement) {
      return res.status(404).json({
        success: false,
        message: 'Agreement invitation not found. The link may be incorrect or expired.',
      });
    }

    if (agreement.isInvitationRevoked) {
      return res.status(410).json({
        success: false,
        message: 'This agreement invitation link has been revoked by the merchant.',
        status: 'revoked',
      });
    }

    if (agreement.invitationExpiresAt && new Date() > agreement.invitationExpiresAt) {
      return res.status(410).json({
        success: false,
        message: 'This agreement invitation link has expired. Please ask the merchant to send a new link.',
        status: 'expired',
      });
    }

    // Record customer view timestamp on first access
    if (!agreement.customerViewedAt) {
      agreement.customerViewedAt = new Date();
      await agreement.save();
    }

    return res.status(200).json({
      success: true,
      data: agreement.toCustomerSafeObject(),
    });
  } catch (error) {
    console.error('Error in getAgreementByInvitation:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to load agreement invitation',
      error: error.message,
    });
  }
};

/**
 * POST /api/agreements/review/:token/respond
 * Customer records their response (Accept, Reject, Request Changes)
 */
export const respondToAgreementInvitation = async (req, res) => {
  if (!checkDatabase(res)) return;

  try {
    const { token } = req.params;
    const { action, customerName, feedback } = req.body;

    if (!token) {
      return res.status(400).json({
        success: false,
        message: 'Invitation token is required',
      });
    }

    if (!action || !['accept', 'reject', 'request_changes'].includes(action)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid action. Must be one of: accept, reject, request_changes',
      });
    }

    const cleanCustomerName = (customerName || '').trim();
    if (!cleanCustomerName) {
      return res.status(400).json({
        success: false,
        message: 'Please provide your name to confirm your response',
      });
    }

    const agreement = await Agreement.findOne({ invitationToken: token.trim() });

    if (!agreement) {
      return res.status(404).json({
        success: false,
        message: 'Agreement invitation not found or link is invalid',
      });
    }

    if (agreement.isInvitationRevoked) {
      return res.status(410).json({
        success: false,
        message: 'This agreement link has been revoked by the merchant',
      });
    }

    if (agreement.invitationExpiresAt && new Date() > agreement.invitationExpiresAt) {
      return res.status(410).json({
        success: false,
        message: 'This agreement link has expired',
      });
    }

    const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';

    // Process customer action
    if (action === 'accept') {
      agreement.status = 'Confirmed';
      agreement.customerResponse = {
        status: 'accepted',
        respondedAt: new Date(),
        customerName: cleanCustomerName,
        feedback: feedback ? feedback.trim() : '',
        ipAddress: clientIp,
      };
    } else if (action === 'reject') {
      agreement.status = 'Cancelled';
      agreement.customerResponse = {
        status: 'rejected',
        respondedAt: new Date(),
        customerName: cleanCustomerName,
        feedback: feedback ? feedback.trim() : 'Declined by customer',
        ipAddress: clientIp,
      };
    } else if (action === 'request_changes') {
      agreement.status = 'Pending';
      agreement.customerResponse = {
        status: 'changes_requested',
        respondedAt: new Date(),
        customerName: cleanCustomerName,
        feedback: feedback ? feedback.trim() : 'Changes requested by customer',
        ipAddress: clientIp,
      };
    }

    await agreement.save();

    return res.status(200).json({
      success: true,
      message:
        action === 'accept'
          ? 'Agreement accepted and confirmed successfully'
          : action === 'reject'
          ? 'Agreement decline recorded'
          : 'Change request submitted to the merchant',
      data: agreement.toCustomerSafeObject(),
    });
  } catch (error) {
    console.error('Error in respondToAgreementInvitation:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to record customer response',
      error: error.message,
    });
  }
};

/**
 * POST /api/agreements/upload-slip
 * Upload a handwritten slip photograph and process via OCR
 */
export const uploadSlipAndExtract = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No photograph provided. Please select or drag a handwritten receipt image to upload.',
      });
    }

    const isMemoryUpload = !req.file.path && Buffer.isBuffer(req.file.buffer);
    const relativeImageUrl = isMemoryUpload
      ? `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`
      : `/uploads/slips/${req.file.filename}`;
    const ocrInput = isMemoryUpload ? req.file.buffer : req.file.path;
    const ocrResult = await ocrService.processSlipImage(ocrInput);
    const hasText = Boolean(ocrResult.rawText && ocrResult.rawText.trim().length > 0);

    return res.status(200).json({
      success: true,
      message: hasText
        ? 'Handwritten slip image processed with OCR successfully'
        : 'Slip photograph uploaded, but text could not be clearly extracted. Please review and fill in the details manually.',
      data: {
        imageUrl: relativeImageUrl,
        originalFilename: req.file.originalname,
        fileSize: req.file.size,
        mimeType: req.file.mimetype,
        uploadedAt: new Date().toISOString(),
        ocr: {
          rawText: ocrResult.rawText || '',
          confidence: ocrResult.confidence || 0,
          extractionStatus: ocrResult.extractionStatus || (hasText ? 'partial' : 'failed'),
          extractedFields: ocrResult.extractedFields || {},
          missingFields: ocrResult.missingFields || [],
          extractedFieldsList: ocrResult.extractedFieldsList || [],
        },
      },
    });
  } catch (error) {
    console.error('Error in uploadSlipAndExtract:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to process handwritten slip image',
      error: error.message,
    });
  }
};

/**
 * GET /api/agreements/ocr/status
 * Check OCR service operational status and engine configuration
 */
export const getOCRStatus = async (req, res) => {
  try {
    const status = ocrService.getOCRStatus();
    return res.status(200).json({
      success: true,
      data: status,
    });
  } catch (error) {
    console.error('Error in getOCRStatus:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to inspect OCR service status',
      error: error.message,
    });
  }
};
