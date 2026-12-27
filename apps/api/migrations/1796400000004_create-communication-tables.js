export const up = (pgm) => {
  pgm.sql(`
    CREATE TABLE announcements (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
      author_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      title varchar(200) NOT NULL,
      body text NOT NULL,
      is_pinned boolean NOT NULL DEFAULT false,
      created_at timestamptz NOT NULL DEFAULT current_timestamp,
      updated_at timestamptz NOT NULL DEFAULT current_timestamp
    );
    CREATE INDEX announcements_tenant_created_idx ON announcements (tenant_id, created_at DESC);

    CREATE TABLE announcement_reads (
      announcement_id uuid NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      read_at timestamptz NOT NULL DEFAULT current_timestamp,
      PRIMARY KEY (announcement_id, user_id)
    );

    CREATE TABLE messages (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
      author_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      channel varchar(50) NOT NULL DEFAULT 'general',
      branch_id uuid REFERENCES branches(id) ON DELETE SET NULL,
      body text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT current_timestamp,
      updated_at timestamptz NOT NULL DEFAULT current_timestamp
    );
    CREATE INDEX messages_tenant_channel_created_idx ON messages (tenant_id, channel, created_at DESC);

    ALTER TABLE announcements ENABLE ROW LEVEL SECURITY;
    ALTER TABLE announcements FORCE ROW LEVEL SECURITY;
    CREATE POLICY tenant_isolation ON announcements
      USING (tenant_id = current_setting('app.tenant_id', true)::uuid);

    ALTER TABLE announcement_reads ENABLE ROW LEVEL SECURITY;
    ALTER TABLE announcement_reads FORCE ROW LEVEL SECURITY;
    CREATE POLICY tenant_isolation ON announcement_reads
      USING (EXISTS (SELECT 1 FROM announcements a WHERE a.id = announcement_reads.announcement_id
        AND a.tenant_id = current_setting('app.tenant_id', true)::uuid));

    ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
    ALTER TABLE messages FORCE ROW LEVEL SECURITY;
    CREATE POLICY tenant_isolation ON messages
      USING (tenant_id = current_setting('app.tenant_id', true)::uuid);
  `);
};

export const down = (pgm) => {
  pgm.sql(`
    DROP TABLE IF EXISTS messages;
    DROP TABLE IF EXISTS announcement_reads;
    DROP TABLE IF EXISTS announcements;
  `);
};
