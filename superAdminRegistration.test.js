const test = require("node:test");
const assert = require("node:assert/strict");

process.env.DATABASE_URL ||= "postgres://unused:unused@127.0.0.1:1/unused";
process.env.JWT_SECRET ||= "test-only-secret";

const { _test } = require("./authController");

test("configured superadmin emails receive superadmin role only after verification", () => {
  assert.equal(_test.roleAfterEmailVerification("MAKASIDAVID955@GMAIL.COM", "author"), "superadmin");
  assert.equal(_test.roleAfterEmailVerification("lwlmumuni@gmail.com", "reader"), "superadmin");
  assert.equal(_test.roleAfterEmailVerification("ordinary@example.com", "author"), "author");
});
