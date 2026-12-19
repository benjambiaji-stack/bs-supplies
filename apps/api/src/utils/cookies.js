import env from '../config/env.js';

const COOKIE_NAME = 'bs_refresh_token';
const MAX_AGE_SECONDS = env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60;

function baseOptions() {
  const options = {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: 'lax',
    path: '/api/v1/auth',
    maxAge: MAX_AGE_SECONDS * 1000,
  };
  // Do NOT set Domain: on shared hosts (.onrender.com), the Public Suffix List
  // blocks setting a Domain cookie. A host-only cookie is what we want —
  // the browser stores it for the API host and sends it on every cross-origin
  // fetch to that host (credentials: 'include').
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

