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

export const seedRolesForTenant = async (q, tenantId) => {
  const perms = await q('SELECT id, code FROM permissions');
  const byCode = Object.fromEntries(perms.rows.map((p) => [p.code, p.id]));
  const allCodes = perms.rows.map((p) => p.code);

  for (const role of ROLES) {
    const existing = await q('SELECT id FROM roles WHERE tenant_id = $1 AND name = $2', [tenantId, role.name]);
    let roleId = existing.rows[0]?.id;
    if (!roleId) {
      const r = await q(
        'INSERT INTO roles (tenant_id, name, display_name, description, is_system) VALUES ($1,$2,$3,$4,true) RETURNING id',
        [tenantId, role.name, role.display, role.desc]
      );
      roleId = r.rows[0].id;
    }
    const codes = GRANTS[role.name] === 'ALL' ? allCodes : GRANTS[role.name];
    for (const code of codes) {
      const pid = byCode[code];
      if (!pid) continue;
      await q(
        'INSERT INTO role_permissions (role_id, permission_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',
        [roleId, pid]
      );
    }
  }
};
