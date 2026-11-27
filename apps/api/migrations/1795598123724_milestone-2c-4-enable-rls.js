exports.shorthands = undefined;

const TABLES = [
  'roles', 'user_roles', 'user_sessions', 'audit_logs', 'branches',
  'products', 'categories', 'sales', 'sale_items',
  'role_permissions', 'user_preferences',
];

exports.up = (pgm) => {
  for (const t of TABLES) {
    pgm.sql(`ALTER TABLE ${t} ENABLE ROW LEVEL SECURITY;`);
  }
};

exports.down = (pgm) => {
  for (const t of TABLES) {
    pgm.sql(`ALTER TABLE ${t} DISABLE ROW LEVEL SECURITY;`);
  }
};
