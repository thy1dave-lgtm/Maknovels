CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username VARCHAR UNIQUE,
  email VARCHAR UNIQUE,
  password_hash TEXT,
  role VARCHAR DEFAULT 'reader',
  avatar_url TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS books (
  id SERIAL PRIMARY KEY,
  author_id INT REFERENCES users(id),
  title TEXT,
  synopsis TEXT,
  cover_url TEXT,
  genre VARCHAR,
  status VARCHAR DEFAULT 'draft',
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS chapters (
  id SERIAL PRIMARY KEY,
  book_id INT REFERENCES books(id),
  title TEXT,
  content TEXT,
  chapter_number INT,
  status VARCHAR DEFAULT 'draft',
  word_count INT,
  created_at TIMESTAMP DEFAULT NOW()
);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM chapters
    WHERE chapter_number IS NOT NULL
    GROUP BY book_id, chapter_number
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION
      'Cannot apply core schema migration: duplicate chapter numbers exist within a book';
  END IF;
END;
$$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM users
    WHERE email IS NOT NULL
    GROUP BY LOWER(email)
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION
      'Cannot apply core schema migration: duplicate email addresses differ only by case';
  END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS chapters_book_number_unique
  ON chapters(book_id, chapter_number);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_unique
  ON users(LOWER(email)) WHERE email IS NOT NULL;
CREATE INDEX IF NOT EXISTS books_status_created_idx
  ON books(status, created_at DESC);
CREATE INDEX IF NOT EXISTS chapters_book_status_number_idx
  ON chapters(book_id, status, chapter_number);
