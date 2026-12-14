import pg from 'pg';
const { Client } = pg;
const c = new Client({
  connectionString: 'postgresql://bs_supplies_db_user:npvxPcXgCwEiwmcsAxbOQtsgkf59duB1@dpg-dcam8au8bjmc73aku590-a.frankfurt-postgres.render.com/bs_supplies_db',
  ssl: { rejectUnauthorized: false },
});
await c.connect();
const TID = 'ccf750a5-3188-4893-9962-3cb0302e27d0';
await c.query("SET app.tenant_id = '" + TID + "'");

console.log('1. Deleting all piston rows...');
const del = await c.query("DELETE FROM products WHERE sku = 'piston 001' RETURNING id");
console.log('   deleted:', del.rowCount);

console.log('2. Backfilling any remaining NULL branch_id to toronto...');
const tb = await c.query("SELECT id FROM branches WHERE name = 'toronto' LIMIT 1");
const torontoId = tb.rows[0].id;
const bk = await c.query('UPDATE products SET branch_id = $1 WHERE branch_id IS NULL RETURNING id', [torontoId]);
console.log('   backfilled:', bk.rowCount);

console.log('3. Setting branch_id NOT NULL...');
await c.query('ALTER TABLE products ALTER COLUMN branch_id SET NOT NULL');

console.log('4. Verifying...');
const v = await c.query('SELECT count(*)::int AS total, count(branch_id)::int AS scoped FROM products');
console.log('   products:', v.rows[0]);

await c.end();
console.log('DONE');
