export const up = (pgm) => {
  pgm.sql(`
    -- Add branch_id columns
    ALTER TABLE products ADD COLUMN IF NOT EXISTS branch_id uuid REFERENCES branches(id) ON DELETE RESTRICT;
    ALTER TABLE categories ADD COLUMN IF NOT EXISTS branch_id uuid REFERENCES branches(id) ON DELETE RESTRICT;

    -- Normalize brand: empty string instead of NULL
    UPDATE products SET brand = '' WHERE brand IS NULL;
    ALTER TABLE products ALTER COLUMN brand SET DEFAULT '';
    ALTER TABLE products ALTER COLUMN brand SET NOT NULL;

    -- Drop old tenant-wide unique constraint
    ALTER TABLE products DROP CONSTRAINT IF EXISTS unique_tenant_sku;

    -- New uniqueness: same tenant + branch + sku + brand = merge
    CREATE UNIQUE INDEX IF NOT EXISTS products_tenant_branch_sku_brand_unique
      ON products (tenant_id, branch_id, sku, brand);

    CREATE INDEX IF NOT EXISTS products_branch_id_index ON products (branch_id);
    CREATE INDEX IF NOT EXISTS categories_branch_id_index ON categories (branch_id);
  `);
};

export const down = (pgm) => {
  pgm.sql(`
    DROP INDEX IF EXISTS products_tenant_branch_sku_brand_unique;
    DROP INDEX IF EXISTS products_branch_id_index;
    DROP INDEX IF EXISTS categories_branch_id_index;
    ALTER TABLE products ALTER COLUMN brand DROP NOT NULL;
    ALTER TABLE products DROP COLUMN IF EXISTS branch_id;
    ALTER TABLE categories DROP COLUMN IF EXISTS branch_id;
    ALTER TABLE products ADD CONSTRAINT unique_tenant_sku UNIQUE (tenant_id, sku);
  `);
};
