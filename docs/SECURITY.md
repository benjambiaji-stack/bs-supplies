# Security — production readiness

Everything below is a dev placeholder that must change before production.

## Must change

1. JWT_SECRET — generate 48+ random bytes:
   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
   Rotating invalidates all access tokens (users re-login).
2. PGPASSWORD / DATABASE_URL — set a strong bs_app password via
   ALTER ROLE bs_app WITH PASSWORD '<new>'; and update apps/api/.env.
3. COOKIE_SECURE=true — only when serving over HTTPS.
4. COOKIE_DOMAIN — set to the API domain when web and API differ.
5. CORS_ORIGINS — replace localhost with real web origin(s). Never "*".
6. TENANT_REQUEST_KEY — rotate, or remove the /auth/signup route.
7. NODE_ENV=production.

## TLS

Reverse proxy (Caddy/Nginx) terminates TLS. Refresh cookie is HttpOnly +
SameSite=Strict; COOKIE_SECURE=true enforces HTTPS-only.

## Database

bs_app is not superuser, cannot BYPASSRLS, cannot ALTER TABLE.
RLS is ENABLED + FORCED on 11 tenant-scoped tables.
Tenant context via set_config('app.tenant_id', ..., true) inside withTenantContext.
pg_hba.conf should require scram-sha-256 for bs_app from non-localhost.

## Rate limits (already active)

login 5/min, refresh 10/min, logout 20/min, auth 20/min, tenants 3/hour,
general /api/v1 300/min.

## Audit

Every mutation writes to audit_logs (requestId, userId, tenantId, before/after).
Never throws.
