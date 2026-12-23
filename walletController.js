const pool = require("./pool");
const asyncHandler = require("./asyncHandler");

function httpError(message, status, code) {
  const error = new Error(message);
  error.status = status;
  if (code) error.code = code;
  return error;
}

function rewardForStreak(streak) {
  const day = ((streak - 1) % 7) + 1;
  return day === 1 ? 2 : day === 2 ? 3 : day === 7 ? 15 : 5;
}

function nextDailyStreak(lastClaimDate, today, yesterday, streak) {
  if (lastClaimDate === today) return Number(streak) || 0;
  return lastClaimDate === yesterday ? (Number(streak) || 0) + 1 : 1;
}

function visibleDailyStreak(lastClaimDate, today, yesterday, streak) {
  return lastClaimDate === today || lastClaimDate === yesterday ? Number(streak) || 0 : 0;
}

async function ensureWallet(client, userId) {
  await client.query(
    "INSERT INTO wallets (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING",
    [userId]
  );
}

const getWallet = asyncHandler(async (req, res) => {
  await pool.query(
    "INSERT INTO wallets (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING",
    [req.user.id]
  );
  const [wallet, state, claims, unlocks, transactions, dates] = await Promise.all([
    pool.query("SELECT balance FROM wallets WHERE user_id = $1", [req.user.id]),
    pool.query(
      `SELECT last_claim_date::text, streak,
              (((NOW() AT TIME ZONE 'Africa/Accra') - INTERVAL '16 hours')::date)::text AS today,
              ((((NOW() AT TIME ZONE 'Africa/Accra') - INTERVAL '16 hours')::date) - 1)::text AS yesterday
       FROM daily_reward_state WHERE user_id = $1`,
      [req.user.id]
    ),
    pool.query(
      `SELECT claim_date::text, gems_awarded
       FROM daily_reward_claims WHERE user_id = $1
       ORDER BY claim_date DESC LIMIT 7`,
      [req.user.id]
    ),
    pool.query(
      "SELECT chapter_id FROM chapter_unlocks WHERE user_id = $1 ORDER BY chapter_id",
      [req.user.id]
    ),
    pool.query(
      `SELECT kind, amount, balance_after, reference_id, description, created_at
       FROM gem_transactions WHERE user_id = $1
       ORDER BY id DESC LIMIT 100`,
      [req.user.id]
    ),
    pool.query(
      "SELECT (((NOW() AT TIME ZONE 'Africa/Accra') - INTERVAL '16 hours')::date)::text AS today",
      []
    )
  ]);
  const dailyState = state.rows[0] || {};
  const storedStreak = Number(dailyState.streak) || 0;
  const today = dates.rows[0].today;
  const checkedIn = dailyState.last_claim_date === today;
  const streak = visibleDailyStreak(dailyState.last_claim_date, today, dailyState.yesterday, storedStreak);
  const nextStreak = nextDailyStreak(dailyState.last_claim_date, today, dailyState.yesterday, storedStreak);
  return res.json({
    balance: Number(wallet.rows[0].balance),
    unlockedChapterIds: unlocks.rows.map((row) => String(row.chapter_id)),
    daily: {
      streak,
      lastClaimDate: dailyState.last_claim_date || null,
      checkedIn,
      nextRewardGems: rewardForStreak(checkedIn ? streak + 1 : nextStreak),
      recentDays: claims.rows.reverse().map((claim) => claim.claim_date)
    },
    transactions: transactions.rows,
    recentClaims: claims.rows
  });
});

