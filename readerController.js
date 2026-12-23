const pool = require("./pool");
const asyncHandler = require("./asyncHandler");

const libraryStatuses = ["reading", "want_to_read", "completed"];

function httpError(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function positiveId(value, label) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647) {
    throw httpError(`${label} must be a positive integer`, 400);
  }
  return id;
}

function optionalText(value, label, maxLength) {
  if (value === undefined) return "";
  if (typeof value !== "string" || value.length > maxLength) {
    throw httpError(`${label} must be text no longer than ${maxLength} characters`, 400);
  }
  return value;
}

const listLibrary = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT l.book_id, l.reading_status, l.added_at, l.updated_at,
            b.title, b.cover_url, b.genre, b.author_id, u.username AS author_pen_name
     FROM reader_libraries l
     JOIN books b ON b.id = l.book_id
     JOIN book_contracts bc ON bc.book_id = b.id AND bc.status = 'signed'
     JOIN users u ON u.id = b.author_id
     WHERE l.user_id = $1 AND b.status = 'published' AND b.is_hidden = FALSE
     ORDER BY l.updated_at DESC, l.book_id DESC`,
    [req.user.id]
  );
  return res.json({ books: result.rows });
});

const saveLibraryBook = asyncHandler(async (req, res) => {
  const bookId = positiveId(req.body.bookId, "bookId");
  const status = req.body.status === undefined ? "reading" : req.body.status;
  if (!libraryStatuses.includes(status)) {
    throw httpError("status must be reading, want_to_read, or completed", 400);
  }

  const result = await pool.query(
    `INSERT INTO reader_libraries (user_id, book_id, reading_status)
     SELECT $1, b.id, $3
     FROM books b
     WHERE b.id = $2 AND b.status = 'published' AND b.is_hidden = FALSE
       AND EXISTS (
         SELECT 1 FROM book_contracts bc
         WHERE bc.book_id = b.id AND bc.status = 'signed'
       )
     ON CONFLICT (user_id, book_id)
     DO UPDATE SET reading_status = EXCLUDED.reading_status, updated_at = NOW()
     RETURNING book_id, reading_status, added_at, updated_at`,
    [req.user.id, bookId, status]
  );
  if (!result.rowCount) throw httpError("Published book not found", 404);
  return res.json({ book: result.rows[0] });
});

const removeLibraryBook = asyncHandler(async (req, res) => {
  const bookId = positiveId(req.params.bookId, "bookId");
  await pool.query(
    "DELETE FROM reader_libraries WHERE user_id = $1 AND book_id = $2",
    [req.user.id, bookId]
  );
  return res.json({ removed: true });
});

const listProgress = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT p.book_id, p.chapter_id, p.position, p.progress_percent, p.last_read_at,
            b.title, b.cover_url, c.title AS chapter_title, c.chapter_number
     FROM reading_progress p
     JOIN books b ON b.id = p.book_id
     JOIN book_contracts bc ON bc.book_id = b.id AND bc.status = 'signed'
     LEFT JOIN chapters c ON c.id = p.chapter_id
     WHERE p.user_id = $1 AND b.status = 'published' AND b.is_hidden = FALSE
     ORDER BY p.last_read_at DESC
     LIMIT 100`,
    [req.user.id]
  );
  return res.json({ progress: result.rows });
});

