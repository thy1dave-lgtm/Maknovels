CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  username VARCHAR UNIQUE,
  email VARCHAR UNIQUE,
  password_hash TEXT,
  role VARCHAR DEFAULT 'reader',
  avatar_url TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE books (
  id SERIAL PRIMARY KEY,
  author_id INT REFERENCES users(id),
  title TEXT,
  synopsis TEXT,
  cover_url TEXT,
  genre VARCHAR,
  status VARCHAR DEFAULT 'draft',
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE chapters (
  id SERIAL PRIMARY KEY,
  book_id INT REFERENCES books(id),
  title TEXT,
  content TEXT,
  chapter_number INT,
  status VARCHAR DEFAULT 'draft',
  word_count INT,
  created_at TIMESTAMP DEFAULT NOW()
);
