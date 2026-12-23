CREATE TABLE IF NOT EXISTS contract_documents (
  id BIGSERIAL PRIMARY KEY,
  owner_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id INT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  document_side VARCHAR(16) NOT NULL
    CHECK (document_side IN ('front', 'back', 'passport')),
  original_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL
    CHECK (mime_type IN ('image/jpeg', 'image/png', 'application/pdf')),
  byte_size INT NOT NULL CHECK (byte_size > 0 AND byte_size <= 10485760),
  sha256 VARCHAR(64) NOT NULL,
  document_data BYTEA NOT NULL,
  validated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS contract_documents_owner_book_idx
  ON contract_documents(owner_id, book_id, created_at DESC);
