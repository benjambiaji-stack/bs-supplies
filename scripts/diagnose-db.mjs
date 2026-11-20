// Read-only DB diagnostic. No writes, no schema changes.
// Loads .env from apps/api/ regardless of cwd.
import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { Client } from 'pg';

const __dirname = dirname(fileURLToPath(import.meta.url));
const envPath = resolve(__dirname, '..', 'apps', 'api', '.env');
config({ path: envPath });

const client = new Client();
await client.connect();

try {
  const who = await client.query(
    "SELECT current_database() AS db, current_user AS usr, version() AS version"
  );
  console.log('Connected:', who.rows[0]);

  const migrations = await client.query(
    "SELECT name, run_on FROM pgmigrations ORDER BY run_on"
  );
  console.log('');
  console.log('Applied migrations:');
  if (migrations.rows.length === 0) console.log('  (none)');
  else console.table(migrations.rows);

  const tables = await client.query(
    "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename"
  );
  console.log('');
  console.log('Public tables:');
  console.log(
    tables.rows.length === 0
      ? '  (none)'
      : tables.rows.map((r) => r.tablename).join(', ')
  );
} finally {
  await client.end();
}