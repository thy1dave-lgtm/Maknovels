CREATE TABLE IF NOT EXISTS reader_libraries (
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id INT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  reading_status VARCHAR(20) NOT NULL DEFAULT 'reading'
    CHECK (reading_status IN ('reading', 'want_to_read', 'completed')),
  added_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, book_id)
);

CREATE TABLE IF NOT EXISTS reading_progress (
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id INT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  chapter_id INT REFERENCES chapters(id) ON DELETE SET NULL,
  position INTEGER NOT NULL DEFAULT 0 CHECK (position >= 0),
  progress_percent NUMERIC(5, 2) NOT NULL DEFAULT 0
    CHECK (progress_percent BETWEEN 0 AND 100),
  last_read_at TIMESTAMP NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, book_id)
);

CREATE TABLE IF NOT EXISTS reading_history (
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id INT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  chapter_id INT NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
  last_read_at TIMESTAMP NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, chapter_id)
);

CREATE TABLE IF NOT EXISTS reader_bookmarks (
  id BIGSERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id INT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  chapter_id INT NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
  position INTEGER NOT NULL DEFAULT 0 CHECK (position >= 0),
  highlighted_text TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reader_follows (
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  author_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, author_id),
  CHECK (user_id <> author_id)
);

CREATE INDEX IF NOT EXISTS reader_libraries_book_status_idx
  ON reader_libraries(book_id, reading_status);
CREATE INDEX IF NOT EXISTS reading_progress_user_updated_idx
  ON reading_progress(user_id, last_read_at DESC);
CREATE INDEX IF NOT EXISTS reading_history_user_read_idx
  ON reading_history(user_id, last_read_at DESC);
CREATE INDEX IF NOT EXISTS reader_bookmarks_user_created_idx
  ON reader_bookmarks(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS reader_follows_author_idx
  ON reader_follows(author_id, created_at DESC);
