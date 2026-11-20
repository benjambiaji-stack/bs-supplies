// Milestone 2C-1 verification. Read-only.
// Proves withTenantContext() correctly sets app.tenant_id
// and that SET LOCAL is scoped to the transaction (no pool leakage).
import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, '..', 'apps', 'api', '.env') });

const { withTenantContext } = await import('../apps/api/src/config/tenant-db.js');
const { default: pool, query } = await import('../apps/api/src/config/db.js');

const FAKE_TENANT_A = '00000000-0000-0000-0000-000000000001';
const FAKE_TENANT_B = '00000000-0000-0000-0000-000000000002';

console.log('=== 2C-1 T1: withTenantContext sets app.tenant_id ===');
const insideA = await withTenantContext(FAKE_TENANT_A, async (q) => {
  const r = await q("SELECT current_setting('app.tenant_id', true) AS ctx");
  return r.rows[0].ctx;
});
console.log('Inside A, ctx =', insideA);
console.log('Match tenant A:', insideA === FAKE_TENANT_A);

const insideB = await withTenantContext(FAKE_TENANT_B, async (q) => {
  const r = await q("SELECT current_setting('app.tenant_id', true) AS ctx");
  return r.rows[0].ctx;
});
console.log('Inside B, ctx =', insideB);
console.log('Match tenant B:', insideB === FAKE_TENANT_B);

console.log('');
console.log('=== 2C-1 T2: context does NOT leak through pool ===');
const outside = await query("SELECT current_setting('app.tenant_id', true) AS ctx");
console.log('Outside any withTenantContext, ctx =', JSON.stringify(outside.rows[0].ctx));
console.log('Leaked?', outside.rows[0].ctx !== null && outside.rows[0].ctx !== '');

console.log('');
console.log('=== 2C-1 T3: concurrent isolation ===');
const [concurrentA, concurrentB] = await Promise.all([
  withTenantContext(FAKE_TENANT_A, async (q) => {
    await q('SELECT pg_sleep(0.3)');
    const r = await q("SELECT current_setting('app.tenant_id', true) AS ctx");
    return r.rows[0].ctx;
  }),
  withTenantContext(FAKE_TENANT_B, async (q) => {
    await q('SELECT pg_sleep(0.3)');
    const r = await q("SELECT current_setting('app.tenant_id', true) AS ctx");
    return r.rows[0].ctx;
  }),
]);
console.log('Concurrent A sees:', concurrentA);
console.log('Concurrent B sees:', concurrentB);
console.log('Cross-contamination:', concurrentA === concurrentB && concurrentA !== null);

console.log('');
console.log('=== 2C-1 T4: rollback on error ===');
try {
  await withTenantContext(FAKE_TENANT_A, async (q) => {
    await q("SELECT current_setting('app.tenant_id', true)");
    throw new Error('intentional test error');
  });
  console.log('Error NOT propagated — unexpected');
} catch (err) {
  console.log('Error propagated correctly:', err.message);
}
// After rollback, tenant context must be cleared
const post = await query("SELECT current_setting('app.tenant_id', true) AS ctx");
console.log('After rollback, ctx =', JSON.stringify(post.rows[0].ctx));
console.log('Still cleared:', post.rows[0].ctx === null || post.rows[0].ctx === '');

console.log('');
console.log('=== Summary ===');
const allPass =
  insideA === FAKE_TENANT_A &&
  insideB === FAKE_TENANT_B &&
  (outside.rows[0].ctx === null || outside.rows[0].ctx === '') &&
  concurrentA !== concurrentB &&
  (post.rows[0].ctx === null || post.rows[0].ctx === '');
console.log('ALL CHECKS PASS:', allPass);

await pool.end();