const claimDailyReward = asyncHandler(async (req, res) => {
  const client = await pool.connect();
  let transactionStarted = false;
  try {
    await client.query("BEGIN");
    transactionStarted = true;
    await ensureWallet(client, req.user.id);
    await client.query(
      "INSERT INTO daily_reward_state (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING",
      [req.user.id]
    );
    const stateResult = await client.query(
      "SELECT last_claim_date::text, streak FROM daily_reward_state WHERE user_id = $1 FOR UPDATE",
      [req.user.id]
    );
    const walletResult = await client.query(
      "SELECT balance FROM wallets WHERE user_id = $1 FOR UPDATE",
      [req.user.id]
    );
    const datesResult = await client.query(
      `SELECT (((NOW() AT TIME ZONE 'Africa/Accra') - INTERVAL '16 hours')::date)::text AS today,
              ((((NOW() AT TIME ZONE 'Africa/Accra') - INTERVAL '16 hours')::date) - 1)::text AS yesterday`
    );
    const state = stateResult.rows[0];
    const wallet = walletResult.rows[0];
    const { today, yesterday } = datesResult.rows[0];
    if (state.last_claim_date === today) {
      await client.query("COMMIT");
      transactionStarted = false;
      return res.json({
        balance: Number(wallet.balance),
        streak: Number(state.streak),
        gemsAwarded: 0,
        checkedIn: true
      });
    }

    const streak = nextDailyStreak(state.last_claim_date, today, yesterday, state.streak);
    const amount = rewardForStreak(streak);
    const balanceBefore = Number(wallet.balance);
    const balanceAfter = balanceBefore + amount;
    const updated = await client.query(
      "UPDATE wallets SET balance = $1, updated_at = NOW() WHERE user_id = $2 RETURNING balance",
      [balanceAfter, req.user.id]
    );
    const ledger = await client.query(
      `INSERT INTO gem_transactions
         (user_id, kind, amount, balance_before, balance_after, idempotency_key, description)
       VALUES ($1, 'daily_reward', $2, $3, $4, $5, $6)
       RETURNING id`,
      [req.user.id, amount, balanceBefore, balanceAfter, `daily:${today}`, `Daily check-in day ${streak}`]
    );
    await client.query(
      `INSERT INTO daily_reward_claims (user_id, claim_date, streak, gems_awarded, transaction_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [req.user.id, today, streak, amount, ledger.rows[0].id]
    );
    await client.query(
      `UPDATE daily_reward_state
       SET last_claim_date = $1, streak = $2
       WHERE user_id = $3`,
      [today, streak, req.user.id]
    );
    await client.query("COMMIT");
    transactionStarted = false;
    return res.json({
      balance: Number(updated.rows[0].balance),
      streak,
      gemsAwarded: amount,
      checkedIn: true
    });
  } catch (error) {
    if (transactionStarted) await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

const unlockChapter = asyncHandler(async (req, res) => {
  const client = await pool.connect();
  let transactionStarted = false;
  try {
    await client.query("BEGIN");
    transactionStarted = true;
    const chapterResult = await client.query(
      `SELECT c.id, c.title, c.is_free, c.gem_cost, b.author_id
       FROM chapters c
       JOIN books b ON b.id = c.book_id
       WHERE c.id = $1 AND c.status = 'published'
         AND b.status = 'published' AND b.publication_approved_at IS NOT NULL
         AND b.is_hidden = FALSE
         AND EXISTS (
           SELECT 1 FROM book_contracts bc
           WHERE bc.book_id = b.id AND bc.status = 'signed'
         )
       FOR UPDATE OF c, b`,
      [req.params.chapterId]
    );
    if (!chapterResult.rowCount) throw httpError("Chapter not found", 404);
    const chapter = chapterResult.rows[0];
    const privileged = req.user.role === "admin" || req.user.role === "superadmin" ||
      String(chapter.author_id) === String(req.user.id);

    if (chapter.is_free || privileged) {
      await client.query("COMMIT");
      transactionStarted = false;
      return res.json({ unlocked: true, isFree: Boolean(chapter.is_free), charged: 0 });
    }

    const existing = await client.query(
      "SELECT id FROM chapter_unlocks WHERE user_id = $1 AND chapter_id = $2",
      [req.user.id, chapter.id]
    );
    if (existing.rowCount) {
      const current = await client.query(
        "SELECT balance FROM wallets WHERE user_id = $1",
        [req.user.id]
      );
      await client.query("COMMIT");
      transactionStarted = false;
      return res.json({
        unlocked: true,
        alreadyUnlocked: true,
        charged: 0,
        balance: Number(current.rows[0] ? current.rows[0].balance : 0)
      });
    }

    await ensureWallet(client, req.user.id);
    const walletResult = await client.query(
      "SELECT balance FROM wallets WHERE user_id = $1 FOR UPDATE",
      [req.user.id]
    );
    const balanceBefore = Number(walletResult.rows[0].balance);
    const cost = Number(chapter.gem_cost);
    if (balanceBefore < cost) {
      throw httpError("Not enough Gems to unlock this chapter", 402, "INSUFFICIENT_GEMS");
    }

    const balanceAfter = balanceBefore - cost;
    const updated = await client.query(
      "UPDATE wallets SET balance = $1, updated_at = NOW() WHERE user_id = $2 RETURNING balance",
      [balanceAfter, req.user.id]
    );
    const ledger = await client.query(
      `INSERT INTO gem_transactions
         (user_id, kind, amount, balance_before, balance_after, reference_id,
          idempotency_key, description)
       VALUES ($1, 'chapter_unlock', $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      [req.user.id, -cost, balanceBefore, balanceAfter, chapter.id,
        `unlock:${chapter.id}`, `Unlocked chapter: ${chapter.title}`]
    );
    await client.query(
      `INSERT INTO chapter_unlocks (user_id, chapter_id, transaction_id, gem_cost)
       VALUES ($1, $2, $3, $4)`,
      [req.user.id, chapter.id, ledger.rows[0].id, cost]
    );
    await client.query("COMMIT");
    transactionStarted = false;
    return res.json({
      unlocked: true,
      charged: cost,
      balance: Number(updated.rows[0].balance)
    });
  } catch (error) {
    if (transactionStarted) await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

module.exports = {
  getWallet,
  claimDailyReward,
  unlockChapter,
  _test: { rewardForStreak, nextDailyStreak, visibleDailyStreak }
};
