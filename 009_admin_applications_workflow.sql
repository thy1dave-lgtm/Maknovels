ALTER TABLE contract_applications
  DROP CONSTRAINT IF EXISTS contract_applications_status_check;
ALTER TABLE contract_applications
  ADD CONSTRAINT contract_applications_status_check
  CHECK (status IN (
    'submitted', 'pending', 'under_review', 'in_review', 'approved',
    'rejected', 'contract_generated', 'awaiting_admin_signature',
    'admin_signed', 'sent_to_author', 'awaiting_author_signature',
    'author_signed', 'fully_executed', 'active'
  ));

ALTER TABLE contract_applications
  ALTER COLUMN status SET DEFAULT 'submitted';

ALTER TABLE book_contracts
  DROP CONSTRAINT IF EXISTS book_contracts_status_check;
ALTER TABLE book_contracts
  ADD CONSTRAINT book_contracts_status_check
  CHECK (status IN (
    'offered', 'contract_generated', 'awaiting_admin_signature',
    'admin_signed', 'sent_to_author', 'awaiting_author_signature',
    'author_signed', 'signed', 'active', 'terminated'
  ));

ALTER TABLE book_contracts
  ADD COLUMN IF NOT EXISTS template_key VARCHAR(32),
  ADD COLUMN IF NOT EXISTS template_version INT,
  ADD COLUMN IF NOT EXISTS generated_document TEXT,
  ADD COLUMN IF NOT EXISTS document_sha256 VARCHAR(64),
  ADD COLUMN IF NOT EXISTS sent_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS author_signed_name TEXT,
  ADD COLUMN IF NOT EXISTS admin_signed_name TEXT;

CREATE TABLE IF NOT EXISTS contract_template_versions (
  id BIGSERIAL PRIMARY KEY,
  template_key VARCHAR(32) NOT NULL,
  version INT NOT NULL,
  template_text TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by INT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (template_key, version)
);

INSERT INTO contract_template_versions (template_key, version, template_text)
VALUES
  ('exclusive', 1, 'MAKNOVELS EXCLUSIVE CONTRACT

This agreement is between MakNovels (the "Platform") and {{author_registered_name}} ("Author") for the book "{{book_title}}".
Contract type: Exclusive
Application ID: {{application_id}}
Effective date: {{effective_date}}

The Author assigns MakNovels exclusive publication rights for the term of this agreement. Protected terms are defined and recorded by MakNovels.

Author signature section
Name: {{author_signed_name}}

Administrator signature section
Name: {{administrator_signed_name}}'),
  ('non_exclusive', 1, 'MAKNOVELS NON-EXCLUSIVE CONTRACT

This agreement is between MakNovels (the "Platform") and {{author_registered_name}} ("Author") for the book "{{book_title}}".
Contract type: Non-Exclusive
Application ID: {{application_id}}
Effective date: {{effective_date}}

The Author retains broader publication rights while authorizing MakNovels to publish and distribute the agreed title under this contract.

Author signature section
Name: {{author_signed_name}}

Administrator signature section
Name: {{administrator_signed_name}}')
ON CONFLICT (template_key, version) DO NOTHING;

CREATE TABLE IF NOT EXISTS contest_applications (
  id BIGSERIAL PRIMARY KEY,
  contest_id BIGINT NOT NULL REFERENCES admin_contests(id) ON DELETE CASCADE,
  book_id INT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  author_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  eligibility_answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  status VARCHAR(16) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'in_review', 'approved', 'rejected')),
  submitted_at TIMESTAMP NOT NULL DEFAULT NOW(),
  reviewed_by INT REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMP,
  rejection_reason TEXT NOT NULL DEFAULT ''
);

CREATE UNIQUE INDEX IF NOT EXISTS contest_applications_author_contest_unique
  ON contest_applications(contest_id, author_id);

CREATE INDEX IF NOT EXISTS contest_applications_review_idx
  ON contest_applications(status, submitted_at DESC);

CREATE TABLE IF NOT EXISTS application_decisions (
  id BIGSERIAL PRIMARY KEY,
  application_type VARCHAR(16) NOT NULL CHECK (application_type IN ('contract', 'contest')),
  application_id BIGINT NOT NULL,
  administrator_id INT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  decision VARCHAR(16) NOT NULL CHECK (decision IN ('in_review', 'approved', 'rejected')),
  reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS application_decisions_lookup_idx
  ON application_decisions(application_type, application_id, created_at DESC);

CREATE TABLE IF NOT EXISTS application_notifications (
  id BIGSERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  body TEXT NOT NULL,
  page VARCHAR(32),
  application_type VARCHAR(16),
  application_id BIGINT,
  read_at TIMESTAMP,
  email_requested BOOLEAN NOT NULL DEFAULT FALSE,
  email_sent_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
