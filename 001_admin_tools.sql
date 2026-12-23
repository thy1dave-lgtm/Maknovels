CREATE SEQUENCE IF NOT EXISTS public_user_id_seq START WITH 100000000;

ALTER TABLE users ADD COLUMN IF NOT EXISTS public_id VARCHAR(9);
ALTER TABLE users ADD COLUMN IF NOT EXISTS full_name TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS bio TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS admin_previous_role VARCHAR;
ALTER TABLE users ADD COLUMN IF NOT EXISTS admin_added_by INT REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS admin_assigned_at TIMESTAMP;

UPDATE users
SET public_id = nextval('public_user_id_seq')::text
WHERE public_id IS NULL;

ALTER TABLE users ALTER COLUMN public_id
  SET DEFAULT nextval('public_user_id_seq')::text;
ALTER TABLE users ALTER COLUMN public_id SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS users_public_id_unique ON users(public_id);

ALTER TABLE books ADD COLUMN IF NOT EXISTS featured BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE books ADD COLUMN IF NOT EXISTS is_hidden BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS admin_chat_messages (
  id BIGSERIAL PRIMARY KEY,
  sender_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text TEXT NOT NULL DEFAULT '',
  mentions INT[] NOT NULL DEFAULT '{}',
  reply_to BIGINT REFERENCES admin_chat_messages(id) ON DELETE SET NULL,
  audio_data BYTEA,
  audio_mime VARCHAR(100),
  audio_name VARCHAR(255),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admin_contests (
  id BIGSERIAL PRIMARY KEY,
  title VARCHAR(100) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  rules TEXT NOT NULL DEFAULT '',
  starts_at TIMESTAMP NOT NULL,
  ends_at TIMESTAMP NOT NULL,
  prize_gems INT NOT NULL DEFAULT 0 CHECK (prize_gems >= 0),
  max_books INT NOT NULL DEFAULT 50 CHECK (max_books BETWEEN 1 AND 500),
  status VARCHAR(16) NOT NULL DEFAULT 'upcoming'
    CHECK (status IN ('upcoming', 'active', 'ended')),
  created_by INT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  CHECK (ends_at > starts_at)
);
