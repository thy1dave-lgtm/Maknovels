ALTER TABLE chapters
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP NOT NULL DEFAULT NOW();

CREATE OR REPLACE FUNCTION touch_chapter_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS chapters_touch_updated_at ON chapters;
CREATE TRIGGER chapters_touch_updated_at
  BEFORE UPDATE ON chapters
  FOR EACH ROW
  EXECUTE FUNCTION touch_chapter_updated_at();

ALTER TABLE books
  ADD COLUMN IF NOT EXISTS author_completed_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS completed_by INT REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS discovery_section VARCHAR(40),
  ADD COLUMN IF NOT EXISTS discovery_featured_until TIMESTAMP,
  ADD COLUMN IF NOT EXISTS publication_block_reason TEXT NOT NULL DEFAULT '';

ALTER TABLE book_contracts
  ADD COLUMN IF NOT EXISTS contract_downloaded_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS final_signed_document BYTEA,
  ADD COLUMN IF NOT EXISTS final_document_sha256 VARCHAR(64);

ALTER TABLE application_notifications
  ADD COLUMN IF NOT EXISTS target_book_id INT REFERENCES books(id) ON DELETE SET NULL;

ALTER TABLE books
  DROP CONSTRAINT IF EXISTS books_discovery_section_check;
ALTER TABLE books
  ADD CONSTRAINT books_discovery_section_check
  CHECK (
    discovery_section IS NULL OR
    discovery_section IN ('Discover', 'New', 'Romance', 'Werewolves', 'Fantasy', 'MM', 'Urban')
  );

CREATE TABLE IF NOT EXISTS book_view_events (
  id BIGSERIAL PRIMARY KEY,
  book_id INT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  viewer_id INT REFERENCES users(id) ON DELETE SET NULL,
  source VARCHAR(24) NOT NULL DEFAULT 'book'
    CHECK (source IN ('discover', 'search', 'rank', 'library', 'book')),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS book_view_events_book_created_idx
  ON book_view_events(book_id, created_at DESC);

CREATE INDEX IF NOT EXISTS books_discovery_slot_idx
  ON books(discovery_section, discovery_featured_until DESC)
  WHERE status = 'published' AND is_hidden = FALSE;
