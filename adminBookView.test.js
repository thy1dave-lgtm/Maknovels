const test = require("node:test");
const assert = require("node:assert/strict");

process.env.DATABASE_URL ||= "postgres://unused:unused@127.0.0.1:1/unused";
process.env.JWT_SECRET ||= "test-only-secret";

const pool = require("./pool");
const adminController = require("./adminController");

function invoke(handler, req) {
  return new Promise((resolve, reject) => {
    handler(req, { json: resolve }, reject);
  });
}

test("admin chapter review records an idempotent book view and returns the total", async () => {
  const originalQuery = pool.query;
  const originalConnect = pool.connect;
  const statements = [];
  pool.connect = async () => ({
    query: async (sql, values) => {
      statements.push({ sql, values });
      if (/FROM contract_applications/.test(sql)) return { rowCount: 1, rows: [{ id: 44 }] };
      if (/BEGIN|COMMIT|INSERT/.test(sql)) return { rowCount: 1, rows: [] };
      return { rowCount: 0, rows: [] };
    },
    release: () => {}
  });
  pool.query = async (sql, values) => {
    statements.push({ sql, values });
    return { rowCount: 1, rows: [{ view_count: 1 }] };
  };

  try {
    const response = await invoke(adminController.recordContractApplicationBookView, {
      params: { applicationId: "12", bookId: "34", chapterId: "44" },
      user: { id: 5 }
    });

    assert.deepEqual(response, { bookId: 34, viewCount: 1 });
    assert.ok(statements.some(statement =>
      /contract_application_chapter_views/.test(statement.sql) &&
      /ON CONFLICT/.test(statement.sql)
    ));
    assert.ok(statements.some(statement =>
      /ON CONFLICT \(book_id, viewer_id\) DO NOTHING/.test(statement.sql)
    ));
  } finally {
    pool.query = originalQuery;
    pool.connect = originalConnect;
  }
});
