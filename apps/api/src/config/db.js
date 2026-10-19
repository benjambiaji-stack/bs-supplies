import pg from 'pg';
import 'dotenv/config';

// We use a connection pool. A pool reuses connections,
// which is much faster than opening a new connection for every request.
const { Pool } = pg;

const pool = new Pool({
  host: process.env.PGHOST,
  port: process.env.PGPORT,
  database: process.env.PGDATABASE,
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD,
  // Set max connections and timeouts for safety
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// Export a query function to use in our repositories
export const query = (text, params) => pool.query(text, params);

// A helper to test the connection on startup
export const testConnection = async () => {
  try {
    const res = await query('SELECT NOW() as now');
    console.log(`✅ PostgreSQL connected successfully at ${res.rows[0].now}`);
  } catch (err) {
    console.error('❌ PostgreSQL connection error:', err.message);
    process.exit(1); // Stop the server if the DB fails
  }
};

export default pool;