const saveProgress = asyncHandler(async (req, res) => {
  const bookId = positiveId(req.params.bookId, "bookId");
  const chapterId = positiveId(req.body.chapterId, "chapterId");
  const position = req.body.position === undefined ? 0 : req.body.position;
  const percent = req.body.progressPercent === undefined ? 0 : req.body.progressPercent;
  if (!Number.isSafeInteger(position) || position < 0 || position > 2147483647) {
    throw httpError("position must be a non-negative integer", 400);
  }
  if (typeof percent !== "number" || !Number.isFinite(percent) || percent < 0 || percent > 100) {
    throw httpError("progressPercent must be a number from 0 to 100", 400);
  }

  const client = await pool.connect();
  let transactionStarted = false;
  try {
    await client.query("BEGIN");
    transactionStarted = true;
    const chapter = await client.query(
      `SELECT c.id
       FROM chapters c
       JOIN books b ON b.id = c.book_id
       WHERE c.id = $1 AND c.book_id = $2 AND c.status = 'published'
         AND b.status = 'published' AND b.is_hidden = FALSE
         AND EXISTS (
           SELECT 1 FROM book_contracts bc
           WHERE bc.book_id = b.id AND bc.status = 'signed'
         )
         AND (c.is_free OR b.author_id = $3 OR $4::boolean OR EXISTS (
           SELECT 1 FROM chapter_unlocks cu
           WHERE cu.user_id = $3 AND cu.chapter_id = c.id
         ))`,
      [chapterId, bookId, req.user.id, ["admin", "superadmin"].includes(req.user.role)]
    );
    if (!chapter.rowCount) throw httpError("Published chapter not found in this book", 404);

    await client.query(
      `INSERT INTO reading_progress
         (user_id, book_id, chapter_id, position, progress_percent, last_read_at)
       VALUES ($1, $2, $3, $4, $5, NOW())
       ON CONFLICT (user_id, book_id)
       DO UPDATE SET chapter_id = EXCLUDED.chapter_id, position = EXCLUDED.position,
                     progress_percent = EXCLUDED.progress_percent, last_read_at = NOW()`,
      [req.user.id, bookId, chapterId, position, percent]
    );
    await client.query(
      `INSERT INTO reading_history (user_id, book_id, chapter_id, last_read_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (user_id, chapter_id)
       DO UPDATE SET last_read_at = NOW()`,
      [req.user.id, bookId, chapterId]
    );
    await client.query("COMMIT");
    transactionStarted = false;
    return res.json({ saved: true });
  } catch (error) {
    if (transactionStarted) await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

const listHistory = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT h.book_id, h.chapter_id, h.last_read_at,
            b.title, b.cover_url, c.title AS chapter_title, c.chapter_number
     FROM reading_history h
     JOIN books b ON b.id = h.book_id
     JOIN book_contracts bc ON bc.book_id = b.id AND bc.status = 'signed'
     JOIN chapters c ON c.id = h.chapter_id
     WHERE h.user_id = $1 AND b.status = 'published' AND b.is_hidden = FALSE
     ORDER BY h.last_read_at DESC
     LIMIT 100`,
    [req.user.id]
  );
  return res.json({ history: result.rows });
});

const clearHistory = asyncHandler(async (req, res) => {
  await pool.query("DELETE FROM reading_history WHERE user_id = $1", [req.user.id]);
  return res.json({ cleared: true });
});

const removeBookHistory = asyncHandler(async (req, res) => {
  const bookId = positiveId(req.params.bookId, "bookId");
  await pool.query(
    "DELETE FROM reading_history WHERE user_id = $1 AND book_id = $2",
    [req.user.id, bookId]
  );
  return res.json({ removed: true });
});

const listBookmarks = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT id, book_id, chapter_id, position, highlighted_text, note, created_at, updated_at
     FROM reader_bookmarks
     JOIN books b ON b.id = reader_bookmarks.book_id
     JOIN book_contracts bc ON bc.book_id = b.id AND bc.status = 'signed'
     WHERE user_id = $1
       AND b.status = 'published' AND b.is_hidden = FALSE
     ORDER BY created_at DESC
     LIMIT 100`,
    [req.user.id]
  );
  return res.json({ bookmarks: result.rows });
});

