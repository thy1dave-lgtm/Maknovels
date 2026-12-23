const pool = require("./pool");
const asyncHandler = require("./asyncHandler");

const publicUserFields = `id, public_id AS user_id, username, full_name, email,
                          role, bio, avatar_url, created_at`;

function httpError(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}

const listAdmins = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT CASE WHEN users.role = 'superadmin' THEN NULL ELSE users.id END AS id,
            users.username,
            CASE WHEN users.role = 'superadmin' THEN NULL ELSE users.email END AS email,
            users.role,
            CASE WHEN users.role = 'superadmin' THEN NULL ELSE users.admin_assigned_at END AS admin_assigned_at,
            CASE WHEN users.role = 'superadmin' THEN NULL ELSE added_by.email END AS added_by
     FROM users
     LEFT JOIN users AS added_by ON added_by.id = users.admin_added_by
     WHERE users.role IN ('admin', 'superadmin')
     ORDER BY CASE users.role WHEN 'superadmin' THEN 0 ELSE 1 END, users.email`
  );
  return res.json({ admins: result.rows });
});

const addAdmin = asyncHandler(async (req, res) => {
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw httpError("Enter a valid registered email address", 400);
  }

  const result = await pool.query(
    `UPDATE users
     SET admin_previous_role = role,
         role = 'admin',
         admin_added_by = $1,
         admin_assigned_at = NOW()
     WHERE email = $2
       AND role NOT IN ('admin', 'superadmin')
     RETURNING id, username, email, role, admin_assigned_at`,
    [req.user.id, email]
  );
  if (!result.rowCount) {
    const existing = await pool.query("SELECT role FROM users WHERE email = $1", [email]);
    if (!existing.rowCount) throw httpError("No registered account uses that email", 404);
    throw httpError(existing.rows[0].role === "admin" || existing.rows[0].role === "superadmin"
      ? "This account already has admin access"
      : "This account cannot be promoted", 409);
  }
  return res.status(201).json({ admin: result.rows[0] });
});

const removeAdmin = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `UPDATE users
     SET role = CASE WHEN admin_previous_role IN ('reader', 'author')
                     THEN admin_previous_role ELSE 'reader' END,
         admin_previous_role = NULL,
         admin_added_by = NULL,
         admin_assigned_at = NULL
     WHERE id = $1 AND role = 'admin'
     RETURNING id, public_id AS user_id, email, role`,
    [req.params.userId]
  );
  if (!result.rowCount) throw httpError("Admin account not found or cannot be removed", 404);
  return res.json({ user: result.rows[0] });
});

const getUserByPublicId = asyncHandler(async (req, res) => {
  if (!/^[1-9]\d{8}$/.test(req.params.publicId)) {
    throw httpError("Enter a valid 9-digit MakNovels ID", 400);
  }
  const userResult = await pool.query(
    `SELECT ${publicUserFields}
     FROM users
     WHERE public_id = $1`,
    [req.params.publicId]
  );
  if (!userResult.rowCount) throw httpError("No account found with that MakNovels ID", 404);

  const user = userResult.rows[0];
  const booksResult = await pool.query(
    `SELECT id, title, synopsis, cover_url, genre, status, featured, is_hidden, created_at,
            (SELECT COUNT(*)::int FROM book_views bv WHERE bv.book_id = books.id) AS view_count
     FROM books
     WHERE author_id = $1
     ORDER BY created_at DESC`,
    [user.id]
  );
  const books = await Promise.all(booksResult.rows.map(async (book) => {
    const chapters = await pool.query(
      `SELECT id, title, content, chapter_number, status, word_count, created_at
       FROM chapters WHERE book_id = $1 ORDER BY chapter_number`,
      [book.id]
    );
    return Object.assign({}, book, { chapters: chapters.rows });
  }));
  delete user.id;
  return res.json({ user: Object.assign(user, { books }) });
});

const listBooksForAdmin = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT b.id, b.author_id, b.title, b.synopsis, b.cover_url, b.genre, b.status,
            b.featured, b.is_hidden, b.created_at, u.public_id AS author_user_id,
            (SELECT COUNT(*)::int FROM book_views bv WHERE bv.book_id = b.id) AS view_count,
            u.username AS author_name, u.email AS author_email,
            COUNT(c.id)::int AS chapter_count
     FROM books b
     JOIN users u ON u.id = b.author_id
     LEFT JOIN chapters c ON c.book_id = b.id
     GROUP BY b.id, u.public_id, u.username, u.email
     ORDER BY b.created_at DESC
     LIMIT 500`
  );
  return res.json({ books: result.rows });
});

