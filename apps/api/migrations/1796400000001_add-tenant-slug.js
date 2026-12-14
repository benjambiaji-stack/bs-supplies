export const up = (pgm) => {
  pgm.sql('ALTER TABLE tenants ADD COLUMN slug varchar(50)');
  pgm.sql('CREATE UNIQUE INDEX tenants_slug_unique ON tenants (slug) WHERE slug IS NOT NULL');
};

export const down = (pgm) => {
  pgm.sql('DROP INDEX IF EXISTS tenants_slug_unique');
  pgm.sql('ALTER TABLE tenants DROP COLUMN IF EXISTS slug');
};
