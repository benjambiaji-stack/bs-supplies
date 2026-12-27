import pg from 'pg';
import env from './env.js';

const { Pool } = pg;

const pool = new Pool({
  host: env.PGHOST,
  port: env.PGPORT,
  database: env.PGDATABASE,
  user: env.PGUSER,
  password: env.PGPASSWORD,
  // Bigger pool — multiple tabs, chat polling, dashboard all share this
  max: 20,
  // Longer idle timeout — avoid connection teardown/reconnect churn
  idleTimeoutMillis: 60000,
  // Longer acquire timeout — under load, give the pool time to hand out a connection
  connectionTimeoutMillis: 10000,
  // SSL for Render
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
  }
};

export default pool;
