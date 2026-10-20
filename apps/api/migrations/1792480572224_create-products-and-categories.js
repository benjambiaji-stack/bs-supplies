exports.up = (pgm) => {
  // 1. Categories Table
  pgm.createTable('categories', {
    id: {
      type: 'uuid',
      primaryKey: true,
      default: pgm.func('gen_random_uuid()')
    },
    tenant_id: {
      type: 'uuid',
      notNull: true,
      references: 'tenants',
      onDelete: 'CASCADE'
    },
    name: { type: 'varchar(255)', notNull: true },
    description: { type: 'text' },
    created_at: { type: 'timestamp with time zone', default: pgm.func('current_timestamp') },
  });

  // 2. Products Table
  pgm.createTable('products', {
    id: {
      type: 'uuid',
      primaryKey: true,
      default: pgm.func('gen_random_uuid()')
    },
    tenant_id: {
      type: 'uuid',
      notNull: true,
      references: 'tenants',
      onDelete: 'CASCADE'
    },
    category_id: {
      type: 'uuid',
      references: 'categories',
      onDelete: 'SET NULL'
    },
    sku: { type: 'varchar(100)', notNull: true },
    name: { type: 'varchar(255)', notNull: true },
    description: { type: 'text' },
    purchase_price: { type: 'numeric(12, 2)', notNull: true, default: 0 },
    selling_price: { type: 'numeric(12, 2)', notNull: true, default: 0 },
    stock_quantity: { type: 'integer', notNull: true, default: 0 },
    is_active: { type: 'boolean', default: true },
    created_at: { type: 'timestamp with time zone', default: pgm.func('current_timestamp') },
    updated_at: { type: 'timestamp with time zone', default: pgm.func('current_timestamp') },
  });

  // Unique constraint: A tenant cannot have two products with the same SKU
  pgm.addConstraint('products', 'unique_tenant_sku', {
    unique: ['tenant_id', 'sku']
  });
};

exports.down = (pgm) => {
  pgm.dropTable('products');
  pgm.dropTable('categories');
};
