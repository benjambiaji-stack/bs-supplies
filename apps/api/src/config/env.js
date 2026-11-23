import 'dotenv/config';

function required(name, { minLength = 1 } = {}) {
  const value = process.env[name];
  if (!value || value.trim() === '') {
    throw new Error(`Environment variable ${name} is required but not set.`);
  }
  if (value.length < minLength) {
    throw new Error(
      `Environment variable ${name} must be at least ${minLength} characters. Got ${value.length}.`
    );
  }
  return value;
}

function optional(name, fallback) {
  const value = process.env[name];
  return value && value.trim() !== '' ? value : fallback;
}

export const env = {
  NODE_ENV: optional('NODE_ENV', 'development'),
  API_PORT: Number(optional('API_PORT', '4000')),

  JWT_SECRET: required('JWT_SECRET', { minLength: 32 }),
  ACCESS_TOKEN_TTL: optional('ACCESS_TOKEN_TTL', '15m'),

  PGHOST: optional('PGHOST', 'localhost'),
  PGPORT: Number(optional('PGPORT', '5432')),
  PGDATABASE: optional('PGDATABASE', 'bs_supplies_dev'),
  PGUSER: required('PGUSER'),
  PGPASSWORD: required('PGPASSWORD'),

  CORS_ORIGINS: optional(
    'CORS_ORIGINS',
    'http://localhost:5173,http://localhost:4000'
  )
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),

  RATE_LIMIT_DISABLED: optional('RATE_LIMIT_DISABLED', 'false') === 'true',

  REFRESH_TOKEN_TTL_DAYS: Number(optional('REFRESH_TOKEN_TTL_DAYS', '7')),
  COOKIE_SECURE: optional('COOKIE_SECURE', 'false') === 'true',
  COOKIE_DOMAIN: optional('COOKIE_DOMAIN', ''),
};

export default env;