const createBookmark = asyncHandler(async (req, res) => {
  const chapterId = positiveId(req.body.chapterId, "chapterId");
  const position = req.body.position === undefined ? 0 : req.body.position;
  const highlightedText = optionalText(req.body.highlightedText, "highlightedText", 5000);
  const note = optionalText(req.body.note, "note", 5000);
  if (!Number.isSafeInteger(position) || position < 0 || position > 2147483647) {
    throw httpError("position must be a non-negative integer", 400);
  }
  const result = await pool.query(
    `INSERT INTO reader_bookmarks
       (user_id, book_id, chapter_id, position, highlighted_text, note)
     SELECT $1, b.id, c.id, $3, $4, $5
     FROM chapters c
     JOIN books b ON b.id = c.book_id
     WHERE c.id = $2 AND c.status = 'published'
       AND b.status = 'published' AND b.is_hidden = FALSE
       AND (c.is_free OR b.author_id = $1 OR $6::boolean OR EXISTS (
         SELECT 1 FROM chapter_unlocks cu
         WHERE cu.user_id = $1 AND cu.chapter_id = c.id
       ))
     RETURNING id, book_id, chapter_id, position, highlighted_text, note, created_at, updated_at`,
    [req.user.id, chapterId, position, highlightedText, note, ["admin", "superadmin"].includes(req.user.role)]
  );
  if (!result.rowCount) throw httpError("Published chapter not found", 404);
  return res.status(201).json({ bookmark: result.rows[0] });
});

const updateBookmark = asyncHandler(async (req, res) => {
  const bookmarkId = positiveId(req.params.bookmarkId, "bookmarkId");
  const highlightedText = optionalText(req.body.highlightedText, "highlightedText", 5000);
  const note = optionalText(req.body.note, "note", 5000);
  const result = await pool.query(
    `UPDATE reader_bookmarks
     SET highlighted_text = $1, note = $2, updated_at = NOW()
     WHERE id = $3 AND user_id = $4
       AND EXISTS (
         SELECT 1 FROM books b
         JOIN book_contracts bc ON bc.book_id = b.id AND bc.status = 'signed'
         WHERE b.id = reader_bookmarks.book_id AND b.status = 'published'
           AND b.is_hidden = FALSE
       )
     RETURNING id, book_id, chapter_id, position, highlighted_text, note, created_at, updated_at`,
    [highlightedText, note, bookmarkId, req.user.id]
  );
  if (!result.rowCount) throw httpError("Bookmark not found", 404);
  return res.json({ bookmark: result.rows[0] });
});

const deleteBookmark = asyncHandler(async (req, res) => {
  const bookmarkId = positiveId(req.params.bookmarkId, "bookmarkId");
  await pool.query(
    "DELETE FROM reader_bookmarks WHERE id = $1 AND user_id = $2",
    [bookmarkId, req.user.id]
  );
  return res.json({ removed: true });
});

