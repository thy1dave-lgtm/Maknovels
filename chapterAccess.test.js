const test = require("node:test");
const assert = require("node:assert/strict");
const pool = require("./pool");
const bookController = require("./bookController");

function invoke(handler, req) {
  return new Promise((resolve, reject) => {
    const res = {
      statusCode: 200,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(body) {
        resolve({ status: this.statusCode, body });
      }
    };
    handler(req, res, (error) => {
      if (error) resolve({ status: error.status || 500, error });
      else reject(new Error("Handler did not send a response"));
    });
  });
}

test("public catalog omits chapter text and paid chapters require a recorded unlock", async () => {
  const originalQuery = pool.query;
  try {
    let catalogSql = "";
    pool.query = async (sql) => {
      catalogSql = sql;
      return { rows: [{ id: 8, chapters: [{ id: 21, title: "Chapter 6" }] }] };
    };
    const catalog = await invoke(bookController.listBooks, { params: {} });
    assert.equal(catalog.status, 200);
    assert.doesNotMatch(catalogSql, /c\.content/i);
    assert.deepEqual(catalog.body.books[0].chapters[0], { id: 21, title: "Chapter 6" });

    const paidChapter = {
      id: 21,
      book_id: 8,
      title: "Chapter 6",
      content: "Protected chapter text",
      status: "published",
      is_free: false,
      gem_cost: 5,
      author_id: 5
    };
    pool.query = async (sql) => {
      if (/chapter_unlocks/.test(sql)) return { rowCount: 0, rows: [] };
      return { rowCount: 1, rows: [paidChapter] };
    };
    const denied = await invoke(bookController.getChapter, {
      params: { id: "21" },
      user: { id: 9, role: "reader" }
    });

    test("updating book metadata never deletes chapters omitted from the request", async () => {
      const originalConnect = pool.connect;
      const queries = [];
      const client = {
        async query(sql) {
          queries.push(sql);
          if (/SELECT id, status FROM books/.test(sql)) {
            return { rowCount: 1, rows: [{ id: 8, status: "published" }] };
          }
          if (/SELECT cover_url, cover_asset_id FROM books/.test(sql)) {
            return { rowCount: 1, rows: [{ cover_url: "/api/books/covers/3", cover_asset_id: 3 }] };
          }
          if (/UPDATE books/.test(sql)) {
            return { rowCount: 1, rows: [{ id: 8, title: "Revised title" }] };
          }
          return { rowCount: 0, rows: [] };
        },
        release() {}
      };
      try {
        pool.connect = async () => client;
        const result = await invoke(bookController.updateBook, {
          params: { id: "8" },
          user: { id: 5, role: "author" },
          body: { title: "Revised title", chapters: [] }
        });

        assert.equal(result.status, 200);
        assert.equal(queries.some((sql) => /^\s*DELETE\s+FROM\s+chapters/i.test(sql)), false);
      } finally {
        pool.connect = originalConnect;
      }
    });

    test("chapter numbers cannot be reused after a chapter is archived", async () => {
      const originalConnect = pool.connect;
      const queries = [];
      const client = {
        async query(sql) {
          queries.push(sql);
          if (/SELECT id FROM books/.test(sql)) return { rowCount: 1, rows: [{ id: 8 }] };
          if (/INSERT INTO chapters/.test(sql)) {
            assert.match(sql, /WHERE chapters\.status <> 'archived'/);
            return { rowCount: 0, rows: [] };
          }
          return { rowCount: 0, rows: [] };
        },
        release() {}
      };
      try {
        pool.connect = async () => client;
        const result = await invoke(bookController.saveChapter, {
          params: { id: "8", chapterNumber: "6" },
          user: { id: 5, role: "author" },
          body: { title: "Replacement", content: "Text", status: "published", is_free: false, gem_cost: 5 }
        });

        assert.equal(result.status, 409);
        assert.match(result.error.message, /cannot be reused/);
        assert.equal(queries[queries.length - 1], "ROLLBACK");
      } finally {
        pool.connect = originalConnect;
      }
    });

    test("author book deletion archives the book instead of deleting unlock-linked chapters", async () => {
      const originalConnect = pool.connect;
      const queries = [];
      const client = {
        async query(sql) {
          queries.push(sql);
          if (/SELECT id FROM books/.test(sql)) return { rowCount: 1, rows: [{ id: 8 }] };
          return { rowCount: 0, rows: [] };
        },
        release() {}
      };
      try {
        pool.connect = async () => client;
        const result = await invoke(bookController.deleteBook, {
          params: { id: "8" },
          user: { id: 5, role: "author" }
        });

        assert.equal(result.status, 200);
        assert.equal(result.body.message, "Book archived");
        assert.equal(queries.some((sql) => /^\s*DELETE\s+FROM/i.test(sql)), false);
        assert.equal(queries.some((sql) => /UPDATE books SET status = 'draft', is_hidden = TRUE, archived_at = NOW\(\)/i.test(sql)), true);
      } finally {
        pool.connect = originalConnect;
      }
    });
    assert.equal(denied.status, 403);
    assert.equal(denied.error.code, "CHAPTER_LOCKED");

    pool.query = async () => ({ rowCount: 1, rows: [paidChapter] });
    const anonymous = await invoke(bookController.getChapter, {
      params: { id: "21" },
      user: null
    });
    assert.equal(anonymous.status, 401);

    pool.query = async (sql) => {
      if (/chapter_unlocks/.test(sql)) return { rowCount: 1, rows: [{ id: 1 }] };
      return { rowCount: 1, rows: [paidChapter] };
    };
    const unlocked = await invoke(bookController.getChapter, {
      params: { id: "21" },
      user: { id: 9, role: "reader" }
    });
    assert.equal(unlocked.status, 200);
    assert.equal(unlocked.body.chapter.content, "Protected chapter text");
  } finally {
    pool.query = originalQuery;
  }
});
