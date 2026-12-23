const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");

process.env.DATABASE_URL ||= "postgres://unused:unused@127.0.0.1:1/unused";
const { _test } = require("./account-reset");

test("account reset requires verified backup checksums and staging evidence", async (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "maknovels-reset-test-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));

  const backupPath = path.join(directory, "database.dump");
  fs.writeFileSync(backupPath, "verified backup fixture");
  const digest = crypto.createHash("sha256").update("verified backup fixture").digest("hex");
  assert.equal((await _test.verifyBackup(backupPath, digest, "Database")).sha256, digest);
  await assert.rejects(_test.verifyBackup(backupPath, "0".repeat(64), "Database"), /checksum does not match/);

  const proofPath = path.join(directory, "staging-proof.json");
  fs.writeFileSync(proofPath, JSON.stringify({
    target: "staging",
    verified: true,
    databaseBackupSha256: digest,
    accountsRemaining: 0,
    schemaPreserved: true
  }));
  await _test.verifyStagingProof(digest, proofPath);
  await assert.rejects(_test.verifyStagingProof("f".repeat(64), proofPath), /Staging proof/);
});
