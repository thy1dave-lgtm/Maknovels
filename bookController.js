const pool = require("./pool");
const asyncHandler = require("./asyncHandler");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const COVER_DIR = path.join(__dirname, "uploads", "covers");

function badRequest(message) {
  const error = new Error(message);
  error.status = 400;
  throw error;
}

function approvedCoverMime(buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  if (buffer.length >= 8 &&
      buffer[0] === 0x89 && buffer.toString("ascii", 1, 4) === "PNG" &&
      buffer[4] === 0x0d && buffer[5] === 0x0a && buffer[6] === 0x1a && buffer[7] === 0x0a) {
    return "image/png";
  }
  if (buffer.length >= 12 &&
      buffer.toString("ascii", 0, 4) === "RIFF" &&
      buffer.toString("ascii", 8, 12) === "WEBP") {
    return "image/webp";
  }
  return null;
}

const uploadCover = asyncHandler(async (req, res) => {
  if (!req.file) badRequest("A valid book cover file is required");
  if (!["image/jpeg", "image/png", "image/webp"].includes(req.file.mimetype)) {
    badRequest("Book covers must be JPG, PNG or WEBP");
  }
  const mime = approvedCoverMime(req.file.buffer);
  if (!mime) badRequest("The uploaded file is not a valid approved image");

  fs.mkdirSync(COVER_DIR, { recursive: true, mode: 0o700 });
  const fileName = `${crypto.randomBytes(16).toString("hex")}.${mime === "image/jpeg" ? "jpg" : mime === "image/png" ? "png" : "webp"}`;
  const storagePath = path.join(COVER_DIR, fileName);
  fs.writeFileSync(storagePath, req.file.buffer, { mode: 0o600 });

  try {
    const inserted = await pool.query(
      `INSERT INTO uploaded_images
         (owner_id, original_name, mime_type, storage_path, byte_size, validated_at)
       VALUES ($1, $2, $3, $4, $5, NOW())
       RETURNING id, owner_id, mime_type, byte_size, validated_at`,
      [req.user.id, path.basename(req.file.originalname).slice(0, 255), mime, storagePath, req.file.size]
    );
    const asset = inserted.rows[0];
    return res.status(201).json({
      asset: {
        id: asset.id,
        url: `/api/books/covers/${asset.id}`,
        mimeType: asset.mime_type,
        validated: Boolean(asset.validated_at)
      }
    });
  } catch (error) {
    fs.unlinkSync(storagePath);
    throw error;
  }
});

const deliverCover = asyncHandler(async (req, res) => {
  const assetId = Number(req.params.assetId);
  if (!Number.isSafeInteger(assetId) || assetId < 1) {
    const error = new Error("Cover not found");
    error.status = 404;
    throw error;
  }
  const result = await pool.query(
    `SELECT i.id, i.owner_id, i.mime_type, i.storage_path,
            b.status AS book_status, b.is_hidden, bc.status AS contract_status
     FROM uploaded_images i
     LEFT JOIN books b ON b.cover_asset_id = i.id
     LEFT JOIN LATERAL (
       SELECT status FROM book_contracts
       WHERE book_id = b.id
       ORDER BY created_at DESC, id DESC
       LIMIT 1
     ) bc ON TRUE
     WHERE i.id = $1
     LIMIT 1`,
    [assetId]
  );
  if (!result.rowCount) {
    const error = new Error("Cover not found");
    error.status = 404;
    throw error;
  }
  const asset = result.rows[0];
  const privileged = req.user && ["admin", "superadmin"].includes(req.user.role);
  const owner = req.user && String(req.user.id) === String(asset.owner_id);
  const publicCover = Boolean(asset.owner_id);
  if (!owner && !privileged && !publicCover) {
    const error = new Error("You are not authorized to access this cover");
    error.status = 403;
    throw error;
  }
  const publicPublishedCover = asset.book_status === "published" &&
    asset.is_hidden === false && asset.contract_status === "signed";
  if (!fs.existsSync(asset.storage_path)) {
    const error = new Error("Cover file is unavailable");
    error.status = 404;
    throw error;
  }
  res.set("Cache-Control", publicPublishedCover ? "public, max-age=3600" : "private, no-store");
  return res.type(asset.mime_type).sendFile(asset.storage_path);
});

