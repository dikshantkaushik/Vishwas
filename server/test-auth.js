import { signToken, verifyToken } from './src/utils/jwt.js';

console.log('--- Testing Native JWT Utilities ---');

const testPayload = {
  userId: '6543210abcdef12345678901',
  email: 'testmerchant@gmail.com',
};

const token = signToken(testPayload);
console.log('Generated JWT:', token);

const verified = verifyToken(token);
console.log('Decoded Payload:', verified);

if (verified && verified.userId === testPayload.userId && verified.email === testPayload.email) {
  console.log('✅ JWT sign & verify PASSED');
} else {
  console.error('❌ JWT verification FAILED');
  process.exit(1);
}

// Test tampered token
const tamperedToken = token.slice(0, -4) + 'abcd';
const tamperedVerified = verifyToken(tamperedToken);
if (tamperedVerified === null) {
  console.log('✅ Tampered token correctly rejected PASSED');
} else {
  console.error('❌ Tampered token was NOT rejected');
  process.exit(1);
}

console.log('--- All Auth Utility Tests Complete ---');
