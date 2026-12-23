const test = require("node:test");
const assert = require("node:assert/strict");

process.env.DATABASE_URL ||= "postgres://unused:unused@127.0.0.1:1/unused";
process.env.JWT_SECRET ||= "test-only-secret";

const { _test } = require("./bookController");

test("approved cover validator accepts JPEG, PNG and WebP magic bytes", () => {
  assert.equal(_test.approvedCoverMime(Buffer.from([0xff, 0xd8, 0xff, 0xe0])), "image/jpeg");
  assert.equal(_test.approvedCoverMime(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), "image/png");
  assert.equal(_test.approvedCoverMime(Buffer.concat([
    Buffer.from("RIFF"),
    Buffer.alloc(4),
    Buffer.from("WEBP")
  ])), "image/webp");
});

test("approved cover validator rejects arbitrary or disguised files", () => {
  assert.equal(_test.approvedCoverMime(Buffer.from("hello.txt")), null);
  assert.equal(_test.approvedCoverMime(Buffer.from([0x89, 0x50, 0x4e, 0x47])), null);
});
