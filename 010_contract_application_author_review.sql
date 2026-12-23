CREATE TABLE IF NOT EXISTS contract_application_author_views (
  application_id BIGINT NOT NULL
    REFERENCES contract_applications(id) ON DELETE CASCADE,
  administrator_id INT NOT NULL
    REFERENCES users(id) ON DELETE CASCADE,
  first_viewed_at TIMESTAMP NOT NULL DEFAULT NOW(),
  last_viewed_at TIMESTAMP NOT NULL DEFAULT NOW(),
  view_count INT NOT NULL DEFAULT 0 CHECK (view_count >= 0),
  PRIMARY KEY (application_id, administrator_id)
);
