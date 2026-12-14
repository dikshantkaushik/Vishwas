import mongoose from 'mongoose';
import crypto from 'crypto';

const generateAgreementId = () => {
  const today = new Date();
  const dateStr = today.toISOString().slice(0, 10).replace(/-/g, '');
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return `AGR-${dateStr}-${randomSuffix}`;
};

export const generateInvitationToken = () => {
  return crypto.randomBytes(24).toString('hex');
};

const agreementSchema = new mongoose.Schema(
  {
    agreementId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
      default: generateAgreementId,
    },

    // Secure, unpredictable invitation token for customer link access
    invitationToken: {
      type: String,
      unique: true,
      sparse: true,
      index: true,
      default: generateInvitationToken,
    },
    invitationExpiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // Default 30-day validity
      index: true,
    },
    isInvitationRevoked: {
      type: Boolean,
      default: false,
      index: true,
    },
    customerViewedAt: {
      type: Date,
      default: null,
    },

    // Customer Response Tracking
    customerResponse: {
      status: {
        type: String,
        enum: ['pending', 'accepted', 'rejected', 'changes_requested'],
        default: 'pending',
      },
      respondedAt: {
        type: Date,
        default: null,
      },
      customerName: {
        type: String,
        trim: true,
        default: '',
      },
      feedback: {
        type: String,
        trim: true,
        default: '',
      },
      ipAddress: {
        type: String,
        default: '',
      },
    },

    merchantName: {
      type: String,
      required: [true, 'Merchant business or personal name is required'],
      trim: true,
      minlength: [2, 'Merchant name must be at least 2 characters'],
    },
    merchantContact: {
      type: String,
      required: [true, 'Merchant contact number or email is required'],
      trim: true,
    },

    customerName: {
      type: String,
      required: [true, 'Customer name is required'],
      trim: true,
      minlength: [2, 'Customer name must be at least 2 characters'],
    },
    customerContact: {
      type: String,
      required: [true, 'Customer contact number or email is required'],
      trim: true,
    },

    transactionTitle: {
      type: String,
      required: [true, 'Transaction title is required'],
      trim: true,
      maxlength: [120, 'Transaction title cannot exceed 120 characters'],
    },
    workDescription: {
      type: String,
      required: [true, 'Detailed work or service description is required'],
      trim: true,
    },

    totalAmount: {
      type: Number,
      required: [true, 'Total agreed amount is required'],
      min: [0, 'Total amount cannot be negative'],
    },
    advanceAmount: {
      type: Number,
      default: 0,
      min: [0, 'Advance amount cannot be negative'],
    },
    remainingAmount: {
      type: Number,
      default: function () {
        const total = typeof this.totalAmount === 'number' ? this.totalAmount : 0;
        const advance = typeof this.advanceAmount === 'number' ? this.advanceAmount : 0;
        return Math.max(0, total - advance);
      },
      min: [0, 'Remaining amount cannot be negative'],
    },
    paymentTerms: {
      type: String,
      required: [true, 'Payment terms and schedule description are required'],
      trim: true,
    },

    // Timeline
    startDate: {
      type: Date,
      required: [true, 'Agreement start date is required'],
    },
    expectedCompletionDate: {
      type: Date,
      required: [true, 'Expected completion date is required'],
    },

    // Status of the Agreement Lifecycle
    status: {
      type: String,
      enum: {
        values: ['Draft', 'Pending', 'Confirmed', 'Completed', 'Cancelled', 'Rejected'],
        message: '{VALUE} is not a valid agreement status',
      },
      default: 'Pending',
    },

    // Associated Authenticated User / Merchant Owner
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
      default: null,
    },

    // Source Slip Reference & OCR Extraction Data
    sourceSlip: {
      imageUrl: {
        type: String,
        default: null,
      },
      originalFilename: {
        type: String,
        default: null,
      },
      uploadedAt: {
        type: Date,
        default: null,
      },
      ocrRawText: {
        type: String,
        default: '',
      },
      extractedFields: {
        type: mongoose.Schema.Types.Mixed,
        default: null,
      },
      extractionStatus: {
        type: String,
        enum: ['none', 'success', 'partial', 'failed'],
        default: 'none',
      },
      isReviewedByMerchant: {
        type: Boolean,
        default: false,
      },
    },
  },
  {
    timestamps: true,
  }
);

/**
 * Pre-save hook:
 * 1. Synchronizes remainingAmount with totalAmount and advanceAmount
 * 2. Ensures invitationToken exists
 */
agreementSchema.pre('save', function (next) {
  if (typeof this.totalAmount === 'number') {
    const advance = this.advanceAmount || 0;
    this.remainingAmount = Math.max(0, this.totalAmount - advance);
  }
  if (!this.invitationToken) {
    this.invitationToken = generateInvitationToken();
  }
  if (!this.invitationExpiresAt) {
    this.invitationExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  }
  next();
});

/**
 * Customer-safe object projection:
 * Excludes internal merchant IDs, DB internals, and raw OCR data.
 */
agreementSchema.methods.toCustomerSafeObject = function () {
  return {
    agreementId: this.agreementId,
    invitationToken: this.invitationToken,
    merchantName: this.merchantName,
    merchantContact: this.merchantContact,
    customerName: this.customerName,
    customerContact: this.customerContact,
    transactionTitle: this.transactionTitle,
    workDescription: this.workDescription,
    totalAmount: this.totalAmount,
    advanceAmount: this.advanceAmount,
    remainingAmount: this.remainingAmount,
    paymentTerms: this.paymentTerms,
    startDate: this.startDate,
    expectedCompletionDate: this.expectedCompletionDate,
    status: this.status,
    customerResponse: this.customerResponse,
    invitationExpiresAt: this.invitationExpiresAt,
    isInvitationRevoked: this.isInvitationRevoked,
    isExpired: this.invitationExpiresAt ? new Date() > this.invitationExpiresAt : false,
    sourceSlip: this.sourceSlip?.imageUrl
      ? {
          imageUrl: this.sourceSlip.imageUrl,
          uploadedAt: this.sourceSlip.uploadedAt,
        }
      : null,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

const Agreement = mongoose.model('Agreement', agreementSchema);

export default Agreement;
