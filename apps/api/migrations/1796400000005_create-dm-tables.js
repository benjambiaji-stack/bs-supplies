export const up = (pgm) => {
  pgm.sql(`
    CREATE TABLE conversations (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
      user_a_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      user_b_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      last_message_at timestamptz NOT NULL DEFAULT current_timestamp,
      created_at timestamptz NOT NULL DEFAULT current_timestamp,
      CHECK (user_a_id < user_b_id)
    );
    CREATE UNIQUE INDEX conversations_tenant_pair_idx
      ON conversations (tenant_id, user_a_id, user_b_id);
    CREATE INDEX conversations_user_a_idx ON conversations (tenant_id, user_a_id);
    CREATE INDEX conversations_user_b_idx ON conversations (tenant_id, user_b_id);

    CREATE TABLE direct_messages (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      author_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      body text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT current_timestamp
    );
    CREATE INDEX direct_messages_conv_created_idx ON direct_messages (conversation_id, created_at DESC);

    CREATE TABLE conversation_reads (
      conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      last_read_at timestamptz NOT NULL DEFAULT current_timestamp,
      PRIMARY KEY (conversation_id, user_id)
    );

    CREATE TABLE channel_reads (
      tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      channel varchar(100) NOT NULL,
      last_read_at timestamptz NOT NULL DEFAULT current_timestamp,
      PRIMARY KEY (tenant_id, user_id, channel)
    );

    ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
    ALTER TABLE conversations FORCE ROW LEVEL SECURITY;
    CREATE POLICY tenant_isolation ON conversations
      USING (tenant_id = current_setting('app.tenant_id', true)::uuid);

    ALTER TABLE direct_messages ENABLE ROW LEVEL SECURITY;
    ALTER TABLE direct_messages FORCE ROW LEVEL SECURITY;
    CREATE POLICY tenant_isolation ON direct_messages
      USING (EXISTS (SELECT 1 FROM conversations c WHERE c.id = direct_messages.conversation_id
        AND c.tenant_id = current_setting('app.tenant_id', true)::uuid));

    ALTER TABLE conversation_reads ENABLE ROW LEVEL SECURITY;
    ALTER TABLE conversation_reads FORCE ROW LEVEL SECURITY;
    CREATE POLICY tenant_isolation ON conversation_reads
      USING (EXISTS (SELECT 1 FROM conversations c WHERE c.id = conversation_reads.conversation_id
        AND c.tenant_id = current_setting('app.tenant_id', true)::uuid));

    ALTER TABLE channel_reads ENABLE ROW LEVEL SECURITY;
    ALTER TABLE channel_reads FORCE ROW LEVEL SECURITY;
    CREATE POLICY tenant_isolation ON channel_reads
      USING (tenant_id = current_setting('app.tenant_id', true)::uuid);
  `);
};

export const down = (pgm) => {
  pgm.sql(`
    DROP TABLE IF EXISTS channel_reads;
    DROP TABLE IF EXISTS conversation_reads;
    DROP TABLE IF EXISTS direct_messages;
    DROP TABLE IF EXISTS conversations;
  `);
};
