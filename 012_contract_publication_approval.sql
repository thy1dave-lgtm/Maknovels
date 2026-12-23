ALTER TABLE books
  ADD COLUMN IF NOT EXISTS publication_approved_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS publication_approved_by INT REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE contract_applications
  ALTER COLUMN status TYPE VARCHAR(32);
ALTER TABLE contract_applications
  DROP CONSTRAINT IF EXISTS contract_applications_status_check;
ALTER TABLE contract_applications
  ADD CONSTRAINT contract_applications_status_check
  CHECK (status IN (
    'submitted', 'pending', 'under_review', 'in_review', 'information_requested',
    'approved', 'rejected', 'contract_generated', 'awaiting_admin_signature',
    'admin_signed', 'sent_to_author', 'awaiting_author_signature', 'author_signed',
    'fully_executed', 'active', 'cancelled'
  ));

CREATE TABLE IF NOT EXISTS maknovels_contract_settings (
  singleton BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (singleton),
  company_legal_name TEXT,
  registered_address TEXT,
  governing_jurisdiction TEXT,
  updated_by INT REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

INSERT INTO maknovels_contract_settings (singleton)
VALUES (TRUE)
ON CONFLICT (singleton) DO NOTHING;

CREATE TABLE IF NOT EXISTS contract_status_history (
  id BIGSERIAL PRIMARY KEY,
  contract_id BIGINT NOT NULL REFERENCES book_contracts(id) ON DELETE CASCADE,
  status VARCHAR(32) NOT NULL,
  actor_id INT REFERENCES users(id) ON DELETE SET NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS contract_status_history_contract_idx
  ON contract_status_history(contract_id, created_at, id);

CREATE TABLE IF NOT EXISTS administrative_audit_log (
  id BIGSERIAL PRIMARY KEY,
  actor_id INT REFERENCES users(id) ON DELETE SET NULL,
  action VARCHAR(80) NOT NULL,
  entity_type VARCHAR(40) NOT NULL,
  entity_id BIGINT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS administrative_audit_log_created_idx
  ON administrative_audit_log(created_at DESC);

ALTER TABLE application_decisions
  DROP CONSTRAINT IF EXISTS application_decisions_decision_check;
ALTER TABLE application_decisions
  ADD CONSTRAINT application_decisions_decision_check
  CHECK (decision IN ('in_review', 'approved', 'rejected', 'information_requested'));

DROP INDEX IF EXISTS contract_applications_one_pending_per_book;
CREATE UNIQUE INDEX contract_applications_one_pending_per_book
  ON contract_applications(book_id)
  WHERE status IN (
    'submitted', 'pending', 'under_review', 'in_review', 'information_requested',
    'approved', 'author_signed', 'fully_executed', 'active'
  );
