export const up = (pgm) => {
  pgm.addColumn('tenants', 'slug', { type: 'varchar(50)' });
  pgm.createIndex('tenants', 'slug', { unique: true, where: 'slug IS NOT NULL' });
};

export const down = (pgm) => {
  pgm.dropIndex('tenants', 'slug');
  pgm.dropColumn('tenants', 'slug');
};
