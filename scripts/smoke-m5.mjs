import dotenv from 'dotenv';
dotenv.config({ path: 'apps/api/.env' });
const { query } = await import('../apps/api/src/config/db.js');
const pool = (await import('../apps/api/src/config/db.js')).default;

const API = 'http://localhost:4000/api/v1';
const tid = (await query("SELECT id FROM tenants WHERE name='BS Supplies Demo'")).rows[0]?.id;
if (!tid) { console.error('Run seed-demo.mjs first'); process.exit(1); }

const call = async (path, opts = {}, tok) => {
  const headers = { 'Content-Type': 'application/json', ...(opts.headers||{}) };
  if (tok) headers.Authorization = `Bearer ${tok}`;
  const r = await fetch(API + path, { ...opts, headers });
  const body = await r.json().catch(()=>({}));
  return { status: r.status, body };
};

const login = await call('/auth/login', { method: 'POST', body: JSON.stringify({ tenantId: tid, email: 'admin@demo.local', password: 'admin123' }) });
if (login.status !== 200) { console.error('login failed', login); process.exit(1); }
const tok = login.body.data.token;
console.log('login 200');

const c1 = await call('/categories', { method: 'POST', body: JSON.stringify({ name: 'Smoke Cat ' + Date.now() }) }, tok);
console.log('POST /categories', c1.status, c1.body.data?.name);
const catId = c1.body.data.id;

const cg = await call('/categories', {}, tok);
console.log('GET /categories', cg.status, 'count', cg.body.data?.length);

const p1 = await call('/products', { method: 'POST', body: JSON.stringify({ sku: 'SMOKE-' + Date.now(), name: 'Smoke Product', categoryId: catId, brand: 'Acme', purchasePrice: 10, sellingPrice: 20, stockQuantity: 5 }) }, tok);
console.log('POST /products', p1.status, p1.body.data?.sku);
const prodId = p1.body.data.id;

const p2 = await call(`/products/${prodId}`, { method: 'PATCH', body: JSON.stringify({ sellingPrice: 25, isActive: false }) }, tok);
console.log('PATCH /products', p2.status, 'newPrice', p2.body.data?.selling_price, 'active', p2.body.data?.is_active);

const pg = await call('/products', {}, tok);
console.log('GET /products', pg.status, 'count', pg.body.data?.length);

console.log('SMOKE OK');
await pool.end();