const listFollowing = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT u.id AS author_id, u.username, u.avatar_url,
            COUNT(DISTINCT b.id)::int AS published_books,
            f.created_at AS followed_at
     FROM reader_follows f
     JOIN users u ON u.id = f.author_id AND u.role = 'author'
     JOIN books b ON b.author_id = u.id AND b.status = 'published' AND b.is_hidden = FALSE
     JOIN book_contracts bc ON bc.book_id = b.id AND bc.status = 'signed'
     WHERE f.user_id = $1
     GROUP BY u.id, f.created_at
     ORDER BY f.created_at DESC`,
    [req.user.id]
  );
  return res.json({ authors: result.rows });
});

const followAuthor = asyncHandler(async (req, res) => {
  const username = typeof req.params.username === "string" ? req.params.username.trim() : "";
  if (!username || username.length > 30) throw httpError("A valid author username is required", 400);
  const result = await pool.query(
    `INSERT INTO reader_follows (user_id, author_id)
     SELECT $1, u.id FROM users u
     WHERE LOWER(username) = LOWER($2) AND role = 'author' AND id <> $1
       AND EXISTS (
         SELECT 1 FROM books b
         JOIN book_contracts bc ON bc.book_id = b.id AND bc.status = 'signed'
         WHERE b.author_id = u.id AND b.status = 'published' AND b.is_hidden = FALSE
       )
     ON CONFLICT (user_id, author_id) DO NOTHING
     RETURNING author_id`,
    [req.user.id, username]
  );
  if (!result.rowCount) {
    const existing = await pool.query(
      `SELECT u.id FROM users u WHERE LOWER(u.username) = LOWER($1)
       AND u.role = 'author' AND u.id <> $2
       AND EXISTS (
         SELECT 1 FROM books b
         JOIN book_contracts bc ON bc.book_id = b.id AND bc.status = 'signed'
         WHERE b.author_id = u.id AND b.status = 'published' AND b.is_hidden = FALSE
       )`,
      [username, req.user.id]
    );
    if (!existing.rowCount) throw httpError("Author not found", 404);
  }
  return res.json({ following: true });
});

const unfollowAuthor = asyncHandler(async (req, res) => {
  const username = typeof req.params.username === "string" ? req.params.username.trim() : "";
  if (!username || username.length > 30) throw httpError("A valid author username is required", 400);
  await pool.query(
    `DELETE FROM reader_follows f
     USING users u
     WHERE f.user_id = $1 AND f.author_id = u.id AND LOWER(u.username) = LOWER($2)`,
    [req.user.id, username]
  );
  return res.json({ following: false });
});

const authorFollowerCount = asyncHandler(async (req, res) => {
  const username = typeof req.params.username === "string" ? req.params.username.trim() : "";
  if (!username || username.length > 30) throw httpError("A valid author username is required", 400);
  const result = await pool.query(
    `SELECT u.id AS author_id, COUNT(f.user_id)::int AS follower_count
     FROM users u
     LEFT JOIN reader_follows f ON f.author_id = u.id
     WHERE LOWER(u.username) = LOWER($1) AND u.role = 'author'
       AND EXISTS (
         SELECT 1 FROM books b
         JOIN book_contracts bc ON bc.book_id = b.id AND bc.status = 'signed'
         WHERE b.author_id = u.id AND b.status = 'published' AND b.is_hidden = FALSE
       )
     GROUP BY u.id`,
    [username]
  );
  if (!result.rowCount) throw httpError("Author not found", 404);
  return res.json(result.rows[0]);
});

const listNotifications = asyncHandler(async (req, res) => {
  const [result, count] = await Promise.all([
    pool.query(
    `SELECT n.id, n.title, n.body, n.page, n.application_type, n.application_id,
            n.target_book_id, COALESCE(n.target_book_id, a.book_id) AS linked_book_id,
            n.read_at, n.created_at
     FROM application_notifications n
     LEFT JOIN contract_applications a
       ON n.application_type = 'contract' AND a.id = n.application_id
     WHERE n.user_id = $1
     ORDER BY n.created_at DESC
     LIMIT 100`,
      [req.user.id]
    ),
    pool.query(
      `SELECT COUNT(*)::int AS unread_count
       FROM application_notifications
       WHERE user_id = $1 AND read_at IS NULL`,
      [req.user.id]
    )
  ]);
  return res.json({
    notifications: result.rows,
    unreadCount: count.rows[0].unread_count
  });
});

const markNotificationRead = asyncHandler(async (req, res) => {
  const notificationId = Number(req.params.notificationId);
  if (!Number.isSafeInteger(notificationId) || notificationId < 1) {
    throw httpError("A valid notification is required", 400);
  }
  const result = await pool.query(
    `UPDATE application_notifications
     SET read_at = COALESCE(read_at, NOW())
     WHERE id = $1 AND user_id = $2
     RETURNING id, read_at`,
    [notificationId, req.user.id]
  );
  if (!result.rowCount) throw httpError("Notification not found", 404);
  return res.json({ notification: result.rows[0] });
});

module.exports = {
  listLibrary,
  saveLibraryBook,
  removeLibraryBook,
  listProgress,
  saveProgress,
  listHistory,
  clearHistory,
  removeBookHistory,
  listBookmarks,
  createBookmark,
  updateBookmark,
  deleteBookmark,
  listFollowing,
  followAuthor,
  unfollowAuthor,
  authorFollowerCount,
  listNotifications,
  markNotificationRead
};