const createBook = asyncHandler(async (req, res) => {
  const { title, synopsis = req.body.description || null, genre = req.body.genres && req.body.genres[0] || null } = req.body;
  const status = req.body.status === undefined ? "draft" : req.body.status;

  if (typeof title !== "string" || !title.trim()) {
    const error = new Error("Title is required");
    error.status = 400;
    throw error;
  }

  if (!["draft", "published"].includes(status)) {
    const error = new Error("Status must be draft or published");
    error.status = 400;
    throw error;
  }
  if (status === "published") {
    const error = new Error("Books can only be published after contract execution and separate administrator publication approval");
    error.status = 409;
    throw error;
  }
  const coverAssetId = req.body.cover_asset_id === undefined ? req.body.coverAssetId : req.body.cover_asset_id;
  if (coverAssetId === undefined || coverAssetId === null || coverAssetId === "") {
    badRequest("A valid uploaded book cover is required");
  }
  const coverAsset = await pool.query(
    `SELECT id FROM uploaded_images
     WHERE id = $1 AND owner_id = $2 AND validated_at IS NOT NULL`,
    [coverAssetId, req.user.id]
  );
  if (!coverAsset.rowCount) badRequest("The uploaded cover is invalid or does not belong to this author");
  const coverUrl = `/api/books/covers/${coverAsset.rows[0].id}`;

  const result = await pool.query(
    `INSERT INTO books (author_id, title, synopsis, cover_url, cover_asset_id, genre, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id, author_id, title, synopsis, cover_url, cover_asset_id, genre, status, created_at`,
    [req.user.id, title.trim(), synopsis, coverUrl, coverAsset.rows[0].id, genre, "draft"]
  );

  return res.status(201).json({ book: result.rows[0] });
});

const listBooks = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT b.id, b.author_id, b.title, b.synopsis, b.cover_url, b.genre, b.status,
            b.featured, b.created_at,
            CASE WHEN b.discovery_featured_until > NOW()
                 THEN b.discovery_section ELSE NULL END AS discovery_section,
            b.discovery_featured_until, b.completed_at,
            'signed' AS contract_status,
            (b.publication_approved_at IS NOT NULL) AS signed_ag_eligible,
            bc.signed_at AS contract_signed_at,
            (SELECT COUNT(*)::int FROM book_view_events ve WHERE ve.book_id = b.id) AS view_count,
            u.username AS author_pen_name,
            COALESCE(
              json_agg(json_build_object(
                'id', c.id,
                'title', c.title,
                'chapter_number', c.chapter_number,
                'status', c.status,
                'is_free', c.is_free,
                'gem_cost', c.gem_cost,
                'word_count', c.word_count,
                'created_at', c.created_at,
                'updated_at', c.updated_at
              ) ORDER BY c.chapter_number) FILTER (WHERE c.id IS NOT NULL),
              '[]'
            ) AS chapters
     FROM books b
     JOIN users u ON u.id = b.author_id
     JOIN book_contracts bc ON bc.book_id = b.id AND bc.status = 'signed'
     LEFT JOIN chapters c ON c.book_id = b.id AND c.status = $2
     WHERE b.status = $1 AND b.is_hidden = FALSE
       AND b.publication_approved_at IS NOT NULL
     GROUP BY b.id, u.username, bc.signed_at
     ORDER BY (b.discovery_featured_until > NOW()) DESC,
              b.featured DESC, b.created_at DESC`,
    ["published", "published"]
  );

  return res.json({ books: result.rows });
});

const listMyBooks = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT b.id, b.author_id, b.title, b.synopsis, b.cover_url, b.genre, b.status,
            b.featured, b.created_at, bc.status AS contract_status,
            b.author_completed_at, b.completed_at, b.completed_by,
            b.discovery_section, b.discovery_featured_until, b.publication_block_reason,
            (bc.status = 'signed' AND b.status = 'published'
              AND b.publication_approved_at IS NOT NULL) AS signed_ag_eligible,
            bc.contract_downloaded_at,
            (SELECT COUNT(*)::int FROM book_view_events ve WHERE ve.book_id = b.id) AS view_count,
            COALESCE(
              json_agg(json_build_object(
                'id', c.id,
                'title', c.title,
                'content', c.content,
                'chapter_number', c.chapter_number,
                'status', c.status,
                'is_free', c.is_free,
                'gem_cost', c.gem_cost,
                'word_count', c.word_count,
                'created_at', c.created_at,
                'updated_at', c.updated_at
              ) ORDER BY c.chapter_number) FILTER (WHERE c.id IS NOT NULL),
              '[]'
            ) AS chapters
     FROM books b
     LEFT JOIN book_contracts bc ON bc.book_id = b.id
     LEFT JOIN chapters c ON c.book_id = b.id
     WHERE b.author_id = $1 AND b.is_hidden = FALSE
     GROUP BY b.id, bc.status, bc.contract_downloaded_at
     ORDER BY b.created_at DESC`,
    [req.user.id]
  );
  return res.json({ books: result.rows });
});

