import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    googleId: {
      type: String,
      required: false,
      sparse: true,
      index: true,
    },
    password: {
      type: String,
      default: '',
    },
    authProvider: {
      type: String,
      enum: ['google', 'local'],
      default: 'local',
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    givenName: {
      type: String,
      trim: true,
      default: '',
    },
    familyName: {
      type: String,
      trim: true,
      default: '',
    },
    profileImage: {
      type: String,
      default: '',
    },
    // Maintained for backward compatibility with existing records
    picture: {
      type: String,
      default: '',
    },
    businessName: {
      type: String,
      trim: true,
      default: '',
    },
    businessCategory: {
      type: String,
      trim: true,
      default: '',
    },
    businessLocation: {
      type: String,
      trim: true,
      default: '',
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    // Maintained for backward compatibility with existing records
    contactPhone: {
      type: String,
      trim: true,
      default: '',
    },
    role: {
      type: String,
      enum: ['merchant', 'customer', 'admin'],
      default: 'merchant',
      index: true,
    },
    isProfileComplete: {
      type: Boolean,
      default: false,
      index: true,
    },
    lastLoginAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Pre-save hook: keep synced aliases
userSchema.pre('save', function (next) {
  // Sync profileImage and picture
  if (this.profileImage && !this.picture) {
    this.picture = this.profileImage;
  } else if (this.picture && !this.profileImage) {
    this.profileImage = this.picture;
  }

  // Sync phone and contactPhone
  if (this.phone && !this.contactPhone) {
    this.contactPhone = this.phone;
  } else if (this.contactPhone && !this.phone) {
    this.phone = this.contactPhone;
  }

  next();
});

// Helper to sanitize user object for client response
userSchema.methods.toSafeObject = function () {
  return {
    id: this._id,
    googleId: this.googleId,
    email: this.email,
    name: this.name,
    givenName: this.givenName,
    familyName: this.familyName,
    profileImage: this.profileImage || this.picture || '',
    picture: this.picture || this.profileImage || '',
    businessName: this.businessName || '',
    businessCategory: this.businessCategory || '',
    businessLocation: this.businessLocation || '',
    phone: this.phone || this.contactPhone || '',
    contactPhone: this.contactPhone || this.phone || '',
    role: this.role,
    isProfileComplete: Boolean(this.isProfileComplete),
    hasPassword: Boolean(this.password),
    authProvider: this.authProvider || (this.googleId ? 'google' : 'local'),
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
    lastLoginAt: this.lastLoginAt,
  };
};

const User = mongoose.model('User', userSchema);
export default User;
