const test = require("node:test");
const assert = require("node:assert/strict");

process.env.DATABASE_URL ||= "postgres://unused:unused@127.0.0.1:1/unused";
process.env.JWT_SECRET ||= "test-only-secret";

const { _test } = require("./contractController");

test("ID document validator accepts matching JPEG, PNG and PDF signatures", () => {
  assert.equal(_test.validatedDocumentMime(Buffer.from([0xff, 0xd8, 0xff, 0xe0]), "image/jpeg"), "image/jpeg");
  assert.equal(_test.validatedDocumentMime(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), "image/png"), "image/png");
  assert.equal(_test.validatedDocumentMime(Buffer.from("%PDF-1.7"), "application/pdf"), "application/pdf");
});

test("ID document validator rejects unsupported and MIME-spoofed files", () => {
  assert.equal(_test.validatedDocumentMime(Buffer.from("not an image"), "image/jpeg"), null);
  assert.equal(_test.validatedDocumentMime(Buffer.from("%PDF-1.7"), "image/png"), null);
});

test("contract signatures require a bounded PNG data URL", () => {
  const png = Buffer.alloc(128);
  Buffer.from("89504e470d0a1a0a", "hex").copy(png);
  assert.equal(_test.signatureBytes(`data:image/png;base64,${png.toString("base64")}`).length, png.length);
  assert.throws(() => _test.signatureBytes("data:image/jpeg;base64,AA=="), /PNG signature image/);
  assert.throws(() => _test.signatureBytes(`data:image/png;base64,${Buffer.alloc(300 * 1024).toString("base64")}`), /invalid or too large/);
});

test("contract form configurations differ by contract type", () => {
  assert.deepEqual(
    _test.CONTRACT_FORM_CONFIGS.exclusive.fields.map((field) => field.key),
    ["exclusivityAcknowledged"]
  );
  assert.deepEqual(
    _test.CONTRACT_FORM_CONFIGS.non_exclusive.fields.map((field) => field.key),
    ["externalLink"]
  );
});