const recordBookView = asyncHandler(async (req, res) => {
  const bookId = Number(req.params.id);
  if (!Number.isSafeInteger(bookId) || bookId < 1) {
    const error = new Error("A valid published book is required");
    error.status = 400;
    throw error;
  }
  const source = ["discover", "search", "rank", "library", "book"].includes(req.body?.source)
    ? req.body.source
    : "book";
  const recorded = await pool.query(
    `INSERT INTO book_view_events (book_id, viewer_id, source)
     SELECT b.id, $2, $3
     FROM books b
     WHERE b.id = $1 AND b.status = 'published' AND b.is_hidden = FALSE
       AND b.publication_approved_at IS NOT NULL
     RETURNING id`,
    [bookId, req.user?.id || null, source]
  );
  if (!recorded.rowCount) {
    const error = new Error("This book is not available for public reading");
    error.status = 404;
    throw error;
  }
  const count = await pool.query(
    "SELECT COUNT(*)::int AS view_count FROM book_view_events WHERE book_id = $1",
    [bookId]
  );
  return res.status(201).json({ bookId, viewCount: count.rows[0].view_count });
});

const getBook = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT id, author_id, title, synopsis, cover_url, genre, status, created_at
     FROM books
     WHERE id = $1 AND status = $2 AND is_hidden = FALSE
       AND publication_approved_at IS NOT NULL
       AND EXISTS (
         SELECT 1 FROM book_contracts bc
         WHERE bc.book_id = books.id AND bc.status = 'signed'
       )`,
    [req.params.id, "published"]
  );

  if (result.rowCount === 0) {
    const error = new Error("Book not found");
    error.status = 404;
    throw error;
  }

  return res.json({ book: result.rows[0] });
});

const createChapter = asyncHandler(async (req, res) => {
  const bookResult = await pool.query(
    "SELECT id FROM books WHERE id = $1 AND author_id = $2",
    [req.params.id, req.user.id]
  );

  if (bookResult.rowCount === 0) {
    const error = new Error("Book not found or not owned by current author");
    error.status = 404;
    throw error;
  }

  const { title, content, chapter_number: chapterNumber } = req.body;
  const status = req.body.status === undefined ? "draft" : req.body.status;
  if (typeof title !== "string" || !title.trim() ||
      typeof content !== "string" ||
      !Number.isInteger(chapterNumber) || chapterNumber < 1) {
    const error = new Error("Title, content, and a positive chapter_number are required");
    error.status = 400;
    throw error;
  }

  if (!["draft", "published"].includes(status)) {
    const error = new Error("Status must be draft or published");
    error.status = 400;
    throw error;
  }

  const isFree = req.body.is_free === undefined ? chapterNumber <= 5 : req.body.is_free;
  const gemCost = req.body.gem_cost === undefined ? (isFree ? 0 : 5) : req.body.gem_cost;
  if (typeof isFree !== "boolean" || !Number.isInteger(gemCost) || gemCost < 0 ||
      (isFree && gemCost !== 0) || (!isFree && gemCost < 1)) {
    const error = new Error("Chapter access must be free or have a positive Gem cost");
    error.status = 400;
    throw error;
  }
  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;
  const result = await pool.query(
    `INSERT INTO chapters
       (book_id, title, content, chapter_number, status, word_count, is_free, gem_cost)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id, book_id, title, content, chapter_number, status, is_free,
               gem_cost, word_count, created_at`,
    [req.params.id, title.trim(), content, chapterNumber, status, wordCount, isFree, gemCost]
  );

  return res.status(201).json({ chapter: result.rows[0] });
});

const saveChapter = asyncHandler(async (req, res) => {
  const bookId = positiveId(req.params.id, "bookId");
  const chapterNumber = positiveId(req.params.chapterNumber, "chapterNumber");
  const { title, content } = req.body;
  const status = req.body.status === undefined ? "draft" : req.body.status;
  if (typeof title !== "string" || !title.trim() || typeof content !== "string") {
    const error = new Error("Title and content are required");
    error.status = 400;
    throw error;
  }
  if (!["draft", "published"].includes(status)) {
    const error = new Error("Status must be draft or published");
    error.status = 400;
    throw error;
  }
  const isFree = req.body.is_free === undefined ? chapterNumber <= 5 : req.body.is_free;
  const gemCost = req.body.gem_cost === undefined ? (isFree ? 0 : 5) : req.body.gem_cost;
  if (typeof isFree !== "boolean" || !Number.isInteger(gemCost) || gemCost < 0 ||
      (isFree && gemCost !== 0) || (!isFree && gemCost < 1)) {
    const error = new Error("Chapter access must be free or have a positive Gem cost");
    error.status = 400;
    throw error;
  }
  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;
  const client = await pool.connect();
  let transactionStarted = false;
  try {
    await client.query("BEGIN");
    transactionStarted = true;
    const book = await client.query(
      "SELECT id FROM books WHERE id = $1 AND author_id = $2 FOR UPDATE",
      [bookId, req.user.id]
    );
    if (!book.rowCount) {
      const error = new Error("Book not found or not owned by current author");
      error.status = 404;
      throw error;
    }
    const result = await client.query(
      `INSERT INTO chapters
         (book_id, title, content, chapter_number, status, word_count, is_free, gem_cost)
       SELECT b.id, $2, $3, $4, $5, $6, $7, $8
       FROM books b
       WHERE b.id = $1 AND b.author_id = $9
       ON CONFLICT (book_id, chapter_number)
       DO UPDATE SET title = EXCLUDED.title, content = EXCLUDED.content,
                     status = EXCLUDED.status, word_count = EXCLUDED.word_count,
                     is_free = EXCLUDED.is_free, gem_cost = EXCLUDED.gem_cost
       WHERE chapters.status <> 'archived'
       RETURNING id, book_id, title, content, chapter_number, status, is_free,
                 gem_cost, word_count, created_at`,
      [bookId, title.trim(), content, chapterNumber, status, wordCount, isFree, gemCost, req.user.id]
    );
    if (!result.rowCount) {
      const error = new Error("Archived chapter numbers cannot be reused");
      error.status = 409;
      throw error;
    }
    await client.query("COMMIT");
    transactionStarted = false;
    return res.json({ chapter: result.rows[0] });
  } catch (error) {
    if (transactionStarted) await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

const archiveChapter = asyncHandler(async (req, res) => {
  const bookId = positiveId(req.params.id, "bookId");
  const chapterNumber = positiveId(req.params.chapterNumber, "chapterNumber");
  const result = await pool.query(
    `UPDATE chapters c
     SET status = 'archived'
     FROM books b
     WHERE c.book_id = b.id AND b.id = $1 AND b.author_id = $2
       AND c.chapter_number = $3
     RETURNING c.id`,
    [bookId, req.user.id, chapterNumber]
  );
  if (!result.rowCount) {
    const error = new Error("Chapter not found or not owned by current author");
    error.status = 404;
    throw error;
  }
  return res.json({ archived: true });
});

function positiveId(value, label) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) {
    const error = new Error(`${label} must be a positive integer`);
    error.status = 400;
    throw error;
  }
  return id;
}

const updateBook = asyncHandler(async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const bookResult = await client.query(
      "SELECT id, status FROM books WHERE id = $1 AND author_id = $2 FOR UPDATE",
      [req.params.id, req.user.id]
    );
    if (bookResult.rowCount === 0) {
      const error = new Error("Book not found or not owned by current author");
      error.status = 404;
      throw error;
    }
    const coverResult = await client.query(
      "SELECT cover_url, cover_asset_id FROM books WHERE id = $1",
      [req.params.id]
    );
    const existingCover = coverResult.rows[0] || {};

    const { title } = req.body;
    if (typeof title !== "string" || !title.trim()) {
      const error = new Error("Title is required");
      error.status = 400;
      throw error;
    }

    const chapters = req.body.chapters;
    if (chapters !== undefined && !Array.isArray(chapters)) {
      const error = new Error("Chapters must be an array");
      error.status = 400;
      throw error;
    }

    if (chapters) {
      for (let index = 0; index < chapters.length; index += 1) {
        const chapter = chapters[index];
        if (!chapter || typeof chapter !== "object" || Array.isArray(chapter)) {
          const error = new Error("Each chapter must be an object");
          error.status = 400;
          throw error;
        }
        const chapterTitle = chapter.title || chapter.t;
        const content = chapter.content || chapter.x || "";
        const status = chapter.status === "archived" || chapter.st === "a"
          ? "archived"
          : chapter.status === "published" || chapter.st === "p" ? "published" : "draft";
        const chapterNumber = Number.isInteger(chapter.chapter_number) && chapter.chapter_number > 0
          ? chapter.chapter_number
          : index + 1;
        if (typeof chapterTitle !== "string" || !chapterTitle.trim() || typeof content !== "string") {
          const error = new Error("Each chapter requires a title and content");
          error.status = 400;
          throw error;
        }

        const wordCount = Number.isInteger(chapter.word_count)
          ? chapter.word_count
          : Number.isInteger(chapter.w) ? chapter.w : (content.trim() ? content.trim().split(/\s+/).length : 0);
        const existing = await client.query(
          "SELECT id, is_free, gem_cost FROM chapters WHERE book_id = $1 AND chapter_number = $2",
          [req.params.id, chapterNumber]
        );
        const isFree = chapter.is_free === undefined
          ? existing.rowCount ? existing.rows[0].is_free : chapterNumber <= 5
          : chapter.is_free;
        const gemCost = chapter.gem_cost === undefined
          ? chapter.is_free === undefined && existing.rowCount
            ? Number(existing.rows[0].gem_cost)
            : isFree ? 0 : existing.rowCount
              ? Math.max(1, Number(existing.rows[0].gem_cost))
              : 5
          : chapter.gem_cost;
        if (typeof isFree !== "boolean" || !Number.isInteger(gemCost) || gemCost < 0 ||
            (isFree && gemCost !== 0) || (!isFree && gemCost < 1)) {
          const error = new Error("Chapter access must be free or have a positive Gem cost");
          error.status = 400;
          throw error;
        }
        if (existing.rowCount) {
          await client.query(
            `UPDATE chapters
             SET title = $1, content = $2, status = $3, word_count = $4,
                 is_free = $5, gem_cost = $6
             WHERE id = $7`,
            [chapterTitle.trim(), content, status, wordCount, isFree, gemCost, existing.rows[0].id]
          );
        } else {
          await client.query(
            `INSERT INTO chapters
               (book_id, title, content, chapter_number, status, word_count, is_free, gem_cost)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
            [req.params.id, chapterTitle.trim(), content, chapterNumber, status, wordCount, isFree, gemCost]
          );
        }
      }

    }

    const requestedStatus = req.body.status;
    if (requestedStatus !== undefined && !["draft", "published"].includes(requestedStatus)) {
      const error = new Error("Status must be draft or published");
      error.status = 400;
      throw error;
    }
    if (requestedStatus === "published") {
      const error = new Error("Books can only be published after contract execution and separate administrator publication approval");
      error.status = 409;
      throw error;
    }
    const bookStatus = requestedStatus || bookResult.rows[0].status;
    const synopsis = req.body.synopsis === undefined ? req.body.description || null : req.body.synopsis;
    let coverAssetId = existingCover.cover_asset_id;
    let coverUrl = existingCover.cover_url;
    const replacementAssetId = req.body.cover_asset_id === undefined ? req.body.coverAssetId : req.body.cover_asset_id;
    if (replacementAssetId !== undefined) {
      if (replacementAssetId === null || replacementAssetId === "") {
        badRequest("The existing cover must be preserved; a replacement cover cannot be empty");
      }
      const coverAsset = await client.query(
        `SELECT id FROM uploaded_images
         WHERE id = $1 AND owner_id = $2 AND validated_at IS NOT NULL`,
        [replacementAssetId, req.user.id]
      );
      if (!coverAsset.rowCount) badRequest("The replacement cover is invalid or does not belong to this author");
      coverAssetId = coverAsset.rows[0].id;
      coverUrl = `/api/books/covers/${coverAssetId}`;
    }
    if (!coverUrl && !coverAssetId) {
      badRequest("Existing books must retain a valid cover");
    }
    if (bookStatus === "published" && !coverUrl && !coverAssetId) {
      badRequest("A valid uploaded cover is required before publishing");
    }
    const genre = req.body.genre === undefined ? (req.body.genres && req.body.genres[0]) || null : req.body.genre;
    const updated = await client.query(
      `UPDATE books
       SET title = $1, synopsis = $2, cover_url = $3, cover_asset_id = $4, genre = $5, status = $6
       WHERE id = $7
       RETURNING id, author_id, title, synopsis, cover_url, cover_asset_id, genre, status, created_at`,
      [title.trim(), synopsis, coverUrl, coverAssetId, genre, bookStatus, req.params.id]
    );
    await client.query("COMMIT");
    return res.json({ book: updated.rows[0] });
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
    const bookResult = await client.query(
      "SELECT id FROM books WHERE id = $1 AND author_id = $2 FOR UPDATE",
      [req.params.id, req.user.id]
    );
    if (bookResult.rowCount === 0) {
      const error = new Error("Book not found or not owned by current author");
      error.status = 404;
      throw error;
    }
    await client.query(
      "UPDATE books SET status = 'draft', is_hidden = TRUE, archived_at = NOW() WHERE id = $1",
      [req.params.id]
    );
    await client.query("COMMIT");
    return res.json({ message: "Book archived" });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

