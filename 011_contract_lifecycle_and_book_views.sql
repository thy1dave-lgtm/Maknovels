CREATE TABLE IF NOT EXISTS book_views (
  book_id INT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  viewer_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  first_viewed_at TIMESTAMP NOT NULL DEFAULT NOW(),
  PRIMARY KEY (book_id, viewer_id)
);

CREATE INDEX IF NOT EXISTS book_views_book_idx
  ON book_views(book_id);

ALTER TABLE book_contracts
  DROP CONSTRAINT IF EXISTS book_contracts_status_check;
ALTER TABLE book_contracts
  ADD CONSTRAINT book_contracts_status_check
  CHECK (status IN (
    'offered', 'contract_generated', 'awaiting_admin_signature', 'admin_signed',
    'sent_to_author', 'awaiting_author_signature', 'author_signed', 'signed',
    'active', 'declined', 'terminated'
  ));

ALTER TABLE book_contracts
  DROP CONSTRAINT IF EXISTS book_contracts_book_id_key;

CREATE UNIQUE INDEX IF NOT EXISTS book_contracts_one_open_per_book_idx
  ON book_contracts(book_id)
  WHERE status NOT IN ('declined', 'terminated');

DROP INDEX IF EXISTS contract_applications_one_pending_per_book;

CREATE UNIQUE INDEX contract_applications_one_pending_per_book
  ON contract_applications(book_id)
  WHERE status IN (
    'submitted', 'pending', 'under_review', 'in_review', 'approved',
    'author_signed', 'fully_executed', 'active'
  );
