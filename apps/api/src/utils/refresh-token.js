import crypto from 'node:crypto';

const TOKEN_PREFIX = 'rft_';
const TOKEN_BYTES = 32;

// Refresh token format: rft_<tenantUuid>_<43 base64url chars>
// The tenant UUID is embedded so the server can set app.tenant_id before
// querying user_sessions (needed once RLS is enabled in Milestone 2C-4).
// The tenant UUID is not a secret — the hash of the whole token is what
// must match the DB row.

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function generateRefreshToken(tenantId) {
  if (!tenantId || !UUID_RE.test(tenantId)) {
    throw new Error('generateRefreshToken requires a valid tenant UUID');
  }
  const random = crypto.randomBytes(TOKEN_BYTES).toString('base64url');
  return `${TOKEN_PREFIX}${tenantId.toLowerCase()}_${random}`;
}

export function hashRefreshToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function isValidRefreshTokenFormat(token) {
  if (typeof token !== 'string') return false;
  const parts = token.split('_');
  if (parts.length !== 3) return false;
  if (parts[0] !== 'rft') return false;
  if (!UUID_RE.test(parts[1])) return false;
  if (!/^[A-Za-z0-9_-]{43}$/.test(parts[2])) return false;
  return true;
}

export function extractTenantIdFromRefreshToken(token) {
  if (!isValidRefreshTokenFormat(token)) return null;
  return token.split('_')[1].toLowerCase();
}