const listChapters = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT id, book_id, title, chapter_number, status, is_free, gem_cost,
            word_count, created_at, updated_at
     FROM chapters
     WHERE book_id = $1 AND status = $2
       AND EXISTS (
         SELECT 1 FROM books b
         JOIN book_contracts bc ON bc.book_id = b.id AND bc.status = 'signed'
         WHERE b.id = chapters.book_id AND b.status = 'published'
           AND b.publication_approved_at IS NOT NULL AND b.is_hidden = FALSE
       )
     ORDER BY chapter_number ASC`,
    [req.params.id, "published"]
  );

  return res.json({ chapters: result.rows });
});

const getChapter = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT c.id, c.book_id, c.title, c.content, c.chapter_number, c.status,
            c.is_free, c.gem_cost, c.word_count, c.created_at,
            b.author_id, b.id AS visible_book_id
     FROM chapters c
     JOIN books b ON b.id = c.book_id
     WHERE c.id = $1 AND c.status = 'published'
       AND b.status = 'published' AND b.publication_approved_at IS NOT NULL
       AND b.is_hidden = FALSE
       AND EXISTS (
         SELECT 1 FROM book_contracts bc
         WHERE bc.book_id = b.id AND bc.status = 'signed'
       )`,
    [req.params.id]
  );

  if (result.rowCount === 0) {
    const error = new Error("Chapter not found");
    error.status = 404;
    throw error;
  }

  const chapter = result.rows[0];
  const privileged = req.user && (
    req.user.role === "admin" || req.user.role === "superadmin" ||
    String(chapter.author_id) === String(req.user.id)
  );
  if (!chapter.is_free && !privileged) {
    if (!req.user) {
      const error = new Error("Sign in to unlock this chapter");
      error.status = 401;
      throw error;
    }
    const unlocked = await pool.query(
      "SELECT id FROM chapter_unlocks WHERE user_id = $1 AND chapter_id = $2",
      [req.user.id, chapter.id]
    );
    if (!unlocked.rowCount) {
      const error = new Error("This chapter is locked");
      error.status = 403;
      error.code = "CHAPTER_LOCKED";
      error.gemCost = Number(chapter.gem_cost);
      throw error;
    }
  }
  delete chapter.author_id;
  delete chapter.visible_book_id;
  return res.json({ chapter });
});

module.exports = {
  createBook,
  updateBook,
  uploadCover,
  deliverCover,
  deleteBook,
  listBooks,
  listMyBooks,
  recordBookView,
  getBook,
  createChapter,
  saveChapter,
  archiveChapter,
  listChapters,
  getChapter,
  _test: { approvedCoverMime }
};
