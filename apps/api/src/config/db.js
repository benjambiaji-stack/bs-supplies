import pg from 'pg';
import env from './env.js';

const { Pool } = pg;

// Force SSL for Render. The 'sslmode=require' in the connection string is often
// misinterpreted by node-postgres as 'verify-full', causing handshake failures.
// Using the ssl object with rejectUnauthorized: false explicitly encrypts without
// blocking on certificate verification, which is required for Render's internal certs.
const pool = new Pool({
  host: env.PGHOST,
  port: env.PGPORT,
  database: env.PGDATABASE,
  user: env.PGUSER,
  password: env.PGPASSWORD,
  ssl: env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
  // Keep-alive prevents Render from silently dropping idle connections
  keepAlive: true,
  keepAliveInitialDelayMillis: 10000,
});

export const query = (text, params) => pool.query(text, params);
export const queryOnClient = (client, text, params) => client.query(text, params);

export const testConnection = async () => {
  try {
    const res = await query('SELECT NOW() as now');
    console.log(`PostgreSQL connected successfully at ${res.rows[0].now}`);
  } catch (err) {
    console.error('PostgreSQL connection error:', err.message);
  }
};

export default pool;
