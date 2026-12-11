import pg from 'pg';
import env from './env.js';

const { Pool } = pg;

// Render requires SSL, and the connection string includes the host/port/user/pass.
// We append sslmode=require if it's not there to ensure SSL is negotiated properly.
let connectionString = env.DATABASE_URL;
if (env.NODE_ENV === 'production' && !connectionString.includes('sslmode=')) {
  connectionString += connectionString.includes('?') ? '&sslmode=require' : '?sslmode=require';
}

const pool = new Pool({
  connectionString: connectionString,
  ssl: env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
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