const updateBook = asyncHandler(async (req, res) => {
  const fields = [];
  const values = [];
  const setField = (column, value) => {
    values.push(value);
    fields.push(`${column} = $${values.length}`);
  };
  if (typeof req.body.featured === "boolean") setField("featured", req.body.featured);
  if (typeof req.body.hidden === "boolean") setField("is_hidden", req.body.hidden);
  if (req.body.title !== undefined) {
    if (typeof req.body.title !== "string" || !req.body.title.trim() || req.body.title.length > 200) {
      throw httpError("Title must be between 1 and 200 characters", 400);
    }
    setField("title", req.body.title.trim());
  }
  if (req.body.synopsis !== undefined) {
    if (typeof req.body.synopsis !== "string" || req.body.synopsis.length > 10000) {
      throw httpError("Synopsis must be 10,000 characters or fewer", 400);
    }
    setField("synopsis", req.body.synopsis);
  }
  if (req.body.genre !== undefined) {
    if (typeof req.body.genre !== "string" || req.body.genre.length > 100) {
      throw httpError("Genre must be 100 characters or fewer", 400);
    }
    setField("genre", req.body.genre);
  }
  if (!fields.length) throw httpError("No supported book changes were provided", 400);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const current = await client.query(
      "SELECT id, author_id, status, is_hidden FROM books WHERE id = $1 FOR UPDATE",
      [req.params.bookId]
    );
    if (!current.rowCount) throw httpError("Book not found", 404);
    if (req.body.featured === true && current.rows[0].status !== "published") {
      throw httpError("Only published books can be featured on the home banner", 409);
    }
    values.push(req.params.bookId);
    const result = await client.query(
      `UPDATE books SET ${fields.join(", ")}
       WHERE id = $${values.length}
       RETURNING id, title, synopsis, genre, featured, is_hidden`,
      values
    );
    if (!result.rowCount) throw httpError("Book not found", 404);
    if (req.body.hidden === true && !current.rows[0].is_hidden) {
      await client.query(
        `INSERT INTO application_notifications
           (user_id, title, body, page, application_type, target_book_id)
         VALUES ($1, 'Book hidden by MakNovels',
                 $2, 'contracts', 'contract', $3)`,
        [current.rows[0].author_id, `Your book "${result.rows[0].title}" has been hidden by the MakNovels team. Contact an administrator if you need help restoring it.`, result.rows[0].id]
      );
    }
    await client.query("COMMIT");
    return res.json({ book: result.rows[0] });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

const deleteBook = asyncHandler(async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      "SELECT id, author_id, is_hidden, status FROM books WHERE id = $1 FOR UPDATE",
      [req.params.bookId]
    );
    if (!result.rowCount) throw httpError("Book not found", 404);
    await client.query(
      "UPDATE books SET status = 'draft', is_hidden = TRUE, archived_at = NOW() WHERE id = $1",
      [req.params.bookId]
    );
    if (!result.rows[0].is_hidden || result.rows[0].status !== "draft") {
      await client.query(
        `INSERT INTO application_notifications
           (user_id, title, body, page, application_type, target_book_id)
         VALUES ($1, 'Book archived by MakNovels', $2, 'contracts', 'contract', $3)`,
        [result.rows[0].author_id, "Your book has been archived by the MakNovels team. Contact an administrator if you need help restoring it.", result.rows[0].id]
      );
    }
    await client.query("COMMIT");
    return res.json({ message: "Book archived" });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

const updateChapterStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!["draft", "published"].includes(status)) {
    throw httpError("Status must be draft or published", 400);
  }
  const result = await pool.query(
    `UPDATE chapters
     SET status = $1
     WHERE id = $2
     RETURNING id, book_id, title, chapter_number, status, word_count`,
    [status, req.params.chapterId]
  );
  if (!result.rowCount) throw httpError("Chapter not found", 404);
  return res.json({ chapter: result.rows[0] });
});

const listChat = asyncHandler(async (req, res) => {
  const [messages, contacts] = await Promise.all([
    pool.query(
      `SELECT m.id, m.sender_id, u.username AS sender_name, u.role AS sender_role,
              m.text, m.mentions, m.reply_to, m.audio_mime, m.audio_name,
              (m.audio_data IS NOT NULL) AS has_audio,
              m.is_deleted, m.created_at
       FROM admin_chat_messages m
       JOIN users u ON u.id = m.sender_id
       ORDER BY m.id DESC LIMIT 200`
    ),
    pool.query(
      `SELECT id, username, email, role FROM users
       WHERE role IN ('admin', 'superadmin') ORDER BY username`
    )
  ]);
  return res.json({ messages: messages.rows.reverse(), contacts: contacts.rows });
});

