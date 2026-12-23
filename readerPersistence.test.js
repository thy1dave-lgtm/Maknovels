const test = require("node:test");
const assert = require("node:assert/strict");
const pool = require("./pool");
const readerController = require("./readerController");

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

test("reader library rejects invalid status before querying the database", async () => {
  const originalQuery = pool.query;
  let queried = false;
  try {
    pool.query = async () => {
      queried = true;
      return { rowCount: 0, rows: [] };
    };
    const result = await invoke(readerController.saveLibraryBook, {
      body: { bookId: 7, status: "deleted" },
      user: { id: 12 }
    });
    assert.equal(result.status, 400);
    assert.equal(queried, false);
  } finally {
    pool.query = originalQuery;
  }
});

test("reading progress and chapter history are committed together for the signed-in user", async () => {
  const originalConnect = pool.connect;
  const statements = [];
  const client = {
    async query(sql, params) {
      statements.push({ sql, params });
      if (/SELECT c\.id/.test(sql)) return { rowCount: 1, rows: [{ id: 31 }] };
      return { rowCount: 0, rows: [] };
    },
    release() {}
  };
  try {
    pool.connect = async () => client;
    const result = await invoke(readerController.saveProgress, {
      params: { bookId: "8" },
      body: { chapterId: "31", position: 240, progressPercent: 35.5 },
      user: { id: 12 }
    });

    assert.equal(result.status, 200);
    assert.equal(statements[0].sql, "BEGIN");
    assert.match(statements[2].sql, /INSERT INTO reading_progress/);
    assert.match(statements[1].sql, /EXISTS \(\s+SELECT 1 FROM chapter_unlocks/);
    assert.match(statements[1].sql, /SELECT 1 FROM book_contracts bc\s+WHERE bc\.book_id = b\.id AND bc\.status = 'signed'/);
    assert.match(statements[3].sql, /INSERT INTO reading_history/);
    assert.equal(statements[2].params[0], 12);
    assert.equal(statements[3].params[0], 12);
    assert.equal(statements.at(-1).sql, "COMMIT");
  } finally {
    pool.connect = originalConnect;
  }
});

test("bookmark updates are constrained to the owning reader", async () => {
  const originalQuery = pool.query;
  let queryParams;
  try {
    pool.query = async (sql, params) => {
      queryParams = params;
      assert.match(sql, /WHERE id = \$3 AND user_id = \$4/);
      assert.match(sql, /SELECT 1 FROM books b\s+JOIN book_contracts bc/);
      return { rowCount: 0, rows: [] };
    };
    const result = await invoke(readerController.updateBookmark, {
      params: { bookmarkId: "6" },
      body: { note: "Private note", highlightedText: "Passage" },
      user: { id: 12 }
    });
    assert.equal(result.status, 404);
    assert.equal(queryParams[3], 12);
  } finally {
    pool.query = originalQuery;
  }
});

test("public reader library only returns books with signed contracts", async () => {
  const originalQuery = pool.query;
  let queryText = "";
  try {
    pool.query = async (sql) => {
      queryText = sql;
      return { rowCount: 0, rows: [] };
    };
    await invoke(readerController.listLibrary, { user: { id: 12 } });
    assert.match(queryText, /JOIN book_contracts bc ON bc\.book_id = b\.id AND bc\.status = 'signed'/);
  } finally {
    pool.query = originalQuery;
  }
});
