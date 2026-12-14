import pg from 'pg';
const { Client } = pg;
const c = new Client({
  connectionString: 'postgresql://bs_supplies_db_user:npvxPcXgCwEiwmcsAxbOQtsgkf59duB1@dpg-dcam8au8bjmc73aku590-a.frankfurt-postgres.render.com/bs_supplies_db',
  ssl: { rejectUnauthorized: false },
});
await c.connect();
const TID = 'ccf750a5-3188-4893-9962-3cb0302e27d0';
await c.query("SET app.tenant_id = '" + TID + "'");

console.log('1. Finding toronto branch...');
const tb = await c.query("SELECT id FROM branches WHERE name = 'toronto' LIMIT 1");
if (tb.rows.length === 0) { console.error('NO TORONTO BRANCH'); process.exit(1); }
const torontoId = tb.rows[0].id;
console.log('   toronto id:', torontoId);

console.log('2. Adding branch_id columns...');
await c.query('ALTER TABLE products ADD COLUMN IF NOT EXISTS branch_id uuid REFERENCES branches(id) ON DELETE RESTRICT');
await c.query('ALTER TABLE categories ADD COLUMN IF NOT EXISTS branch_id uuid REFERENCES branches(id) ON DELETE RESTRICT');

console.log('3. Normalizing brand (NULL -> empty string)...');
await c.query("UPDATE products SET brand = '' WHERE brand IS NULL");
await c.query("ALTER TABLE products ALTER COLUMN brand SET DEFAULT ''");
await c.query("ALTER TABLE products ALTER COLUMN brand SET NOT NULL");

console.log('4. Backfilling existing products/categories to toronto...');
const p = await c.query('UPDATE products SET branch_id = $1 WHERE branch_id IS NULL RETURNING id', [torontoId]);
console.log('   products backfilled:', p.rowCount);
const cat = await c.query('UPDATE categories SET branch_id = $1 WHERE branch_id IS NULL RETURNING id', [torontoId]);
console.log('   categories backfilled:', cat.rowCount);

console.log('5. Replacing unique constraint...');
await c.query('ALTER TABLE products DROP CONSTRAINT IF EXISTS unique_tenant_sku');
await c.query('CREATE UNIQUE INDEX IF NOT EXISTS products_tenant_branch_sku_brand_unique ON products (tenant_id, branch_id, sku, brand)');
await c.query('CREATE INDEX IF NOT EXISTS products_branch_id_index ON products (branch_id)');
await c.query('CREATE INDEX IF NOT EXISTS categories_branch_id_index ON categories (branch_id)');

console.log('6. Verifying...');
const pv = await c.query('SELECT count(*)::int AS total, count(branch_id)::int AS scoped FROM products');
console.log('   products:', pv.rows[0]);
const u = await c.query("SELECT indexname FROM pg_indexes WHERE tablename='products' AND indexname LIKE '%unique%'");
console.log('   unique indexes:', u.rows.map(r => r.indexname));

await c.end();
console.log('DONE');
