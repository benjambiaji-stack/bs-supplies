import pg from 'pg';
const { Client } = pg;
const c = new Client({
  connectionString: 'postgresql://bs_supplies_db_user:npvxPcXgCwEiwmcsAxbOQtsgkf59duB1@dpg-dcam8au8bjmc73aku590-a.frankfurt-postgres.render.com/bs_supplies_db',
  ssl: { rejectUnauthorized: false },
});
await c.connect();
await c.query("SET app.tenant_id = 'ccf750a5-3188-4893-9962-3cb0302e27d0'");

const r = await c.query('SELECT id, sku, name, brand, length(brand) AS blen, octet_length(brand) AS bytes, stock_quantity, purchase_price, selling_price, created_at FROM products ORDER BY created_at');
console.log('ID | SKU | NAME | BRAND | LEN | BYTES | STOCK | PP | SP | CREATED');
r.rows.forEach(p => {
  console.log(p.id.slice(0,8), '|', p.sku, '|', p.name, '|', JSON.stringify(p.brand), '|', p.blen, '|', p.bytes, '|', p.stock_quantity, '|', p.purchase_price, '|', p.selling_price, '|', p.created_at);
});

await c.end();
