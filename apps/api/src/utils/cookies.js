import env from '../config/env.js';

const COOKIE_NAME = 'bs_refresh_token';
const MAX_AGE_SECONDS = env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60;

function baseOptions() {
  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: 'lax',
    path: '/',
    maxAge: MAX_AGE_SECONDS * 1000,
  };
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
