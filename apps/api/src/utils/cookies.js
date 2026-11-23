// Cookie helpers for the refresh token.
//
// Cookie attributes:
//   HttpOnly      — JavaScript cannot read it (XSS-resistant)
//   Secure        — only sent over HTTPS (disabled in development)
//   SameSite=Strict — not sent on cross-site requests (CSRF-resistant)
//   Path=/api/v1/auth — only sent to auth endpoints (minimal exposure)
//   Max-Age       — matches refresh token TTL (7 days default)

import env from '../config/env.js';

const COOKIE_NAME = 'bs_refresh_token';
const MAX_AGE_SECONDS = env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60;

function baseOptions() {
  const options = {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: 'strict',
    path: '/api/v1/auth',
    maxAge: MAX_AGE_SECONDS * 1000, // ms
  };
  if (env.COOKIE_DOMAIN) {
    options.domain = env.COOKIE_DOMAIN;
  }
  return options;
}

export function setRefreshCookie(res, refreshToken) {
  res.cookie(COOKIE_NAME, refreshToken, baseOptions());
}

export function clearRefreshCookie(res) {
  res.clearCookie(COOKIE_NAME, { ...baseOptions(), maxAge: undefined });
}

export function readRefreshCookie(req) {
  if (!req.cookies) return null;
  const value = req.cookies[COOKIE_NAME];
  return value || null;
}

export const REFRESH_COOKIE_NAME = COOKIE_NAME;