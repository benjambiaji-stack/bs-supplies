export const up = (pgm) => {
  pgm.createTable('stock_movements', {
    id: { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    tenant_id: { type: 'uuid', notNull: true, references: 'tenants', onDelete: 'CASCADE' },
    product_id: { type: 'uuid', notNull: true, references: 'products', onDelete: 'RESTRICT' },
    branch_id: { type: 'uuid', references: 'branches', onDelete: 'SET NULL' },
    user_id: { type: 'uuid', notNull: true, references: 'users', onDelete: 'RESTRICT' },
    movement_type: { type: 'varchar(20)', notNull: true },
    quantity: { type: 'integer', notNull: true },
    quantity_before: { type: 'integer', notNull: true },
    quantity_after: { type: 'integer', notNull: true },
    reason: { type: 'text' },
    reference: { type: 'varchar(100)' },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('current_timestamp') },
  });
  pgm.addConstraint('stock_movements', 'stock_movements_type_check', {
    check: "movement_type IN ('adjustment','purchase','sale','return','damage','transfer')",
  });
  pgm.createIndex('stock_movements', ['tenant_id', 'created_at']);
  pgm.createIndex('stock_movements', ['product_id']);

  pgm.sql(`
    ALTER TABLE stock_movements ENABLE ROW LEVEL SECURITY;
    ALTER TABLE stock_movements FORCE ROW LEVEL SECURITY;
    CREATE POLICY tenant_isolation ON stock_movements
      USING (tenant_id = current_setting('app.tenant_id', true)::uuid);
  `);
};

export const down = (pgm) => {
  pgm.sql('DROP POLICY IF EXISTS tenant_isolation ON stock_movements');
  pgm.dropTable('stock_movements');
};
