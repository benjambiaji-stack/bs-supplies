import dotenv from 'dotenv';
dotenv.config({ path: 'apps/api/.env' });
const { query } = await import('../apps/api/src/config/db.js');
const { withTenantContext } = await import('../apps/api/src/config/tenant-db.js');
const { seedRolesForTenant } = await import('../apps/api/src/services/role-seed.service.js');
const pool = (await import('../apps/api/src/config/db.js')).default;

const tenants = (await query('SELECT id FROM tenants')).rows;
for (const { id: tid } of tenants) {
  await withTenantContext(tid, (q) => seedRolesForTenant(q, tid));
  console.log('seeded tenant', tid);
}
await pool.end();
