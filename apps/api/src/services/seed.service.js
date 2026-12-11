import { query } from '../config/db.js';
import argon2 from 'argon2';

export const seedDemoTenant = async () => {
  try {
    const name = 'BS Supplies Demo';
    const email = 'admin@demo.local';
    
    // Check if tenant exists
    let t = (await query('SELECT id FROM tenants WHERE name = $1', [name])).rows[0];
    if (!t) {
      t = (await query('INSERT INTO tenants (name) VALUES ($1) RETURNING id', [name])).rows[0];
      console.log('SEED: Created new tenant', t.id);
    }
    const tid = t.id;

    // Check if user exists
    const exists = (await query('SELECT id FROM users WHERE tenant_id = $1 AND email = $2', [tid, email])).rows[0];
    if (!exists) {
      const hash = await argon2.hash('admin123', { type: argon2.argon2id });
      await query(
        "INSERT INTO users (tenant_id, email, password_hash, first_name, last_name, role, is_active) VALUES ($1,$2,$3,'Demo','Admin','owner',true)",
        [tid, email, hash]
      );
      console.log('SEED: Created new user', email);
    }

    console.log('=========================================');
    console.log('SEED COMPLETE - LOGIN CREDENTIALS:');
    console.log('TENANT_ID=' + tid);
    console.log('EMAIL=' + email);
    console.log('PASSWORD=admin123');
    console.log('=========================================');
  } catch (err) {
    console.error('SEED FAILED:', err.message);
  }
};
