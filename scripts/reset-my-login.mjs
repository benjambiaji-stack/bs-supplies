import dotenv from 'dotenv';
dotenv.config({ path: 'apps/api/.env' });
const { query } = await import('../apps/api/src/config/db.js');
const pool = (await import('../apps/api/src/config/db.js')).default;
const argon2 = (await import('argon2')).default;

const tenantId = '708a646d-f796-48f5-8e91-2b506155e57b'; // Demo tenant
const email = 'admin@demo.local';
const newPassword = 'sam1234';

const hash = await argon2.hash(newPassword, { type: argon2.argon2id });
await query('UPDATE users SET password_hash = $1 WHERE email = $2 AND tenant_id = $3', [hash, email, tenantId]);
console.log('Success! Password for ' + email + ' is now: ' + newPassword);
await pool.end();
