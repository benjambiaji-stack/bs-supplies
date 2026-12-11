import pg from 'pg';
import env from './env.js';

const { Pool } = pg;

const pool = new Pool({
  host: env.PGHOST,
  port: env.PGPORT,
  database: env.PGDATABASE,
  user: env.PGUSER,
  password: env.PGPASSWORD,
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
  ssl: env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
});

export const query = (text, params) => pool.query(text, params);
export const queryOnClient = (client, text, params) => client.query(text, params);

export const testConnection = async () => {
  try {
    const res = await query('SELECT NOW() as now');
    console.log(`PostgreSQL connected successfully at ${res.rows[0].now}`);
  } catch (err) {
    console.error('PostgreSQL connection error:', err.message);
    // Do not process.exit(1) on Render, let it retry
  }
};

export default pool;
