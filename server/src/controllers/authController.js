import { OAuth2Client } from 'google-auth-library';
import User from '../models/User.js';
import { signToken } from '../utils/jwt.js';
import { hashPassword, verifyPassword } from '../utils/password.js';

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID || undefined);

/**
 * Cryptographically verify Google ID Token with Google's Identity Services
 * Checks token signature, audience, issuer, expiration, and claims.
 */
export const verifyGoogleIdToken = async (idToken) => {
  if (!idToken || typeof idToken !== 'string') {
    throw new Error('A valid Google ID token credential string is required');
  }

  // Support local test mock strictly in test mode with special prefix
  if (process.env.NODE_ENV === 'test' && idToken.startsWith('test_google_token:')) {
    const rawData = idToken.replace('test_google_token:', '');
    const parsed = JSON.parse(Buffer.from(rawData, 'base64').toString('utf8'));
    return {
      googleId: parsed.sub || parsed.googleId || 'mock_google_id_123',
      email: (parsed.email || '').toLowerCase().trim(),
      name: parsed.name || 'Test Merchant',
      givenName: parsed.givenName || 'Test',
      familyName: parsed.familyName || 'Merchant',
      picture: parsed.picture || '',
      emailVerified: true,
    };
  }

  const configuredClientId = process.env.GOOGLE_CLIENT_ID ? process.env.GOOGLE_CLIENT_ID.trim() : null;

  try {
    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: configuredClientId || undefined,
    });

    const payload = ticket.getPayload();
    if (!payload) {
      throw new Error('Google verification returned empty payload claims');
    }

    if (!payload.sub) {
      throw new Error('Google credential does not contain a verified subject identifier (sub)');
    }

    if (!payload.email) {
      throw new Error('Google credential does not contain an email address');
    }

    return {
      googleId: payload.sub,
      email: payload.email.toLowerCase().trim(),
      name: payload.name || `${payload.given_name || ''} ${payload.family_name || ''}`.trim() || 'Vishwas Merchant',
      givenName: payload.given_name || '',
      familyName: payload.family_name || '',
      picture: payload.picture || '',
      emailVerified: Boolean(payload.email_verified),
    };
  } catch (verifyError) {
    console.error('[Google Verification Failed]:', verifyError.message);
    throw new Error(`Google token verification failed: ${verifyError.message}`);
  }
};

/**
 * Authenticate with Google
 * Handles both Case A (Existing Merchant) and Case B (New Merchant)
 * POST /api/auth/google
 */
export const loginWithGoogle = async (req, res) => {
  try {
    const { credential } = req.body;

    if (!credential || typeof credential !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Missing or invalid Google ID token credential. Direct profile injection is not permitted.',
      });
    }

    // Cryptographically verify token
    let googleUser;
    try {
      googleUser = await verifyGoogleIdToken(credential);
    } catch (tokenErr) {
      return res.status(401).json({
        success: false,
        message: tokenErr.message || 'Google ID token signature could not be verified by Google Identity Services',
      });
    }

    const { googleId, email, name, givenName, familyName, picture } = googleUser;

    // Check whether this Google account or email already exists in MongoDB
    let user = await User.findOne({
      $or: [{ googleId }, { email }],
    });

    let isNewUser = false;

    if (user) {
      // Case A: Existing Merchant
      // Ensure Google ID is linked (in case previously registered with email)
      user.googleId = googleId;
      user.name = name || user.name;
      if (givenName) user.givenName = givenName;
      if (familyName) user.familyName = familyName;
      if (picture) {
        user.picture = picture;
        user.profileImage = picture;
      }
      user.lastLoginAt = new Date();

      // If existing user already has a business name and contact, mark profile complete
      if (user.businessName && (user.phone || user.contactPhone)) {
        user.isProfileComplete = true;
      }

      await user.save();
    } else {
      // Case B: New Merchant
      isNewUser = true;
      user = await User.create({
        googleId,
        email,
        name,
        givenName,
        familyName,
        picture,
        profileImage: picture,
        businessName: '',
        businessCategory: '',
        businessLocation: '',
        phone: '',
        contactPhone: '',
        role: 'merchant', // Automatically assign merchant role
        isProfileComplete: false, // Redirect to profile setup
        lastLoginAt: new Date(),
      });
    }

    // Issue Application Session Token (7-day validity)
    const token = signToken({
      userId: user._id.toString(),
      email: user.email,
      role: user.role,
    });

    // Set secure HTTP-only session cookie
    res.cookie('vishwas_session', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    return res.status(200).json({
      success: true,
      message: isNewUser
        ? 'Merchant registered successfully. Please complete your profile.'
        : 'Welcome back! Merchant signed in successfully.',
      isNewUser,
      isProfileComplete: Boolean(user.isProfileComplete),
      token,
      user: user.toSafeObject(),
    });
  } catch (error) {
    console.error('[Google Auth Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to process Google authentication',
      error: process.env.NODE_ENV === 'production' ? null : error.message,
    });
  }
};

/**
 * Retrieve current logged-in user details
 * GET /api/auth/me
 */
export const getCurrentUser = async (req, res) => {
  try {
    return res.status(200).json({
      success: true,
      user: req.user.toSafeObject(),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch current user profile',
    });
  }
};

/**
 * Update merchant profile (name, business name, category, phone, location)
 * PUT /api/auth/profile
 */