const getChatAudio = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT audio_data, audio_mime
     FROM admin_chat_messages
     WHERE id = $1 AND is_deleted = FALSE`,
    [req.params.messageId]
  );
  if (!result.rowCount || !result.rows[0].audio_data) {
    throw httpError("Audio message not found", 404);
  }
  res.set("Content-Type", result.rows[0].audio_mime);
  res.set("Cache-Control", "private, no-store");
  return res.send(result.rows[0].audio_data);
});

const sendChatMessage = asyncHandler(async (req, res) => {
  const text = typeof req.body.text === "string" ? req.body.text.trim() : "";
  const audioBase64 = typeof req.body.audioBase64 === "string" ? req.body.audioBase64 : "";
  const audioMime = typeof req.body.audioMime === "string" ? req.body.audioMime : "";
  const audioName = typeof req.body.audioName === "string" ? req.body.audioName.slice(0, 255) : "";

  if (!text && !audioBase64) throw httpError("Write a message or attach an audio recording", 400);
  if (text.length > 5000) throw httpError("Messages must be 5,000 characters or fewer", 400);
  if (audioBase64 && (!/^audio\/(mpeg|mp4|ogg|webm|wav|x-wav)$/.test(audioMime) ||
      audioBase64.length > 7_000_000 || !/^[A-Za-z0-9+/]*={0,2}$/.test(audioBase64))) {
    throw httpError("Audio must be a supported format and no larger than 5 MB", 400);
  }
  const replyTo = req.body.replyTo == null ? null : Number(req.body.replyTo);
  if (replyTo !== null && (!Number.isSafeInteger(replyTo) || replyTo < 1)) {
    throw httpError("Reply target is invalid", 400);
  }
  const mentions = Array.isArray(req.body.mentions)
    ? [...new Set(req.body.mentions.map(Number).filter(Number.isSafeInteger))]
    : [];
  if (mentions.length) {
    const validMentions = await pool.query(
      `SELECT id FROM users WHERE id = ANY($1::int[]) AND role IN ('admin', 'superadmin')`,
      [mentions]
    );
    if (validMentions.rowCount !== mentions.length) {
      throw httpError("Mentions must refer to current administrators", 400);
    }
  }
  if (replyTo !== null) {
    const reply = await pool.query("SELECT id FROM admin_chat_messages WHERE id = $1", [replyTo]);
    if (!reply.rowCount) throw httpError("The message being replied to no longer exists", 404);
  }
  const audioData = audioBase64 ? Buffer.from(audioBase64, "base64") : null;
  if (audioData && audioData.length > 5 * 1024 * 1024) {
    throw httpError("Audio must be no larger than 5 MB", 400);
  }
  const result = await pool.query(
    `INSERT INTO admin_chat_messages
       (sender_id, text, mentions, reply_to, audio_data, audio_mime, audio_name)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id`,
    [req.user.id, text, mentions, replyTo, audioData, audioBase64 ? audioMime : null,
      audioBase64 ? audioName : null]
  );
  return res.status(201).json({ messageId: result.rows[0].id });
});

const deleteChatMessage = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `UPDATE admin_chat_messages
     SET is_deleted = TRUE, text = '', audio_data = NULL, audio_name = NULL
     WHERE id = $1 AND (sender_id = $2 OR $3 = 'superadmin')
     RETURNING id`,
    [req.params.messageId, req.user.id, req.user.role]
  );
  if (!result.rowCount) throw httpError("Message not found or not yours to delete", 404);
  return res.json({ message: "Message deleted" });
});

const listContests = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT id, title, COALESCE(description, introduction, '') AS description,
            introduction, cover_url, rules, structured_rules, samples, prizes,
            font_identifier, starts_at, ends_at, prize_gems, max_books,
            CASE
              WHEN status = 'completed' THEN 'completed'
              WHEN status = 'closed' OR ends_at <= NOW() THEN 'closed'
              WHEN status = 'live' OR (public_visible = TRUE AND starts_at <= NOW() AND ends_at > NOW()) THEN 'live'
              WHEN status = 'scheduled' OR starts_at > NOW() THEN 'scheduled'
              ELSE 'draft'
            END AS status,
            created_at
     FROM admin_contests
     WHERE public_visible = TRUE
       AND status NOT IN ('draft')
     ORDER BY starts_at`
  );
  return res.json({ contests: result.rows });
});

const createContest = asyncHandler(async (req, res) => {
  const body = req.body || {};
  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (!title || title.length > 100) throw httpError("A contest title of 1 to 100 characters is required", 400);
  const startsAt = typeof body.startsAt === "string" ? body.startsAt.slice(0, 10) : "";
  const endsAt = typeof body.endsAt === "string" ? body.endsAt.slice(0, 10) : "";
  const starts = Date.parse(`${startsAt}T00:00:00Z`);
  const ends = Date.parse(`${endsAt}T00:00:00Z`);
  if (!startsAt || !endsAt || !Number.isFinite(starts) || !Number.isFinite(ends) || ends <= starts) {
    throw httpError("Provide valid start and end dates. Entry opens and closes at 00:00 Africa/Accra time.", 400);
  }
  const samples = Array.isArray(body.samples) ? body.samples : [];
  const genres = samples.map((sample) => Number(sample.genreId)).filter(Number.isSafeInteger);
  if (new Set(genres).size !== genres.length) throw httpError("Each contest sample must select a unique genre", 400);
  for (const sample of samples) {
    if (!sample.templateId) throw httpError("Every contest sample requires a prompt template", 400);
    const words = String(sample.prompt || "").trim().split(/\s+/).filter(Boolean).length;
    if (words < 100) throw httpError("Every contest sample prompt must contain at least 100 words", 400);
  }
  const prizes = Array.isArray(body.prizes) ? body.prizes : [];
  const entryLimit = Number(body.maxBooks || body.entryLimit || 50);
  if (!Number.isInteger(entryLimit) || entryLimit < 1 || entryLimit > 500) {
    throw httpError("The contest entry limit must be from 1 to 500", 400);
  }
  const publish = body.publish === true;
  const status = publish ? (starts > Date.now() ? "scheduled" : "live") : "draft";
  const changeHistory = [{ action: publish ? "published" : "draft_created", administratorId: req.user.id, timestamp: new Date().toISOString() }];
  const result = await pool.query(
    `INSERT INTO admin_contests
       (title, description, introduction, cover_url, rules, structured_rules, samples, prizes,
        eligibility, font_identifier, salutation, salutation_template_id, introduction_template_id,
        starts_at, ends_at, prize_gems, max_books, entry_limit, status, public_visible,
        created_by, last_editor_id, published_at, change_history)
     VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9::jsonb,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24::jsonb)
     RETURNING *`,
    [
      title, String(body.description || body.introduction || ""), String(body.introduction || ""),
      body.coverUrl ? String(body.coverUrl) : null, String(body.rules || ""),
      JSON.stringify(body.structuredRules || []), JSON.stringify(samples), JSON.stringify(prizes),
      JSON.stringify(body.eligibility || {}), String(body.fontIdentifier || "Inter"),
      String(body.salutation || ""), body.salutationTemplateId ? String(body.salutationTemplateId) : null,
      body.introductionTemplateId ? String(body.introductionTemplateId) : null,
      new Date(starts), new Date(ends), Number(body.prizeGems || 0),
      entryLimit, entryLimit, status, publish, req.user.id, req.user.id,
      publish ? new Date() : null, JSON.stringify(changeHistory)
    ]
  );
  if (samples.length) {
    for (let index = 0; index < samples.length; index += 1) {
      const sample = samples[index];
      await pool.query(
        `INSERT INTO contest_samples
           (contest_id, banner_url, genre_id, prompt_template_id, prompt, display_order)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (contest_id, display_order)
         DO UPDATE SET banner_url=EXCLUDED.banner_url, genre_id=EXCLUDED.genre_id,
                       prompt_template_id=EXCLUDED.prompt_template_id, prompt=EXCLUDED.prompt`,
        [result.rows[0].id, sample.bannerUrl || null, sample.genreId || null,
         sample.templateId, sample.prompt || "", index + 1]
      );
    }
  }
  return res.status(201).json({ contest: result.rows[0] });
});

