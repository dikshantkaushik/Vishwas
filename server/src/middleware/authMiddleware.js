import { verifyToken } from '../utils/jwt.js';
import User from '../models/User.js';

/**
 * Extract JWT token from cookie or Authorization header
 */
const extractToken = (req) => {
  // Check HTTP-only cookie first
  if (req.cookies && req.cookies.vishwas_session) {
    return req.cookies.vishwas_session;
  }

  // Fallback to Authorization: Bearer <token> header
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.split(' ')[1];
  }

  return null;
};

/**
 * Protect routes - requires a valid session token and active user
 */
export const requireAuth = async (req, res, next) => {
  const token = extractToken(req);

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Access denied: Authentication session required. Please sign in.',
    });
  }

  const decoded = verifyToken(token);

  if (!decoded || !decoded.userId) {
    return res.status(401).json({
      success: false,
      message: 'Authentication session expired or invalid. Please sign in again.',
    });
  }

  try {
    const user = await User.findById(decoded.userId);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User account not found or has been deactivated',
      });
    }

    req.user = user;
    next();
  } catch (error) {
    console.error('[Auth Middleware Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Authentication verification failed due to internal error',
    });
  }
};

/**
 * Role-Based Access Control (RBAC) middleware
 * Ensures the authenticated user has one of the allowed roles.
 */
export const requireRole = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required before checking role authorization',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied: This action requires one of the following roles: [${allowedRoles.join(', ')}]`,
      });
    }

    next();
  };
};

/**
 * Convenience middleware for merchant-only operations
 */
export const requireMerchant = [requireAuth, requireRole('merchant', 'admin')];

/**
 * Optional Auth - extracts user if session exists, continues otherwise without blocking
 */
export const optionalAuth = async (req, res, next) => {
  const token = extractToken(req);

  if (!token) {
    return next();
  }

  const decoded = verifyToken(token);

  if (decoded && decoded.userId) {
    try {
      const user = await User.findById(decoded.userId);
      if (user) {
        req.user = user;
      }
    } catch (_) {
      // Continue silently if user lookup fails
    }
  }

  next();
};
