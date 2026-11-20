// Runs a set of queries inside a transaction with app.tenant_id set to the
// given tenantId. This is the mechanism that will allow RLS policies (created
// in Milestone 2B, currently disabled) to isolate tenants correctly when they
// are enabled in Milestone 2C-4.
//
// USAGE:
//   const result = await withTenantContext(tenantId, async (q) => {
//     const r = await q('SELECT * FROM products WHERE tenant_id = $1', [tenantId]);
//     return r.rows;
//   });
//
// `q` is bound to a specific pooled connection. Any query run through it
// inherits the app.tenant_id setting. Queries run through the pool-wide
// `query()` helper do NOT inherit it — that is intentional, so the code has
// to be explicit about which queries belong inside a tenant-scoped transaction.
//
// NOTE on set_config vs SET LOCAL:
//   PostgreSQL's `SET LOCAL` statement does NOT accept query parameters.
//   `SET LOCAL app.tenant_id = $1` fails with a syntax error.
//   `set_config(name, value, is_local)` is a function that DOES accept
//   parameters, and with is_local=true it is transaction-scoped exactly like
//   SET LOCAL. This is the standard, safe way to set a parameterized
//   transaction-local configuration value.

import pool from './db.js';

export async function withTenantContext(tenantId, fn) {
  if (!tenantId || typeof tenantId !== 'string') {
    throw new Error('withTenantContext requires a non-empty tenantId string');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // set_config('app.tenant_id', <value>, true) — same as SET LOCAL,
    // but parameterized so the tenantId cannot be misinterpreted as SQL.
    await client.query('SELECT set_config($1, $2, true)', ['app.tenant_id', tenantId]);

    const q = (text, params) => client.query(text, params);
    const result = await fn(q);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackErr) {
      console.error('tenant-db: ROLLBACK failed', rollbackErr.message);
    }
    throw err;
  } finally {
    client.release();
  }
}

export default withTenantContext;