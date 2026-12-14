import pg from 'pg';
const { Client } = pg;
const c = new Client({
  connectionString: 'postgresql://bs_supplies_db_user:npvxPcXgCwEiwmcsAxbOQtsgkf59duB1@dpg-dcam8au8bjmc73aku590-a.frankfurt-postgres.render.com/bs_supplies_db',
  ssl: { rejectUnauthorized: false },
});
await c.connect();

const TID = 'ccf750a5-3188-4893-9962-3cb0302e27d0';

console.log('--- Existing branches for bssupplies ---');
await c.query("SET app.tenant_id = '" + TID + "'");
const before = await c.query('SELECT id, name, is_default, logo_url FROM branches');
before.rows.forEach(r => console.log(' ', r.id, '|', r.name, '| default:', r.is_default, '| logo:', r.logo_url));

console.log('--- Upserting toronto branch ---');
await c.query(
  `INSERT INTO branches (tenant_id, name, code, phone, is_active, is_default, logo_url)
   VALUES ($1, 'toronto', '001', '076849834983', true, true, '/logos/branch-toronto.png')
   ON CONFLICT (tenant_id, code) DO UPDATE SET logo_url = EXCLUDED.logo_url, is_default = true`,
  [TID]
);

console.log('--- After upsert ---');
const after = await c.query('SELECT id, name, is_default, logo_url FROM branches');
after.rows.forEach(r => console.log(' ', r.id, '|', r.name, '| default:', r.is_default, '| logo:', r.logo_url));

await c.end();