export const updateProfile = async (req, res) => {
  try {
    const {
      name,
      businessName,
      businessCategory,
      businessLocation,
      phone,
      contactPhone,
      currentPassword,
      newPassword,
    } = req.body;

    const user = req.user;

    // Security check: users cannot modify their own role, googleId, or email
    if (req.body.role || req.body.googleId || req.body.email) {
      return res.status(403).json({
        success: false,
        message: 'Security error: Cannot modify role, email, or Google identity directly',
      });
    }

    // Optional password update
    if (newPassword) {
      if (typeof newPassword !== 'string' || newPassword.length < 6) {
        return res.status(400).json({
          success: false,
          message: 'New password must be at least 6 characters long',
        });
      }

      // If user already has a password set, verify currentPassword
      if (user.password) {
        if (!currentPassword) {
          return res.status(400).json({
            success: false,
            message: 'Current password is required to change password',
          });
        }
        const isMatch = verifyPassword(currentPassword, user.password);
        if (!isMatch) {
          return res.status(400).json({
            success: false,
            message: 'Current password is incorrect',
          });
        }
      }

      user.password = hashPassword(newPassword);
    }

    if (name && typeof name === 'string' && name.trim()) {
      user.name = name.trim();
    }

    if (businessName !== undefined) {
      user.businessName = businessName.trim();
    }

    if (businessCategory !== undefined) {
      user.businessCategory = businessCategory.trim();
    }

    if (businessLocation !== undefined) {
      user.businessLocation = businessLocation.trim();
    }

    const cleanPhone = (phone || contactPhone || '').trim();
    if (cleanPhone) {
      user.phone = cleanPhone;
      user.contactPhone = cleanPhone;
    }

    // Determine if profile completion criteria is met
    // Mandatory for complete profile: Business name and Phone number
    if (user.businessName && user.businessName.length >= 2 && (user.phone || user.contactPhone)) {
      user.isProfileComplete = true;
    }

    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Merchant profile updated successfully',
      isProfileComplete: user.isProfileComplete,
      user: user.toSafeObject(),
    });
  } catch (error) {
    console.error('[Update Profile Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update merchant profile',
      error: error.message,
    });
  }
};

/**
 * Logout current user and clear session cookie
 * POST /api/auth/logout
 */
export const logout = async (req, res) => {
  res.clearCookie('vishwas_session', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
  });

  return res.status(200).json({
    success: true,
    message: 'Logged out successfully',
  });
};

/**
 * Sign in with Email / Gmail and Password directly
 * POST /api/auth/login
 */
export const loginWithEmail = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide both your email address and password.',
      });
    }

    const cleanEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: cleanEmail });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'No account found with this email. Please check your email or create an account.',
      });
    }

    // If user has no password set (e.g. originally signed up with Google)
    if (!user.password) {
      return res.status(400).json({
        success: false,
        message: 'This account was originally created with Google. Please use "Continue with Google" or set a password by registering.',
      });
    }

    const isMatch = verifyPassword(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid password. Please check your password and try again.',
      });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = signToken({
      userId: user._id.toString(),
      email: user.email,
      role: user.role,
    });

    res.cookie('vishwas_session', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.status(200).json({
      success: true,
      message: `Welcome back, ${user.name}!`,
      isNewUser: false,
      isProfileComplete: Boolean(user.isProfileComplete),
      user: user.toSafeObject(),
      token,
    });
  } catch (err) {
    console.error('[Email Login Error]:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to sign in. Please try again.',
    });
  }
};

/**
 * Register with Email / Gmail and Password directly
 * POST /api/auth/register
 */
export const registerWithEmail = async (req, res) => {
  try {
    const { email, password, name } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide both your email address and password.',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.',
      });
    }

    const cleanEmail = email.toLowerCase().trim();
    let existingUser = await User.findOne({ email: cleanEmail });

    if (existingUser) {
      // If user was created with Google but has no password yet, allow setting a password
      if (!existingUser.password) {
        existingUser.password = hashPassword(password);
        if (name && !existingUser.name) existingUser.name = name.trim();
        existingUser.lastLoginAt = new Date();
        await existingUser.save();

        const token = signToken({
          userId: existingUser._id.toString(),
          email: existingUser.email,
          role: existingUser.role,
        });

        res.cookie('vishwas_session', token, {
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
          maxAge: 7 * 24 * 60 * 60 * 1000,
        });

        return res.status(200).json({
          success: true,
          message: 'Password set and signed in successfully!',
          isNewUser: false,
          isProfileComplete: Boolean(existingUser.isProfileComplete),
          user: existingUser.toSafeObject(),
          token,
        });
      }

      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists. Please sign in instead.',
      });
    }

    // Auto-generate clean displayName if not supplied
    const fallbackName = cleanEmail.split('@')[0].replace(/[._-]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) || 'Merchant';
    const displayName = (name && name.trim()) || fallbackName;

    const hashedPassword = hashPassword(password);

    const newUser = await User.create({
      email: cleanEmail,
      name: displayName,
      password: hashedPassword,
      authProvider: 'local',
      role: 'merchant',
      isProfileComplete: false,
      lastLoginAt: new Date(),
    });

    const token = signToken({
      userId: newUser._id.toString(),
      email: newUser.email,
      role: newUser.role,
    });

    res.cookie('vishwas_session', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.status(201).json({
      success: true,
      message: 'Merchant account registered successfully!',
      isNewUser: true,
      isProfileComplete: false,
      user: newUser.toSafeObject(),
      token,
    });
  } catch (err) {
    console.error('[Email Register Error]:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to create account. Please try again.',
    });
  }
};
