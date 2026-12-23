CREATE TABLE IF NOT EXISTS uploaded_images (
  id BIGSERIAL PRIMARY KEY,
  owner_id INT REFERENCES users(id) ON DELETE SET NULL,
  original_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  storage_path TEXT NOT NULL,
  byte_size INT NOT NULL CHECK (byte_size > 0),
  validated_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

ALTER TABLE books
  ADD COLUMN IF NOT EXISTS cover_asset_id BIGINT REFERENCES uploaded_images(id) ON DELETE SET NULL;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'uploaded_images_owner_id_fkey'
      AND conrelid = 'uploaded_images'::regclass
  ) THEN
    ALTER TABLE uploaded_images DROP CONSTRAINT uploaded_images_owner_id_fkey;
  END IF;
END;
$$;

ALTER TABLE uploaded_images ALTER COLUMN owner_id DROP NOT NULL;
ALTER TABLE uploaded_images
  ADD CONSTRAINT uploaded_images_owner_id_fkey
  FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE books ALTER COLUMN author_id DROP NOT NULL;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'books_author_id_fkey'
      AND conrelid = 'books'::regclass
  ) THEN
    ALTER TABLE books DROP CONSTRAINT books_author_id_fkey;
  END IF;
END;
$$;

ALTER TABLE books
  ADD CONSTRAINT books_author_id_fkey
  FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS email_verification_token_hash VARCHAR(64);

ALTER TABLE users ALTER COLUMN email_verified DROP DEFAULT;
ALTER TABLE users ALTER COLUMN email_verified SET DEFAULT FALSE;
UPDATE users SET email_verified = TRUE, email_verified_at = COALESCE(email_verified_at, NOW())
WHERE email_verified = FALSE;

CREATE INDEX IF NOT EXISTS uploaded_images_owner_created_idx
  ON uploaded_images(owner_id, created_at DESC);
