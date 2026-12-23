ALTER TABLE chapters ADD COLUMN IF NOT EXISTS is_free BOOLEAN;
ALTER TABLE chapters ADD COLUMN IF NOT EXISTS gem_cost INTEGER;

UPDATE chapters
SET is_free = COALESCE(chapter_number, 1) <= 5,
    gem_cost = CASE WHEN COALESCE(chapter_number, 1) <= 5 THEN 0 ELSE 5 END
WHERE is_free IS NULL OR gem_cost IS NULL;

ALTER TABLE chapters ALTER COLUMN is_free SET DEFAULT TRUE;
ALTER TABLE chapters ALTER COLUMN is_free SET NOT NULL;
ALTER TABLE chapters ALTER COLUMN gem_cost SET DEFAULT 0;
ALTER TABLE chapters ALTER COLUMN gem_cost SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chapters_gem_cost_consistent'
      AND conrelid = 'chapters'::regclass
  ) THEN
    ALTER TABLE chapters
      ADD CONSTRAINT chapters_gem_cost_consistent
      CHECK ((is_free AND gem_cost = 0) OR (NOT is_free AND gem_cost > 0));
  END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS wallets (
  user_id INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  balance INTEGER NOT NULL DEFAULT 0 CHECK (balance >= 0),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS gem_transactions (
  id BIGSERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind VARCHAR(32) NOT NULL
    CHECK (kind IN ('daily_reward', 'chapter_unlock', 'admin_adjustment', 'promotional_reward')),
  amount INTEGER NOT NULL CHECK (amount <> 0),
  balance_before INTEGER NOT NULL CHECK (balance_before >= 0),
  balance_after INTEGER NOT NULL CHECK (balance_after >= 0),
  reference_id BIGINT,
  idempotency_key VARCHAR(120),
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  CHECK (balance_after = balance_before + amount),
  UNIQUE (user_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS chapter_unlocks (
  id BIGSERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  chapter_id INT NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
  transaction_id BIGINT UNIQUE REFERENCES gem_transactions(id),
  gem_cost INTEGER NOT NULL CHECK (gem_cost >= 0),
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, chapter_id)
);

CREATE TABLE IF NOT EXISTS daily_reward_state (
  user_id INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  last_claim_date DATE,
  streak INTEGER NOT NULL DEFAULT 0 CHECK (streak >= 0)
);

CREATE TABLE IF NOT EXISTS daily_reward_claims (
  id BIGSERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  claim_date DATE NOT NULL,
  streak INTEGER NOT NULL CHECK (streak > 0),
  gems_awarded INTEGER NOT NULL CHECK (gems_awarded > 0),
  transaction_id BIGINT NOT NULL UNIQUE REFERENCES gem_transactions(id),
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, claim_date)
);

INSERT INTO wallets (user_id)
SELECT id FROM users
ON CONFLICT (user_id) DO NOTHING;

CREATE INDEX IF NOT EXISTS gem_transactions_user_created_idx
  ON gem_transactions(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS chapter_unlocks_user_idx
  ON chapter_unlocks(user_id, chapter_id);
