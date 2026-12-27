import pg from 'pg';
const { Client } = pg;

const client = new Client({
  host: 'dpg-dcam8au8bjmc73aku590-a.frankfurt-postgres.render.com',
  port: 5432,
  database: 'bs_supplies_db',
  user: 'bs_supplies_db_user',
  password: 'npvxPcXgCwEiwmcsAxb0Qtsgkf59duB1', 
  ssl: { rejectUnauthorized: false }
});

await client.connect();
const res = await client.query("SELECT id, name FROM tenants WHERE name = 'BS Company'");
if (res.rows.length > 0) {
  console.log('SUCCESS!');
  console.log('TENANT_ID=' + res.rows[0].id);
} else {
  console.log('Account not found. Please sign up on the live site again.');
}
await client.end();
