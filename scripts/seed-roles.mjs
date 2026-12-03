import dotenv from 'dotenv';
dotenv.config({ path: 'apps/api/.env' });
const { query } = await import('../apps/api/src/config/db.js');
const { withTenantContext } = await import('../apps/api/src/config/tenant-db.js');
const pool = (await import('../apps/api/src/config/db.js')).default;

const ROLES = [
  { name: 'owner', display: 'Owner', desc: 'Full access' },
  { name: 'admin', display: 'Admin', desc: 'Administrator' },
  { name: 'manager', display: 'Manager', desc: 'Day-to-day operations' },
  { name: 'seller', display: 'Seller', desc: 'Point of sale' },
  { name: 'storekeeper', display: 'Storekeeper', desc: 'Inventory + purchases' },
  { name: 'accountant', display: 'Accountant', desc: 'Financial oversight' },
];

const GRANTS = {
  owner: 'ALL',
  admin: 'ALL',
  manager: ['products:view','products:create','products:edit','products:archive','sales:view','sales:create','sales:cancel','stock:view','stock:add','stock:adjust','reports:view','branches:manage','audit:view','customers:view','customers:edit','suppliers:view'],
  seller: ['products:view','sales:create','sales:view','customers:view'],
  storekeeper: ['products:view','products:create','products:edit','stock:view','stock:add','stock:adjust','purchases:view','purchases:create','suppliers:view','suppliers:edit'],
  accountant: ['financials:view','reports:view','sales:view','purchases:view','suppliers:view'],
};

const allPerms = (await query('SELECT id, code FROM permissions')).rows;
const byCode = Object.fromEntries(allPerms.map(p => [p.code, p.id]));

const tenants = (await query('SELECT id FROM tenants')).rows;
for (const { id: tid } of tenants) {
  await withTenantContext(tid, async (q) => {
    for (const role of ROLES) {
      const existing = await q('SELECT id FROM roles WHERE tenant_id = $1 AND name = $2', [tid, role.name]);
      let roleId = existing.rows[0]?.id;
      if (!roleId) {
        const r = await q(
          'INSERT INTO roles (tenant_id, name, display_name, description, is_system) VALUES ($1,$2,$3,$4,true) RETURNING id',
          [tid, role.name, role.display, role.desc]
        );
        roleId = r.rows[0].id;
      }
      const grantCodes = GRANTS[role.name] === 'ALL' ? allPerms.map(p => p.code) : GRANTS[role.name];
      for (const code of grantCodes) {
        const pid = byCode[code];
        if (!pid) continue;
        await q(
          'INSERT INTO role_permissions (role_id, permission_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',
          [roleId, pid]
        );
      }
    }
  });
  console.log('seeded tenant', tid);
}
await pool.end();
