import crypto from 'crypto';

/**
 * Securely hashes a plain-text password using Node.js built-in PBKDF2 (SHA-512)
 * Returns salt:hash format
 */
export const hashPassword = (password) => {
  if (!password || typeof password !== 'string') {
    throw new Error('Password string is required for hashing');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return `${salt}:${hash}`;
};

/**
 * Cryptographically verifies a plain-text password against a stored salt:hash string
 */
export const verifyPassword = (password, storedHash) => {
  if (!password || !storedHash || typeof storedHash !== 'string' || !storedHash.includes(':')) {
    return false;
  }
  const [salt, originalHash] = storedHash.split(':');
  if (!salt || !originalHash) return false;

  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(originalHash, 'hex'));
};