const listAdminContests = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT c.*, u.username AS last_editor_username,
            (SELECT COUNT(*)::int FROM contest_applications ca WHERE ca.contest_id = c.id) AS entry_count
     FROM admin_contests c
     LEFT JOIN users u ON u.id = c.last_editor_id
     ORDER BY c.updated_at DESC`
  );
  return res.json({ contests: result.rows });
});

const getContestDetails = asyncHandler(async (req, res) => {
  const contestId = Number(req.params.contestId);
  if (!Number.isSafeInteger(contestId) || contestId < 1) throw httpError("A valid contest is required", 400);
  const result = await pool.query(
    `SELECT c.*, u.username AS last_editor_username
     FROM admin_contests c LEFT JOIN users u ON u.id = c.last_editor_id
     WHERE c.id = $1 AND c.public_visible = TRUE AND c.status <> 'draft'`,
    [contestId]
  );
  if (!result.rowCount) throw httpError("Contest not found", 404);
  const books = await pool.query(
    `SELECT b.id, b.title, b.cover_url, b.synopsis, b.genre, b.status,
            COALESCE(v.view_count,0)::int AS view_count,
            COALESCE(l.library_count,0)::int AS library_count,
            GREATEST(b.updated_at, c.chapter_updated_at) AS latest_update
     FROM contest_applications ca
     JOIN books b ON b.id = ca.book_id
     LEFT JOIN (SELECT book_id, COUNT(*)::int view_count FROM book_views GROUP BY book_id) v ON v.book_id=b.id
     LEFT JOIN (SELECT book_id, COUNT(*)::int library_count FROM reader_libraries GROUP BY book_id) l ON l.book_id=b.id
     LEFT JOIN (SELECT book_id, MAX(updated_at) chapter_updated_at FROM chapters GROUP BY book_id) c ON c.book_id=b.id
     WHERE ca.contest_id=$1 AND ca.status='approved'
       AND b.status='published' AND b.is_hidden=FALSE
     ORDER BY latest_update DESC NULLS LAST`,
    [contestId]
  );
  return res.json({ contest: result.rows[0], books: books.rows });
});

const updateContest = asyncHandler(async (req, res) => {
  const contestId = Number(req.params.contestId);
  const expectedVersion = Number(req.body.version);
  if (!Number.isSafeInteger(contestId) || contestId < 1 ||
      !Number.isSafeInteger(expectedVersion) || expectedVersion < 1) {
    throw httpError("A valid contest and version are required", 400);
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const existing = await client.query(
      "SELECT id, version, status, change_history FROM admin_contests WHERE id=$1 FOR UPDATE",
      [contestId]
    );
    if (!existing.rowCount) throw httpError("Contest not found", 404);
    if (existing.rows[0].status === "completed") throw httpError("Completed contest history cannot be amended", 409);
    if (existing.rows[0].version !== expectedVersion) throw httpError("This contest changed elsewhere. Reload it before saving.", 409);
    const body = req.body;
    const nextVersion = expectedVersion + 1;
    const history = Array.isArray(existing.rows[0].change_history) ? existing.rows[0].change_history : [];
    history.push({ action: "amended", administratorId: req.user.id, timestamp: new Date().toISOString(), fields: Object.keys(body).filter((key) => key !== "version") });
    const result = await client.query(
      `UPDATE admin_contests SET
         title=COALESCE($1,title), description=COALESCE($2,description),
         introduction=COALESCE($3,introduction), cover_url=COALESCE($4,cover_url),
         rules=COALESCE($5,rules), structured_rules=COALESCE($6::jsonb,structured_rules),
         samples=COALESCE($7::jsonb,samples), prizes=COALESCE($8::jsonb,prizes),
         eligibility=COALESCE($9::jsonb,eligibility), font_identifier=COALESCE($10,font_identifier),
         salutation=COALESCE($11,salutation), starts_at=COALESCE($12,starts_at),
         ends_at=COALESCE($13,ends_at), entry_limit=COALESCE($14,entry_limit),
         version=$15, last_editor_id=$16, updated_at=NOW(), change_history=$17::jsonb
       WHERE id=$18 RETURNING *`,
      [
        body.title || null, body.description || null, body.introduction || null, body.coverUrl || null,
        body.rules || null, body.structuredRules ? JSON.stringify(body.structuredRules) : null,
        body.samples ? JSON.stringify(body.samples) : null, body.prizes ? JSON.stringify(body.prizes) : null,
        body.eligibility ? JSON.stringify(body.eligibility) : null, body.fontIdentifier || null,
        body.salutation || null, body.startsAt ? new Date(`${String(body.startsAt).slice(0,10)}T00:00:00Z`) : null,
        body.endsAt ? new Date(`${String(body.endsAt).slice(0,10)}T00:00:00Z`) : null,
        body.entryLimit ? Number(body.entryLimit) : null, nextVersion, req.user.id,
        JSON.stringify(history), contestId
      ]
    );
    await client.query("COMMIT");
    return res.json({ contest: result.rows[0] });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

const publishContest = asyncHandler(async (req, res) => {
  const contestId = Number(req.params.contestId);
  if (!Number.isSafeInteger(contestId) || contestId < 1) throw httpError("A valid contest is required", 400);
  const contest = await pool.query(
    "SELECT id, title, introduction, cover_url, starts_at, ends_at, status FROM admin_contests WHERE id=$1",
    [contestId]
  );
  if (!contest.rowCount) throw httpError("Contest not found", 404);
  const row = contest.rows[0];
  if (!row.title || !row.starts_at || !row.ends_at) throw httpError("A title and complete schedule are required", 400);
  const live = new Date(row.starts_at).getTime() <= Date.now();
  const status = live ? "live" : "scheduled";
  const result = await pool.query(
    `UPDATE admin_contests SET status=$1, public_visible=TRUE, published_at=COALESCE(published_at,NOW()),
                              updated_at=NOW(), last_editor_id=$2 WHERE id=$3 RETURNING *`,
    [status, req.user.id, contestId]
  );
  await pool.query(
    `INSERT INTO contest_scheduler_events (contest_id,event_type)
     VALUES ($1,'live_notification') ON CONFLICT (contest_id,event_type) DO NOTHING`,
    [contestId]
  );
  return res.json({ contest: result.rows[0] });
});

const listContestJudiciary = asyncHandler(async (req, res) => {
  const contestId = req.query.contestId ? Number(req.query.contestId) : null;
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  const parameters = [];
  const filters = [];
  if (contestId) { parameters.push(contestId); filters.push(`ca.contest_id=$${parameters.length}`); }
  if (search) { parameters.push(`%${search}%`); const p = parameters.length; filters.push(`(b.title ILIKE $${p} OR u.username ILIKE $${p} OR u.public_id ILIKE $${p})`); }
  const where = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
  const entries = await pool.query(
    `SELECT ca.id, ca.contest_id, ca.book_id, ca.author_id, ca.status, ca.submitted_at,
            ac.title AS contest_title, ac.status AS contest_status,
            b.title AS book_title, b.cover_url, b.genre, b.synopsis, b.status AS book_status,
            u.username AS author_username, u.public_id AS author_public_id,
            COALESCE((SELECT COUNT(*)::int FROM contest_judging_actions a WHERE a.application_id=ca.id),0) AS action_count
     FROM contest_applications ca
     JOIN admin_contests ac ON ac.id=ca.contest_id
     JOIN books b ON b.id=ca.book_id
     JOIN users u ON u.id=ca.author_id
     ${where}
     ORDER BY ca.submitted_at DESC`,
    parameters
  );
  const contests = await pool.query(
    `SELECT id,title,status,starts_at,ends_at,
            (SELECT COUNT(*)::int FROM contest_applications ca WHERE ca.contest_id=admin_contests.id) AS entry_count
     FROM admin_contests
     WHERE status IN ('scheduled','live','closed','completed')
     ORDER BY starts_at DESC`
  );
  return res.json({ contests: contests.rows, entries: entries.rows });
});

const judgeContestEntry = asyncHandler(async (req, res) => {
  const applicationId = Number(req.params.applicationId);
  const action = typeof req.body.action === "string" ? req.body.action.trim() : "";
  const allowed = ["reviewed", "approved", "keep", "shortlist", "finalist", "flagged", "removed", "restored", "winner", "completed"];
  if (!Number.isSafeInteger(applicationId) || applicationId < 1) throw httpError("A valid entry is required", 400);
  if (!allowed.includes(action)) throw httpError("Choose a valid judging action", 400);
  if (["flagged", "removed", "restored"].includes(action) && !String(req.body.reason || "").trim()) {
    throw httpError("A reason is required for this judging action", 400);
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const entry = await client.query(
      `SELECT ca.id, ca.contest_id, ca.author_id, ca.status, ac.status AS contest_status
       FROM contest_applications ca JOIN admin_contests ac ON ac.id=ca.contest_id
       WHERE ca.id=$1 FOR UPDATE`,
      [applicationId]
    );
    if (!entry.rowCount) throw httpError("Contest entry not found", 404);
    if (entry.rows[0].contest_status === "scheduled") throw httpError("Scheduled contests are view-only in Judiciary", 409);
    await client.query(
      `INSERT INTO contest_judging_actions
         (contest_id, application_id, administrator_id, action, reason, evidence, score)
       VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb)`,
      [entry.rows[0].contest_id, applicationId, req.user.id, action,
       String(req.body.reason || "").trim(), String(req.body.evidence || "").trim(),
       JSON.stringify(req.body.score || {})]
    );
    const status = action === "removed" ? "rejected" : action === "restored" ? "approved" : entry.rows[0].status;
    if (action === "removed" || action === "restored") {
      await client.query("UPDATE contest_applications SET status=$1 WHERE id=$2", [status, applicationId]);
    }
    await client.query("COMMIT");
    return res.json({ applicationId, action });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

const declareContestWinners = asyncHandler(async (req, res) => {
  const contestId = Number(req.params.contestId);
  const winners = Array.isArray(req.body.winners) ? req.body.winners : [];
  if (!Number.isSafeInteger(contestId) || contestId < 1) throw httpError("A valid contest is required", 400);
  if (!winners.length) throw httpError("At least one winner is required", 400);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const contest = await client.query(
      "SELECT id, status, prizes FROM admin_contests WHERE id=$1 FOR UPDATE",
      [contestId]
    );
    if (!contest.rowCount) throw httpError("Contest not found", 404);
    if (!["closed", "completed", "live"].includes(contest.rows[0].status)) throw httpError("Winners can only be declared after entry closure", 409);
    for (const winner of winners) {
      const applicationId = Number(winner.applicationId);
      if (!Number.isSafeInteger(applicationId) || applicationId < 1) throw httpError("A valid winning entry is required", 400);
      await client.query(
        `INSERT INTO contest_winners
           (contest_id, application_id, prize_title, prize_order, declared_by)
         VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (contest_id, application_id, prize_title) DO NOTHING`,
        [contestId, applicationId, String(winner.prizeTitle || "Winner").trim(), Number(winner.prizeOrder || 1), req.user.id]
      );
    }
    await client.query("UPDATE admin_contests SET status='completed', updated_at=NOW(), last_editor_id=$1 WHERE id=$2", [req.user.id, contestId]);
    await client.query("COMMIT");
    return res.json({ contestId, winnersDeclared: winners.length });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

const listContestPromptTemplates = asyncHandler(async (req, res) => {
  const result = await pool.query(
    "SELECT id,title,category,structure FROM contest_prompt_templates WHERE is_active=TRUE ORDER BY category,title"
  );
  return res.json({ templates: result.rows });
});

const listContestFonts = asyncHandler(async (req, res) => {
  const result = await pool.query(
    "SELECT identifier,label,category,google_fonts_url FROM contest_fonts WHERE is_active=TRUE ORDER BY category,label"
  );
  return res.json({ fonts: result.rows });
});

const submitContestApplication = asyncHandler(async (req, res) => {
  const contestId = Number(req.params.contestId);
  const bookId = Number(req.body.bookId);
  if (!Number.isSafeInteger(contestId) || contestId < 1 ||
      !Number.isSafeInteger(bookId) || bookId < 1) {
    throw httpError("A valid contest and book are required", 400);
  }
  const eligibilityAnswers = req.body.eligibilityAnswers;
  if (!eligibilityAnswers || typeof eligibilityAnswers !== "object" ||
      Array.isArray(eligibilityAnswers) ||
      JSON.stringify(eligibilityAnswers).length > 20000) {
    throw httpError("Eligibility answers are required", 400);
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const contest = await client.query(
      `SELECT id, title, max_books, entry_limit, samples, eligibility
       FROM admin_contests
       WHERE id = $1 AND public_visible=TRUE
         AND (status='live' OR (starts_at <= NOW() AND ends_at > NOW()))
         AND ends_at > NOW()
       FOR UPDATE`,
      [contestId]
    );
    if (!contest.rowCount) throw httpError("This contest is not accepting applications", 409);
    const book = await client.query(
      `SELECT b.id, b.title, b.genre
       FROM books b
       WHERE b.id = $1 AND b.author_id = $2 AND b.status = 'published' AND b.is_hidden = FALSE
       FOR UPDATE`,
      [bookId, req.user.id]
    );
    if (!book.rowCount) throw httpError("Choose one of your published books", 403);
    const allowedGenres = (contest.rows[0].samples || [])
      .map((sample) => String(sample.genreId || sample.genre_id || ""));
    if (allowedGenres.length && !allowedGenres.includes(String(book.rows[0].genre || ""))) {
      throw httpError("This book genre is not eligible for the selected contest", 403);
    }
    const limit = await client.query(
      "SELECT COUNT(*)::int AS count FROM contest_applications WHERE contest_id = $1",
      [contestId]
    );
    if (limit.rows[0].count >= Number(contest.rows[0].max_books)) {
      throw httpError("This contest has reached its book limit", 409);
    }
    const inserted = await client.query(
      `INSERT INTO contest_applications
         (contest_id, book_id, author_id, eligibility_answers, status)
       VALUES ($1, $2, $3, $4::jsonb, 'pending')
       ON CONFLICT (contest_id, author_id) DO NOTHING
       RETURNING id, contest_id, book_id, author_id, status, submitted_at`,
      [contestId, bookId, req.user.id, JSON.stringify(eligibilityAnswers)]
    );
    if (!inserted.rowCount) throw httpError("You have already submitted a book to this contest", 409);
    await client.query("COMMIT");
    return res.status(201).json({ application: inserted.rows[0] });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

const listAdminApplications = asyncHandler(async (req, res) => {
  const category = ["all", "contract", "contest"].includes(req.query.category)
    ? req.query.category : "all";
  const status = typeof req.query.status === "string" ? req.query.status : "all";
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  const page = Math.max(1, Number(req.query.page) || 1);
  const perPage = Math.min(100, Math.max(1, Number(req.query.perPage) || 25));
  const offset = (page - 1) * perPage;

  const [contracts, contests] = await Promise.all([
    category === "contest"
      ? { rows: [] }
      : pool.query(
          `SELECT a.id, 'contract' AS application_type, a.owner_id AS author_id,
                  u.public_id AS author_public_id,
                  a.book_id, a.contract_type, a.status, a.submitted_at,
                  a.reviewed_at, a.review_notes AS rejection_reason,
                  a.information_request, a.information_request_at,
                  a.information_response, a.information_response_at, a.resubmitted_at,
                  b.title AS book_title, u.username AS author_name, u.email AS author_email,
                  bc.id AS contract_id, bc.status AS contract_status,
                  bc.agreement_text, bc.template_version, bc.editor_signed_by,
                  bc.editor_signed_at, bc.sent_at,
                  COALESCE(json_agg(json_build_object(
                    'id', d.id, 'side', d.document_side, 'mimeType', d.mime_type
                  ) ORDER BY d.document_side) FILTER (WHERE d.id IS NOT NULL), '[]') AS documents,
                  NULL::jsonb AS eligibility_answers
           FROM contract_applications a
           JOIN books b ON b.id = a.book_id
           LEFT JOIN users u ON u.id = a.owner_id
           LEFT JOIN book_contracts bc ON bc.application_id = a.id
           LEFT JOIN contract_documents d ON d.application_id = a.id
           WHERE a.status IN ('submitted', 'pending', 'under_review', 'in_review')
             AND ($1 = 'all' OR a.status = $1)
             AND ($2 = '' OR b.title ILIKE '%' || $2 || '%' OR u.username ILIKE '%' || $2 || '%' OR u.email ILIKE '%' || $2 || '%')
           GROUP BY a.id, b.title, u.username, u.email, u.public_id, bc.id
           ORDER BY a.submitted_at DESC
           LIMIT $3 OFFSET $4`,
          [status, search, perPage, offset]
        ),
    category === "contract"
      ? { rows: [] }
      : pool.query(
          `SELECT ca.id, 'contest' AS application_type, ca.author_id,
                  u.public_id AS author_public_id, ca.book_id,
                  NULL AS contract_type, ca.status, ca.submitted_at, ca.reviewed_at,
                  ca.rejection_reason, b.title AS book_title,
                  u.username AS author_name, u.email AS author_email,
                  NULL::bigint AS contract_id, NULL::varchar AS contract_status,
                  NULL::text AS agreement_text, NULL::int AS template_version,
                  NULL::int AS editor_signed_by, NULL::timestamp AS editor_signed_at,
                  NULL::timestamp AS sent_at, '[]'::json AS documents,
                  ca.eligibility_answers,
                  ac.title AS contest_title
           FROM contest_applications ca
           JOIN admin_contests ac ON ac.id = ca.contest_id
           JOIN books b ON b.id = ca.book_id
           JOIN users u ON u.id = ca.author_id
           WHERE ($1 = 'all' OR ca.status = $1)
             AND ($2 = '' OR ac.title ILIKE '%' || $2 || '%' OR b.title ILIKE '%' || $2 || '%' OR u.username ILIKE '%' || $2 || '%' )
           ORDER BY ca.submitted_at DESC
           LIMIT $3 OFFSET $4`,
          [status, search, perPage, offset]
        )
  ]);
  const applications = [...contracts.rows, ...contests.rows]
    .sort((a, b) => new Date(b.submitted_at) - new Date(a.submitted_at))
    .slice(0, perPage);
  return res.json({ applications, page, perPage });
});

const recordContractApplicationAuthorView = asyncHandler(async (req, res) => {
  const applicationId = Number(req.params.applicationId);
  if (!Number.isSafeInteger(applicationId) || applicationId < 1) {
    throw httpError("A valid contract application is required", 400);
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const application = await client.query(
      `SELECT a.id, a.owner_id, a.book_id, u.public_id AS author_public_id
       FROM contract_applications a
       JOIN users u ON u.id = a.owner_id
       JOIN books b ON b.id = a.book_id AND b.author_id = a.owner_id
       WHERE a.id = $1
       FOR UPDATE OF a`,
      [applicationId]
    );
    if (!application.rowCount) throw httpError("Contract application not found", 404);
    await client.query(
      `INSERT INTO contract_application_author_views
         (application_id, administrator_id, view_count)
       VALUES ($1, $2, 1)
       ON CONFLICT (application_id, administrator_id)
       DO UPDATE SET last_viewed_at = NOW(),
                     view_count = contract_application_author_views.view_count + 1`,
      [applicationId, req.user.id]
    );
    const views = await client.query(
      `SELECT COALESCE(SUM(view_count), 0)::int AS review_views
       FROM contract_application_author_views
       WHERE application_id = $1`,
      [applicationId]
    );
    await client.query("COMMIT");
    return res.json({
      applicationId,
      authorPublicId: application.rows[0].author_public_id,
      bookId: application.rows[0].book_id,
      reviewViews: views.rows[0].review_views
    });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

const recordContractApplicationBookView = asyncHandler(async (req, res) => {
  const applicationId = Number(req.params.applicationId);
  const bookId = Number(req.params.bookId);
  const chapterId = Number(req.params.chapterId);
  if (!Number.isSafeInteger(applicationId) || applicationId < 1 ||
      !Number.isSafeInteger(bookId) || bookId < 1 ||
      !Number.isSafeInteger(chapterId) || chapterId < 1) {
    throw httpError("A valid application, book and chapter are required", 400);
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const match = await client.query(
      `SELECT c.id
       FROM contract_applications a
       JOIN books b ON b.id = a.book_id AND b.author_id = a.owner_id
       JOIN chapters c ON c.book_id = b.id
       WHERE a.id = $1 AND b.id = $2 AND c.id = $3
       FOR SHARE`,
      [applicationId, bookId, chapterId]
    );
    if (!match.rowCount) {
      throw httpError("The chapter does not belong to the book under this application", 404);
    }
    await client.query(
      `INSERT INTO contract_application_chapter_views
         (application_id, book_id, chapter_id, administrator_id)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (application_id, administrator_id, chapter_id) DO NOTHING`,
      [applicationId, bookId, chapterId, req.user.id]
    );
    await client.query(
      `INSERT INTO book_views (book_id, viewer_id)
       VALUES ($1, $2)
       ON CONFLICT (book_id, viewer_id) DO NOTHING`,
      [bookId, req.user.id]
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  const views = await pool.query(
    "SELECT COUNT(*)::int AS view_count FROM book_views WHERE book_id = $1",
    [bookId]
  );
  return res.json({ bookId, viewCount: views.rows[0].view_count });
});

const reviewContestApplication = asyncHandler(async (req, res) => {
  const applicationId = Number(req.params.applicationId);
  if (!Number.isSafeInteger(applicationId) || applicationId < 1) {
    throw httpError("A valid contest application is required", 400);
  }
  const decision = req.body.decision;
  if (!["in_review", "approved", "rejected"].includes(decision)) {
    throw httpError("Choose in_review, approved or rejected", 400);
  }
  const reason = typeof req.body.reason === "string" ? req.body.reason.trim() : "";
  if (decision === "rejected" && !reason) {
    throw httpError("A rejection reason is required", 400);
  }
  if (reason.length > 2000) throw httpError("The reason is too long", 400);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const application = await client.query(
      `SELECT ca.id, ca.status, ca.author_id, ca.contest_id, ac.title AS contest_title
       FROM contest_applications ca
       JOIN admin_contests ac ON ac.id = ca.contest_id
       WHERE ca.id = $1
       FOR UPDATE`,
      [applicationId]
    );
    if (!application.rowCount) throw httpError("Contest application not found", 404);
    if (application.rows[0].status !== "pending" &&
        application.rows[0].status !== "in_review") {
      throw httpError("This contest application has already been reviewed", 409);
    }
    const updated = await client.query(
      `UPDATE contest_applications
       SET status = $1, reviewed_by = $2, reviewed_at = NOW(), rejection_reason = $3
       WHERE id = $4
       RETURNING id, status, reviewed_at, rejection_reason`,
      [decision, req.user.id, decision === "rejected" ? reason : "", applicationId]
    );
    await client.query(
      `INSERT INTO application_decisions
         (application_type, application_id, administrator_id, decision, reason)
       VALUES ('contest', $1, $2, $3, $4)`,
      [applicationId, req.user.id, decision, reason]
    );
    const contestTitle = application.rows[0].contest_title;
    await client.query(
      `INSERT INTO application_notifications
         (user_id, title, body, page, application_type, application_id)
       VALUES ($1, $2, $3, 'contests', 'contest', $4)`,
      [
        application.rows[0].author_id,
        decision === "approved" ? "Contest entry approved" : decision === "rejected" ? "Contest entry rejected" : "Contest entry under review",
        decision === "approved"
          ? `Your entry for "${contestTitle}" was approved.`
          : decision === "rejected"
            ? `Your entry for "${contestTitle}" was rejected: ${reason}`
            : `Your entry for "${contestTitle}" is under review.`,
        applicationId
      ]
    );
    await client.query("COMMIT");
    return res.json({ application: updated.rows[0] });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

module.exports = {
  listAdmins,
  addAdmin,
  removeAdmin,
  getUserByPublicId,
  listBooksForAdmin,
  updateBook,
  deleteBook,
  updateChapterStatus,
  listChat,
  getChatAudio,
  sendChatMessage,
  deleteChatMessage,
  listContests,
  createContest,
  listAdminContests,
  getContestDetails,
  updateContest,
  publishContest,
  listContestJudiciary,
  judgeContestEntry,
  declareContestWinners,
  listContestPromptTemplates,
  listContestFonts,
  submitContestApplication,
  listAdminApplications,
  reviewContestApplication,
  recordContractApplicationAuthorView,
  recordContractApplicationBookView
};
