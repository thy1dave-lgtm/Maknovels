const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const pool = require("./pool");
const bookController = require("./bookController");
const contractController = require("./contractController");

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

test("authors cannot publish a book by setting its status in the create API", async () => {
  const originalQuery = pool.query;
  try {
    let queried = false;
    pool.query = async () => {
      queried = true;
      throw new Error("The database should not be reached");
    };
    const result = await invoke(bookController.createBook, {
      user: { id: 8, role: "author" },
      body: {
        title: "Unapproved",
        status: "published",
        coverAssetId: 12
      }
    });

    assert.equal(result.status, 409);
    assert.match(result.error.message, /separate administrator publication approval/i);
    assert.equal(queried, false);
  } finally {
    pool.query = originalQuery;
  }
});

test("authors cannot publish a book by changing its status in the update API", async () => {
  const originalConnect = pool.connect;
  const queries = [];
  const client = {
    async query(sql) {
      queries.push(sql);
      if (/SELECT id, status FROM books/.test(sql)) {
        return { rowCount: 1, rows: [{ id: 8, status: "draft" }] };
      }
      if (/SELECT cover_url, cover_asset_id FROM books/.test(sql)) {
        return { rowCount: 1, rows: [{ cover_url: "/cover.jpg", cover_asset_id: 12 }] };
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
      body: { title: "Unapproved", status: "published" }
    });

    assert.equal(result.status, 409);
    assert.match(result.error.message, /separate administrator publication approval/i);
    assert.equal(queries.some((sql) => /^UPDATE books SET title/i.test(sql)), false);
    assert.equal(queries.at(-1), "ROLLBACK");
  } finally {
    pool.connect = originalConnect;
  }
});

test("publication approval requires both signatures and a fully executed application", async () => {
  const originalConnect = pool.connect;
  const queries = [];
  const client = {
    async query(sql) {
      queries.push(sql);
      if (/SELECT bc\.id, bc\.application_id/.test(sql)) {
        return {
          rowCount: 1,
          rows: [{
            status: "author_signed",
            application_status: "author_signed",
            author_signature: Buffer.from("author"),
            author_signed_at: new Date(),
            editor_signature: null,
            editor_signed_at: null,
            signed_at: null,
            book_status: "draft",
            is_hidden: false,
            title: "Unapproved",
            synopsis: "A synopsis",
            genre: "Fantasy",
            published_words: 5000,
            valid_cover: true
          }]
        };
      }
      return { rowCount: 0, rows: [] };
    },
    release() {}
  };
  try {
    pool.connect = async () => client;
    const result = await invoke(contractController.approveContractPublication, {
      params: { id: "3" },
      user: { id: 2, role: "admin" },
      body: {}
    });

    assert.equal(result.status, 409);
    assert.match(result.error.message, /both valid signatures/i);
    assert.equal(queries.some((sql) => /UPDATE books/.test(sql)), false);
    assert.equal(queries.at(-1), "ROLLBACK");
  } finally {
    pool.connect = originalConnect;
  }
});

test("final publication approval publishes only an eligible signed book", async () => {
  const originalConnect = pool.connect;
  const queries = [];
  const client = {
    async query(sql) {
      queries.push(sql);
      if (/SELECT bc\.id, bc\.application_id/.test(sql)) {
        return {
          rowCount: 1,
          rows: [{
            status: "signed",
            application_status: "fully_executed",
            author_signature: Buffer.from("author"),
            author_signed_at: new Date(),
            editor_signature: Buffer.from("admin"),
            editor_signed_at: new Date(),
            signed_at: new Date(),
            book_id: 8,
            application_id: 12,
            author_id: 5,
            book_status: "draft",
            is_hidden: false,
            author_completed_at: new Date(),
            title: "Eligible book",
            synopsis: "A synopsis",
            genre: "Fantasy",
            published_words: 5000,
            valid_cover: true
          }]
        };
      }
      if (/UPDATE books/.test(sql)) {
        return { rowCount: 1, rows: [{ id: 8, status: "published" }] };
      }
      return { rowCount: 1, rows: [] };
    },
    release() {}
  };
  try {
    pool.connect = async () => client;
    const result = await invoke(contractController.approveContractPublication, {
      params: { id: "3" },
      user: { id: 2, role: "superadmin" },
      body: { discoverySection: "Fantasy" }
    });

    assert.equal(result.status, 200);
    assert.equal(result.body.book.status, "published");
    assert.equal(queries.some((sql) => /book_publication_approved/.test(sql)), true);
    assert.equal(queries.at(-1), "COMMIT");
  } finally {
    pool.connect = originalConnect;
  }
});

test("contract templates contain the full selected terms and pending legal placeholders", () => {
  const template = (name) => fs.readFileSync(
    path.join(__dirname, "contract-templates", name),
    "utf8"
  );
  const exclusive = template("exclusive-v3.txt");
  const nonExclusive = template("non-exclusive-v3.txt");

  assert.ok(exclusive.length > 10_000);
  assert.ok(nonExclusive.length > 10_000);
  assert.match(exclusive, /50,000 eligible published words/);
  assert.match(exclusive, /twenty \(20\) different calendar days/);
  assert.match(exclusive, /US\$100/);
  assert.match(nonExclusive, /chapters one \(1\) through five \(5\) will be free/);
  assert.match(nonExclusive, /50% of the applicable reader spending/);
  for (const text of [exclusive, nonExclusive]) {
    assert.match(text, /\{\{company_legal_name\}\}/);
    assert.match(text, /\{\{company_address\}\}/);
    assert.match(text, /\{\{governing_jurisdiction\}\}/);
    assert.match(text, /SCHEDULE B — CONTENT STANDARDS/);
    assert.doesNotMatch(text, /Senior Editor/);
  }
});
