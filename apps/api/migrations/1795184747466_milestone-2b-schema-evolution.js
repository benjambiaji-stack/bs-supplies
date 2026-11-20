/**
 * Milestone 2B — Schema evolution.
 *
 * Adds:
 *   - RBAC tables (roles, permissions, role_permissions, user_roles)
 *   - Session + audit tables (user_sessions, login_history, audit_logs)
 *   - Per-user preferences table (user_preferences)
 *   - Multi-branch table (branches)
 *   - New columns on tenants, users, categories, products, sales, sale_items
 *   - Widen money columns from NUMERIC(12,2) to NUMERIC(14,2)
 *   - Seed 23 global permission codes (idempotent)
 *   - Create RLS policies on tenant-scoped tables, but leave them DISABLED
 *     (Milestone 2C enables them once the API sets app.tenant_id per request).
 *
 * NOTE: `sale_items` has no `tenant_id` column. Its tenancy is inherited via
 * `sales.tenant_id`. The RLS policy for `sale_items` therefore joins through
 * `sales`. This was the sole failure in the first attempt and is fixed here.
 *
 * Every operation is additive. No DROP TABLE, no DROP COLUMN, no data deletion.
 * The `down` function reverses every step in reverse FK order.
 */

exports.shorthands = undefined;

exports.up = (pgm) => {
  // === A1. roles ===
  pgm.createTable('roles', {
    id: { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    tenant_id: { type: 'uuid', notNull: true, references: 'tenants', onDelete: 'CASCADE' },
    name: { type: 'varchar(50)', notNull: true },
    display_name: { type: 'varchar(100)', notNull: true },
    description: { type: 'text' },
    is_system: { type: 'boolean', notNull: true, default: false },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('current_timestamp') },
    updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('current_timestamp') },
  });
  pgm.addConstraint('roles', 'roles_tenant_name_unique', { unique: ['tenant_id', 'name'] });
  pgm.createIndex('roles', 'tenant_id');

  // === A2. permissions ===
  pgm.createTable('permissions', {
    id: { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    code: { type: 'varchar(80)', notNull: true, unique: true },
    description: { type: 'text' },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('current_timestamp') },
  });

  // === A3. role_permissions ===
  pgm.createTable('role_permissions', {
    role_id: { type: 'uuid', notNull: true, references: 'roles', onDelete: 'CASCADE' },
    permission_id: { type: 'uuid', notNull: true, references: 'permissions', onDelete: 'CASCADE' },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('current_timestamp') },
  });
  pgm.addConstraint('role_permissions', 'role_permissions_pkey', {
    primaryKey: ['role_id', 'permission_id'],
  });
  pgm.createIndex('role_permissions', 'role_id');

  // === A4. user_roles ===
  pgm.createTable('user_roles', {
    user_id: { type: 'uuid', notNull: true, references: 'users', onDelete: 'CASCADE' },
    role_id: { type: 'uuid', notNull: true, references: 'roles', onDelete: 'CASCADE' },
    tenant_id: { type: 'uuid', notNull: true, references: 'tenants', onDelete: 'CASCADE' },
    assigned_at: { type: 'timestamptz', notNull: true, default: pgm.func('current_timestamp') },
    assigned_by: { type: 'uuid', references: 'users', onDelete: 'SET NULL' },
  });
  pgm.addConstraint('user_roles', 'user_roles_pkey', { primaryKey: ['user_id', 'role_id'] });
  pgm.createIndex('user_roles', 'user_id');
  pgm.createIndex('user_roles', 'role_id');
  pgm.createIndex('user_roles', 'tenant_id');

  // === B1. user_sessions ===
  pgm.createTable('user_sessions', {
    id: { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    user_id: { type: 'uuid', notNull: true, references: 'users', onDelete: 'CASCADE' },
    tenant_id: { type: 'uuid', notNull: true, references: 'tenants', onDelete: 'CASCADE' },
    refresh_token_hash: { type: 'varchar(128)', notNull: true, unique: true },
    user_agent: { type: 'text' },
    ip_address: { type: 'inet' },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('current_timestamp') },
    last_used_at: { type: 'timestamptz', notNull: true, default: pgm.func('current_timestamp') },
    expires_at: { type: 'timestamptz', notNull: true },
    revoked_at: { type: 'timestamptz' },
    revoked_reason: { type: 'varchar(50)' },
  });
  pgm.createIndex('user_sessions', 'user_id');
  pgm.createIndex('user_sessions', 'tenant_id');
  pgm.createIndex('user_sessions', 'refresh_token_hash');
  pgm.createIndex('user_sessions', 'expires_at');

  // === B2. login_history ===
  pgm.createTable('login_history', {
    id: { type: 'bigserial', primaryKey: true },
    user_id: { type: 'uuid', references: 'users', onDelete: 'SET NULL' },
    tenant_id: { type: 'uuid', references: 'tenants', onDelete: 'SET NULL' },
    email_attempted: { type: 'varchar(255)', notNull: true },
    success: { type: 'boolean', notNull: true },
    failure_reason: { type: 'varchar(50)' },
    ip_address: { type: 'inet' },
    user_agent: { type: 'text' },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('current_timestamp') },
  });
  pgm.createIndex('login_history', 'user_id');
  pgm.createIndex('login_history', 'tenant_id');
  pgm.createIndex('login_history', 'created_at');

  // === B3. audit_logs ===
  pgm.createTable('audit_logs', {
    id: { type: 'bigserial', primaryKey: true },
    tenant_id: { type: 'uuid', notNull: true, references: 'tenants', onDelete: 'CASCADE' },
    user_id: { type: 'uuid', references: 'users', onDelete: 'SET NULL' },
    action: { type: 'varchar(80)', notNull: true },
    entity_type: { type: 'varchar(50)', notNull: true },
    entity_id: { type: 'uuid' },
    before_data: { type: 'jsonb' },
    after_data: { type: 'jsonb' },
    ip_address: { type: 'inet' },
    user_agent: { type: 'text' },
    request_id: { type: 'varchar(64)' },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('current_timestamp') },
  });
  pgm.createIndex('audit_logs', 'tenant_id');
  pgm.createIndex('audit_logs', 'user_id');
  pgm.createIndex('audit_logs', ['entity_type', 'entity_id']);
  pgm.createIndex('audit_logs', 'action');
  pgm.createIndex('audit_logs', 'created_at', { method: 'btree' });

  // === C1. user_preferences ===
  pgm.createTable('user_preferences', {
    user_id: { type: 'uuid', primaryKey: true, references: 'users', onDelete: 'CASCADE' },
    language: { type: 'varchar(10)', notNull: true, default: 'en' },
    theme: { type: 'varchar(20)', notNull: true, default: 'system' },
    font_family: { type: 'varchar(50)', notNull: true, default: 'Inter' },
    font_size: { type: 'varchar(20)', notNull: true, default: 'medium' },
    layout_density: { type: 'varchar(20)', notNull: true, default: 'comfortable' },
    accent_color: { type: 'varchar(20)', notNull: true, default: 'blue' },
    dashboard_config: { type: 'jsonb' },
    notification_prefs: { type: 'jsonb' },
    updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('current_timestamp') },
  });

  // === D1. branches ===
  pgm.createTable('branches', {
    id: { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    tenant_id: { type: 'uuid', notNull: true, references: 'tenants', onDelete: 'CASCADE' },
    name: { type: 'varchar(255)', notNull: true },
    code: { type: 'varchar(30)', notNull: true },
    address: { type: 'text' },
    phone: { type: 'varchar(30)' },
    email: { type: 'varchar(255)' },
    is_active: { type: 'boolean', notNull: true, default: true },
    is_default: { type: 'boolean', notNull: true, default: false },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('current_timestamp') },
    updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('current_timestamp') },
  });
  pgm.addConstraint('branches', 'branches_tenant_code_unique', { unique: ['tenant_id', 'code'] });
  pgm.createIndex('branches', 'tenant_id');
  pgm.sql(`
    CREATE UNIQUE INDEX branches_one_default_per_tenant
      ON branches (tenant_id) WHERE is_default = true;
  `);

  // === E1. tenants ===
  pgm.addColumns('tenants', {
    tenant_code: { type: 'varchar(30)' },
    currency: { type: 'varchar(3)', notNull: true, default: 'TZS' },
    timezone: { type: 'varchar(50)', notNull: true, default: 'Africa/Dar_es_Salaam' },
    is_demo: { type: 'boolean', notNull: true, default: false },
  });
  pgm.sql(`
    CREATE UNIQUE INDEX tenants_tenant_code_unique
      ON tenants (tenant_code) WHERE tenant_code IS NOT NULL;
  `);

  // === E2. users ===
  pgm.addColumns('users', {
    branch_id: { type: 'uuid', references: 'branches', onDelete: 'SET NULL' },
    public_id: { type: 'uuid', notNull: true, default: pgm.func('gen_random_uuid()') },
    is_demo: { type: 'boolean', notNull: true, default: false },
    last_login_at: { type: 'timestamptz' },
  });
  pgm.addConstraint('users', 'users_public_id_unique', { unique: ['public_id'] });
  pgm.createIndex('users', 'branch_id');

  // === E3. categories ===
  pgm.addColumns('categories', {
    updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('current_timestamp') },
    public_id: { type: 'uuid', notNull: true, default: pgm.func('gen_random_uuid()') },
    is_active: { type: 'boolean', notNull: true, default: true },
    is_demo: { type: 'boolean', notNull: true, default: false },
  });
  pgm.addConstraint('categories', 'categories_public_id_unique', { unique: ['public_id'] });

  // === E4. products ===
  pgm.addColumns('products', {
    public_id: { type: 'uuid', notNull: true, default: pgm.func('gen_random_uuid()') },
    is_demo: { type: 'boolean', notNull: true, default: false },
    barcode: { type: 'varchar(100)' },
    brand: { type: 'varchar(100)' },
    unit: { type: 'varchar(20)', notNull: true, default: 'pcs' },
    min_stock_level: { type: 'integer', notNull: true, default: 0 },
    max_stock_level: { type: 'integer' },
    wholesale_price: { type: 'numeric(14,2)' },
    retail_price: { type: 'numeric(14,2)' },
  });
  pgm.addConstraint('products', 'products_public_id_unique', { unique: ['public_id'] });
  pgm.createIndex('products', 'barcode', { where: 'barcode IS NOT NULL' });
  pgm.createIndex('products', 'is_active', { where: 'is_active = true' });

  // === E5. sales ===
  pgm.addColumns('sales', {
    branch_id: { type: 'uuid', references: 'branches', onDelete: 'RESTRICT' },
    public_id: { type: 'uuid', notNull: true, default: pgm.func('gen_random_uuid()') },
    is_demo: { type: 'boolean', notNull: true, default: false },
    status: { type: 'varchar(20)', notNull: true, default: 'completed' },
    customer_name: { type: 'varchar(255)' },
    customer_phone: { type: 'varchar(30)' },
    discount_amount: { type: 'numeric(14,2)', notNull: true, default: 0 },
    tax_amount: { type: 'numeric(14,2)', notNull: true, default: 0 },
  });
  pgm.addConstraint('sales', 'sales_public_id_unique', { unique: ['public_id'] });
  pgm.addConstraint('sales', 'sales_status_check', {
    check: "status IN ('draft', 'completed', 'refunded', 'cancelled')",
  });
  pgm.createIndex('sales', 'branch_id');
  pgm.createIndex('sales', 'created_at');

  // === E6. sale_items ===
  pgm.addColumns('sale_items', {
    branch_id: { type: 'uuid', references: 'branches', onDelete: 'RESTRICT' },
    public_id: { type: 'uuid', notNull: true, default: pgm.func('gen_random_uuid()') },
    discount_amount: { type: 'numeric(14,2)', notNull: true, default: 0 },
  });
  pgm.addConstraint('sale_items', 'sale_items_public_id_unique', { unique: ['public_id'] });
  pgm.createIndex('sale_items', 'branch_id');

  // === F1. Widen money columns ===
  pgm.alterColumn('products', 'purchase_price', { type: 'numeric(14,2)' });
  pgm.alterColumn('products', 'selling_price', { type: 'numeric(14,2)' });
  pgm.alterColumn('sales', 'total_amount', { type: 'numeric(14,2)' });
  pgm.alterColumn('sale_items', 'unit_price', { type: 'numeric(14,2)' });
  pgm.alterColumn('sale_items', 'total_price', { type: 'numeric(14,2)' });

  // === H-A'. Seed permissions (idempotent) ===
  pgm.sql(`
    INSERT INTO permissions (code, description) VALUES
      ('products:view',         'View products'),
      ('products:create',       'Create products'),
      ('products:edit',         'Edit products'),
      ('products:archive',      'Archive products'),
      ('stock:view',            'View stock levels'),
      ('stock:add',             'Add stock'),
      ('stock:adjust',          'Adjust stock'),
      ('sales:view',            'View sales'),
      ('sales:create',          'Create sales'),
      ('sales:cancel',          'Cancel sales'),
      ('sales:refund',          'Process refunds'),
      ('purchases:view',        'View purchases'),
      ('purchases:create',      'Create purchases'),
      ('customers:view',        'View customers'),
      ('customers:edit',        'Edit customers'),
      ('suppliers:view',        'View suppliers'),
      ('suppliers:edit',        'Edit suppliers'),
      ('reports:view',          'View reports'),
      ('financials:view',       'View financial information'),
      ('employees:manage',      'Manage employees'),
      ('branches:manage',       'Manage branches'),
      ('settings:manage',       'Manage settings'),
      ('messages:send',         'Send messages'),
      ('audit:view',            'View audit logs')
    ON CONFLICT (code) DO NOTHING;
  `);

  // === G1. RLS policies (created but DISABLED — Option A) ===
  //
  // Tables with a direct tenant_id column:
  const directTenantTables = [
    'roles',
    'user_roles',
    'user_sessions',
    'audit_logs',
    'branches',
    'products',
    'categories',
    'sales',
  ];
  for (const table of directTenantTables) {
    pgm.sql(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY;`);
    pgm.sql(`ALTER TABLE ${table} FORCE ROW LEVEL SECURITY;`);
    pgm.sql(`
      CREATE POLICY tenant_isolation ON ${table}
        USING (tenant_id = current_setting('app.tenant_id', true)::uuid);
    `);
    pgm.sql(`ALTER TABLE ${table} DISABLE ROW LEVEL SECURITY;`);
  }

  // sale_items inherits tenancy through sales (no tenant_id column)
  pgm.sql(`ALTER TABLE sale_items ENABLE ROW LEVEL SECURITY;`);
  pgm.sql(`ALTER TABLE sale_items FORCE ROW LEVEL SECURITY;`);
  pgm.sql(`
    CREATE POLICY tenant_isolation ON sale_items
      USING (
        EXISTS (
          SELECT 1 FROM sales
          WHERE sales.id = sale_items.sale_id
            AND sales.tenant_id = current_setting('app.tenant_id', true)::uuid
        )
      );
  `);
  pgm.sql(`ALTER TABLE sale_items DISABLE ROW LEVEL SECURITY;`);

  // role_permissions inherits tenancy through roles
  pgm.sql(`ALTER TABLE role_permissions ENABLE ROW LEVEL SECURITY;`);
  pgm.sql(`ALTER TABLE role_permissions FORCE ROW LEVEL SECURITY;`);
  pgm.sql(`
    CREATE POLICY tenant_isolation ON role_permissions
      USING (
        EXISTS (
          SELECT 1 FROM roles
          WHERE roles.id = role_permissions.role_id
            AND roles.tenant_id = current_setting('app.tenant_id', true)::uuid
        )
      );
  `);
  pgm.sql(`ALTER TABLE role_permissions DISABLE ROW LEVEL SECURITY;`);

  // user_preferences inherits tenancy through users
  pgm.sql(`ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;`);
  pgm.sql(`ALTER TABLE user_preferences FORCE ROW LEVEL SECURITY;`);
  pgm.sql(`
    CREATE POLICY tenant_isolation ON user_preferences
      USING (
        EXISTS (
          SELECT 1 FROM users
          WHERE users.id = user_preferences.user_id
            AND users.tenant_id = current_setting('app.tenant_id', true)::uuid
        )
      );
  `);
  pgm.sql(`ALTER TABLE user_preferences DISABLE ROW LEVEL SECURITY;`);
};

exports.down = (pgm) => {
  // Drop all RLS policies first
  const allRlsTables = [
    'roles', 'user_roles', 'user_sessions', 'audit_logs', 'branches',
    'products', 'categories', 'sales', 'sale_items',
    'role_permissions', 'user_preferences',
  ];
  for (const table of allRlsTables) {
    pgm.sql(`DROP POLICY IF EXISTS tenant_isolation ON ${table};`);
    pgm.sql(`ALTER TABLE ${table} DISABLE ROW LEVEL SECURITY;`);
  }

  // Remove columns (dependent FKs first)
  pgm.dropColumns('sale_items', ['branch_id', 'public_id', 'discount_amount']);
  pgm.dropColumns('sales', ['branch_id', 'public_id', 'is_demo', 'status', 'customer_name', 'customer_phone', 'discount_amount', 'tax_amount']);
  pgm.dropColumns('products', ['public_id', 'is_demo', 'barcode', 'brand', 'unit', 'min_stock_level', 'max_stock_level', 'wholesale_price', 'retail_price']);
  pgm.dropColumns('categories', ['updated_at', 'public_id', 'is_active', 'is_demo']);
  pgm.dropColumns('users', ['branch_id', 'public_id', 'is_demo', 'last_login_at']);
  pgm.dropColumns('tenants', ['tenant_code', 'currency', 'timezone', 'is_demo']);

  // Revert money precision
  pgm.alterColumn('products', 'purchase_price', { type: 'numeric(12,2)' });
  pgm.alterColumn('products', 'selling_price', { type: 'numeric(12,2)' });
  pgm.alterColumn('sales', 'total_amount', { type: 'numeric(12,2)' });
  pgm.alterColumn('sale_items', 'unit_price', { type: 'numeric(12,2)' });
  pgm.alterColumn('sale_items', 'total_price', { type: 'numeric(12,2)' });

  // Drop tables in reverse FK order
  pgm.dropTable('user_preferences');
  pgm.dropTable('login_history');
  pgm.dropTable('audit_logs');
  pgm.dropTable('user_sessions');
  pgm.dropTable('branches');
  pgm.dropTable('user_roles');
  pgm.dropTable('role_permissions');
  pgm.dropTable('permissions');
  pgm.dropTable('roles');
};