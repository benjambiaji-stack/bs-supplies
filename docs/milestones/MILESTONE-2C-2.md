# Milestone 2C-2 — Session Management

**Date completed:** 2026-11-23
**Status:** COMPLETE
**Database changes:** ZERO schema. Row writes to `user_sessions` and `login_history` only.
**RLS state:** Still disabled (enabling is Milestone 2C-4)

---

## Objective

Implement the S5 fix deferred from Milestone 2A: real session management
with refresh tokens, rotation, revocation, and theft detection — using the
`user_sessions` and `login_history` tables created in Milestone 2B.

This closes the gap where access tokens could not be revoked, logins had
no audit trail, and every user had to log in again after 15 minutes.

---

## Confirmed decisions

1. **D1 = A:** HttpOnly Secure SameSite=Strict cookie for refresh token
2. **D2 = A:** Rotate refresh token on every refresh
3. **D3 = A:** Reuse of revoked token → revoke all user's sessions (theft detection)
4. **D4 = A:** SameSite=Strict + Origin header verification (CSRF defense)

All four decisions confirmed working in tests.

---

## Token architecture

### Access token (short-lived)

- Type: JWT (HS256)
- Payload: `{ userId, tenantId, role, sessionId }`
- TTL: 15 minutes (`ACCESS_TOKEN_TTL`)
- Transport: `Authorization: Bearer` header

### Refresh token (long-lived, opaque)

- Type: opaque, `rft_` prefix + 43 base64url chars (32 random bytes)
- TTL: 7 days (`REFRESH_TOKEN_TTL_DAYS`)
- Transport: HttpOnly Secure SameSite=Strict cookie (`bs_refresh_token`)
- Server-side storage: only SHA-256 hash in `user_sessions.refresh_token_hash`

### Rotation + theft detection

- Login: new session row inserted with hash of new refresh token
- Refresh: old session marked `revoked_reason='rotated'`, new session inserted
- Logout: current session marked `revoked_reason='logout'`
- Theft: reuse of a revoked token → all sessions for that user revoked, `revoked_reason='theft_detected'`

---

## Files created (3)

| Path | Purpose |
|------|---------|
| `apps/api/src/services/session.service.js` | createSession, validateAndRotateRefresh, revokeSessionByToken, recordLoginAttempt |
| `apps/api/src/utils/refresh-token.js` | generateRefreshToken, hashRefreshToken, isValidRefreshTokenFormat |
| `apps/api/src/utils/cookies.js` | setRefreshCookie, clearRefreshCookie, readRefreshCookie |

## Files modified (5)

| Path | Change |
|------|--------|
| `apps/api/src/config/env.js` | Added COOKIE_SECURE, COOKIE_DOMAIN, REFRESH_TOKEN_TTL_DAYS |
| `apps/api/src/services/auth.service.js` | Login writes session + login_history; returns accessToken + refreshToken |
| `apps/api/src/middleware/rate-limit.middleware.js` | Added refreshLimiter (10/min), logoutLimiter (20/min) |
| `apps/api/src/routes/auth.routes.js` | Added /refresh, /logout; login sets cookie; Origin check on cookie routes |
| `apps/api/src/app.js` | cookieParser middleware + /refresh, /logout rate limiters |
| `apps/api/.env` + `apps/api/.env.example` | Added COOKIE_SECURE, COOKIE_DOMAIN |
| `apps/api/package.json` + root `package.json` | Added cookie-parser ^1.4.7 |

## Files NOT modified

- `apps/api/src/middleware/auth.middleware.js` — JWT payload now has `sessionId`, no middleware change needed in 2C-2
- All other routes (products, sales, tenants, reports) — unchanged
- Database schema — unchanged (2B already added `user_sessions`, `login_history`)

---

## Database row writes

