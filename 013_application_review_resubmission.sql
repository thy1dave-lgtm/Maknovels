ALTER TABLE contract_applications
  ADD COLUMN IF NOT EXISTS information_request TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS information_request_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS information_response TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS information_response_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS resubmitted_at TIMESTAMP;

CREATE TABLE IF NOT EXISTS contract_application_history (
  id BIGSERIAL PRIMARY KEY,
  application_id BIGINT NOT NULL REFERENCES contract_applications(id) ON DELETE CASCADE,
  event VARCHAR(48) NOT NULL,
  actor_id INT REFERENCES users(id) ON DELETE SET NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS contract_application_chapter_views (
  application_id BIGINT NOT NULL REFERENCES contract_applications(id) ON DELETE CASCADE,
  book_id INT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  chapter_id INT NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
  administrator_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  first_viewed_at TIMESTAMP NOT NULL DEFAULT NOW(),
  PRIMARY KEY (application_id, administrator_id, chapter_id)
);

CREATE INDEX IF NOT EXISTS contract_application_chapter_views_lookup_idx
  ON contract_application_chapter_views(application_id, administrator_id);
