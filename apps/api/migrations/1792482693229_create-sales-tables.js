exports.up = (pgm) => {
  pgm.createTable('sales', {
    id: { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    tenant_id: { type: 'uuid', notNull: true, references: 'tenants', onDelete: 'CASCADE' },
    user_id: { type: 'uuid', notNull: true, references: 'users', onDelete: 'RESTRICT' },
    total_amount: { type: 'numeric(12, 2)', notNull: true },
    payment_method: { type: 'varchar(50)', notNull: true, default: 'cash' },
    created_at: { type: 'timestamp with time zone', default: pgm.func('current_timestamp') }
  });

  pgm.createTable('sale_items', {
    id: { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    sale_id: { type: 'uuid', notNull: true, references: 'sales', onDelete: 'CASCADE' },
    product_id: { type: 'uuid', notNull: true, references: 'products', onDelete: 'RESTRICT' },
    quantity: { type: 'integer', notNull: true },
    unit_price: { type: 'numeric(12, 2)', notNull: true },
    total_price: { type: 'numeric(12, 2)', notNull: true }
  });
};

exports.down = (pgm) => {
  pgm.dropTable('sale_items');
  pgm.dropTable('sales');
};
