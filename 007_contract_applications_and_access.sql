CREATE TABLE IF NOT EXISTS contract_applications (
  id BIGSERIAL PRIMARY KEY,
  owner_id INT REFERENCES users(id) ON DELETE SET NULL,
  book_id INT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  contract_type VARCHAR(24) NOT NULL
    CHECK (contract_type IN ('exclusive', 'non_exclusive')),
  details_encrypted BYTEA NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'in_review', 'approved', 'rejected')),
  submitted_at TIMESTAMP NOT NULL DEFAULT NOW(),
  reviewed_by INT REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMP,
  review_notes TEXT NOT NULL DEFAULT ''
);

CREATE UNIQUE INDEX IF NOT EXISTS contract_applications_one_pending_per_book
  ON contract_applications(book_id)
  WHERE status IN ('pending', 'in_review', 'approved');

ALTER TABLE contract_documents
  ADD COLUMN IF NOT EXISTS application_id BIGINT
  REFERENCES contract_applications(id) ON DELETE CASCADE;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'contract_documents_application_id_fkey'
      AND conrelid = 'contract_documents'::regclass
  ) THEN
    ALTER TABLE contract_documents DROP CONSTRAINT contract_documents_application_id_fkey;
  END IF;
END;
$$;

ALTER TABLE contract_documents
  ADD CONSTRAINT contract_documents_application_id_fkey
  FOREIGN KEY (application_id) REFERENCES contract_applications(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS contract_documents_application_idx
  ON contract_documents(application_id);

CREATE TABLE IF NOT EXISTS book_contracts (
  id BIGSERIAL PRIMARY KEY,
  application_id BIGINT UNIQUE
    REFERENCES contract_applications(id) ON DELETE SET NULL,
  book_id INT NOT NULL UNIQUE REFERENCES books(id) ON DELETE CASCADE,
  author_id INT REFERENCES users(id) ON DELETE SET NULL,
  contract_type VARCHAR(24) NOT NULL
    CHECK (contract_type IN ('exclusive', 'non_exclusive')),
  status VARCHAR(16) NOT NULL DEFAULT 'offered'
    CHECK (status IN ('offered', 'author_signed', 'signed', 'terminated')),
  agreement_text TEXT NOT NULL,
  author_signature BYTEA,
  author_signed_at TIMESTAMP,
  editor_signature BYTEA,
  editor_signed_by INT REFERENCES users(id) ON DELETE SET NULL,
  editor_signed_at TIMESTAMP,
  signed_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  CHECK (
    (status <> 'signed') OR
    (author_signature IS NOT NULL AND author_signed_at IS NOT NULL
     AND editor_signature IS NOT NULL AND editor_signed_at IS NOT NULL
     AND signed_at IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS book_contracts_status_signed_idx
  ON book_contracts(status, signed_at DESC);
