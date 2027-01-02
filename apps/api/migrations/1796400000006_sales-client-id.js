export const up = (pgm) => {
  pgm.sql(`
    ALTER TABLE sales ADD COLUMN IF NOT EXISTS client_id uuid;
    CREATE UNIQUE INDEX IF NOT EXISTS sales_tenant_client_id_unique
      ON sales (tenant_id, client_id) WHERE client_id IS NOT NULL;
  `);
};

export const down = (pgm) => {
  pgm.sql(`
    DROP INDEX IF EXISTS sales_tenant_client_id_unique;
    ALTER TABLE sales DROP COLUMN IF EXISTS client_id;
  `);
};