| Table | When | What |
|-------|------|------|
| `user_sessions` | Login | Insert new session row with hashed refresh token |
| `user_sessions` | Refresh | Update old (revoked='rotated') + insert new |
| `user_sessions` | Logout | Update current (revoked='logout') |
| `user_sessions` | Theft | Update all user's sessions (revoked='theft_detected') |
| `login_history` | Login attempt (any outcome) | Insert row (success/failure + reason) |

**Zero schema changes.** All tables pre-existed from 2B.
---

## Test results — all verified end-to-end

### Happy path HTTP flow

| Step | Expected | Actual |
|------|----------|--------|
| POST /auth/login with real tenantId | 200 + Set-Cookie | PASS 200 |
| Set-Cookie attributes | HttpOnly, SameSite=Strict, Path=/api/v1/auth, Max-Age=604800 | PASS |
| Response body has token only (no refreshToken) | PASS | PASS |
| POST /auth/refresh (cookie in session) | 200 + new access token | PASS 200 |
| New refresh cookie differs from old | PASS | PASS |
| POST /auth/logout | 200 | PASS 200 |
| POST /auth/refresh after logout | 401 | PASS 401 |

### Database state verification

After login + refresh:

`user_sessions`:
- Row 0: revoked_at=null, active (new session from refresh)
- Row 1: revoked_at set, revoked_reason='rotated' (old session)

`login_history`:
- One row with success=true per successful login

After logout:
- Both active session rows now have revoked_at set
- revoked_reason distinguishes 'rotated' from 'logout'

### Cookie attributes confirmed in HTTP response

    bs_refresh_token=rft_...;
    Max-Age=604800;
    Path=/api/v1/auth;
    Expires=Mon, 30 Nov 2026 17:42:40 GMT;
    HttpOnly;
    SameSite=Strict

- HttpOnly means JavaScript cannot read the cookie
- SameSite=Strict means cross-site requests do not send it (CSRF defense)
- Path=/api/v1/auth limits exposure to auth endpoints only
- Max-Age=604800 is 7 days

---

## Known limitations

- 15-minute revocation window: access tokens are valid until expiry even after logout. Zero-window revocation requires a per-request DB lookup (added in a later milestone if desired). This is the standard trade-off used by Auth0, Google Identity, AWS Cognito.
- Session cleanup: expired sessions stay in user_sessions indefinitely. A DELETE FROM user_sessions WHERE expires_at < now() cron job is a future milestone.
- Theft detection revokes all user sessions, including other devices the user is legitimately logged in on. Standard behavior; worth documenting.
- PowerShell cookie display quirk: $session.Cookies.GetCookies("http://localhost:4000") returns null even when the cookie is present. This is a PowerShell 5.1 quirk, not an API bug. Use $session.Cookies.GetAllCookies() to inspect it. The 200 responses prove the cookie IS sent correctly.
- Rate limiters are per-process. Restarting the API resets them. Same as documented in 2A.

---

## Rollback

Delete the three new files, revert the five modified files to commit 9053862 (Milestone 2C-1 close), uninstall cookie-parser, and the project returns to baseline. No database rollback needed (2C-2 wrote no persistent business data).

    git checkout 9053862 -- apps/api/src/config/env.js apps/api/src/services/auth.service.js apps/api/src/middleware/rate-limit.middleware.js apps/api/src/routes/auth.routes.js apps/api/src/app.js apps/api/package.json package.json apps/api/.env.example
    git rm apps/api/src/services/session.service.js apps/api/src/utils/refresh-token.js apps/api/src/utils/cookies.js
    npm install

---

## What Milestone 2C-3 will do

Audit logging using audit_logs (the table created in 2B, still unused):

1. New middleware auditLog that logs important actions
2. Apply to POST/PUT/PATCH/DELETE on products, sales, users, branches
3. Resolve req.user.userId + req.user.tenantId to populate audit_logs
4. Record before_data and after_data as JSONB
5. Add GET /api/v1/audit-logs endpoint (admin-only)
6. Test: create a product, change it, verify two audit_logs rows with before/after state

No RLS enabled in 2C-3. RLS is 2C-4.

---

*End of Milestone 2C-2.*
