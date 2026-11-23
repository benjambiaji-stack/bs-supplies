// Refresh token generation and hashing.
//
// Refresh tokens are OPAQUE — random bytes encoded as base64url, prefixed
// with "rft_". They are NEVER stored in the database in plaintext. Only the
// SHA-256 hash is stored (in user_sessions.refresh_token_hash). This means
// a database compromise yields hashes, not usable tokens.
//
// Format: rft_<43 base64url chars>
//   - 32 random bytes = 256 bits of entropy
//   - base64url without padding = 43 chars
//   - prefix helps distinguish refresh tokens in logs

import crypto from 'node:crypto';

const TOKEN_PREFIX = 'rft_';
const TOKEN_BYTES = 32; // 32 random bytes = 256 bits

export function generateRefreshToken() {
  const random = crypto.randomBytes(TOKEN_BYTES).toString('base64url');
  return TOKEN_PREFIX + random;
}

export function hashRefreshToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function isValidRefreshTokenFormat(token) {
  if (typeof token !== 'string') return false;
  if (!token.startsWith(TOKEN_PREFIX)) return false;
  // After the prefix, expect 43 base64url characters (32 bytes → 43 chars no padding)
  const body = token.slice(TOKEN_PREFIX.length);
  return /^[A-Za-z0-9_-]{43}$/.test(body);
}