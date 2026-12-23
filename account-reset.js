const fs = require("fs");
const crypto = require("crypto");
const pool = require("./pool");
const { superAdminEmails } = require("./adminPolicy");

const APPROVAL = "I_APPROVE_THE_FINAL_MAKNOVELS_ACCOUNT_RESET";

function quoteIdentifier(identifier) {
  return `"${identifier.replace(/"/g, '""')}"`;
}

async function sha256File(filePath) {
  const hash = crypto.createHash("sha256");
  await new Promise((resolve, reject) => {
    const stream = fs.createReadStream(filePath);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("error", reject);
    stream.on("end", resolve);
  });
  return hash.digest("hex");
}

async function verifyBackup(backupPath, expectedDigest, label) {
  if (!backupPath || !expectedDigest || !/^[a-f0-9]{64}$/i.test(expectedDigest)) {
    throw new Error(`${label} backup path and a valid SHA-256 checksum are required`);
  }
  const actualDigest = await sha256File(backupPath);
  if (actualDigest !== expectedDigest.toLowerCase()) {
    throw new Error(`${label} checksum does not match`);
  }
  return { path: backupPath, sha256: actualDigest };
}

async function accountReferences(client) {
  const foreignKeys = await client.query(`
    SELECT child_ns.nspname AS schema_name, child.relname AS table_name,
           array_agg(child_col.attname::text ORDER BY key_cols.ordinality) AS columns
    FROM pg_constraint fk
    JOIN pg_class child ON child.oid = fk.conrelid
    JOIN pg_namespace child_ns ON child_ns.oid = child.relnamespace
    JOIN pg_class parent ON parent.oid = fk.confrelid
    JOIN pg_namespace parent_ns ON parent_ns.oid = parent.relnamespace
    JOIN LATERAL unnest(fk.conkey) WITH ORDINALITY AS key_cols(attnum, ordinality) ON TRUE
    JOIN pg_attribute child_col
      ON child_col.attrelid = child.oid AND child_col.attnum = key_cols.attnum
    WHERE fk.contype = 'f' AND parent_ns.nspname = 'public' AND parent.relname = 'users'
      AND child_ns.nspname = 'public'
    GROUP BY child_ns.nspname, child.relname
    ORDER BY child.relname
  `);
  const results = [];
  for (const row of foreignKeys.rows) {
    const table = `${quoteIdentifier(row.schema_name)}.${quoteIdentifier(row.table_name)}`;
    const condition = row.columns
      .map((column) => `${quoteIdentifier(column)} IS NOT NULL`)
      .join(" OR ");
    const count = await client.query(`SELECT COUNT(*)::int AS count FROM ${table} WHERE ${condition}`);
    results.push({
      table: `${row.schema_name}.${row.table_name}`,
      accountReferenceColumns: row.columns,
      rowsWithAccountReferences: count.rows[0].count
    });
  }
  return results;
}

async function loadSnapshot(client, target, databaseName, backups = null) {
  const accounts = await client.query("SELECT COUNT(*)::int AS count FROM users");
  const superadmins = await client.query("SELECT COUNT(*)::int AS count FROM users WHERE role = 'superadmin'");
  const books = await client.query("SELECT COUNT(*)::int AS count FROM books");
  const chapters = await client.query("SELECT COUNT(*)::int AS count FROM chapters");
  const references = await accountReferences(client);
  return {
    timestamp: new Date().toISOString(),
    target,
    databaseName,
    accountCount: accounts.rows[0].count,
    superadminAccountCount: superadmins.rows[0].count,
    protectedSuperadminAllowlist: superAdminEmails(),
    bookCount: books.rows[0].count,
    chapterCount: chapters.rows[0].count,
    accountReferencingTables: references,
    backups
  };
}

async function verifyResetSchema(client) {
  const required = [
    "007_contract_applications_and_access.sql",
    "008_account_reset_retention.sql"
  ];
  const applied = await client.query(
    "SELECT version FROM schema_migrations WHERE version = ANY($1::varchar[])",
    [required]
  );
  const versions = new Set(applied.rows.map((row) => row.version));
  const missing = required.filter((version) => !versions.has(version));
  if (missing.length) {
    throw new Error(`Required account-retention migrations are missing: ${missing.join(", ")}`);
  }
}

async function verifyStagingProof(databaseBackupSha256, proofPath = process.env.ACCOUNT_RESET_STAGING_PROOF_PATH) {
  if (!proofPath) throw new Error("ACCOUNT_RESET_STAGING_PROOF_PATH is required for production");
  const proof = JSON.parse(fs.readFileSync(proofPath, "utf8"));
  if (
    proof.target !== "staging" ||
    proof.verified !== true ||
    proof.databaseBackupSha256 !== databaseBackupSha256 ||
    proof.accountsRemaining !== 0 ||
    proof.schemaPreserved !== true
  ) {
    throw new Error("Staging proof must confirm a successful reset, zero accounts, and preserved schema");
  }
}

async function main() {
  const target = process.env.ACCOUNT_RESET_TARGET;
  const databaseName = process.env.ACCOUNT_RESET_DATABASE_NAME;
  const execute = process.argv.includes("--execute");
  if (!target || !["staging", "production"].includes(target)) {
    throw new Error("Set ACCOUNT_RESET_TARGET=staging or ACCOUNT_RESET_TARGET=production");
  }
  if (!databaseName) throw new Error("Set ACCOUNT_RESET_DATABASE_NAME to the exact database name");

  const client = await pool.connect();
  try {
    const actualDatabase = await client.query("SELECT current_database() AS name");
    if (actualDatabase.rows[0].name !== databaseName) {
      throw new Error("Connected database does not match ACCOUNT_RESET_DATABASE_NAME");
    }
    if (execute) await verifyResetSchema(client);

    if (!execute) {
      const snapshot = await loadSnapshot(client, target, databaseName);
      console.log(JSON.stringify({ mode: "dry-run", snapshot }, null, 2));
      console.log("No records changed. Supply validated backup evidence and --execute only when authorized.");
      return;
    }

    if (process.env.ACCOUNT_RESET_APPROVAL !== APPROVAL) {
      throw new Error("Final account-reset approval phrase is missing");
    }
    const [sourceBackup, databaseBackup] = await Promise.all([
      verifyBackup(
        process.env.ACCOUNT_RESET_SOURCE_BACKUP_PATH,
        process.env.ACCOUNT_RESET_SOURCE_BACKUP_SHA256,
        "Source"
      ),
      verifyBackup(
        process.env.ACCOUNT_RESET_DATABASE_BACKUP_PATH,
        process.env.ACCOUNT_RESET_DATABASE_BACKUP_SHA256,
        "Database"
      )
    ]);
    if (target === "production") {
      if (process.env.ACCOUNT_RESET_PRODUCTION_APPROVAL !== `I_CONFIRM_PRODUCTION_ACCOUNT_RESET:${databaseName}`) {
        throw new Error("Production reset requires an exact approval naming the target database");
      }
      await verifyStagingProof(databaseBackup.sha256);
    }

    await client.query("BEGIN");
    const before = await loadSnapshot(client, target, databaseName, {
      source: sourceBackup,
      database: databaseBackup
    });
    await client.query("UPDATE books SET author_id = NULL, is_hidden = TRUE, status = 'draft'");
    await client.query("UPDATE chapters SET status = 'draft'");
    await client.query("UPDATE uploaded_images SET owner_id = NULL");
    await client.query(
      "UPDATE contract_applications SET owner_id = NULL, details_encrypted = NULL"
    );
    await client.query("DELETE FROM users");
    const after = await client.query("SELECT COUNT(*)::int AS count FROM users");
    if (after.rows[0].count !== 0) throw new Error("Account reset did not remove every account");
    await verifyResetSchema(client);
    const schema = await client.query(
      "SELECT to_regclass('public.users') AS users_table, to_regclass('public.books') AS books_table"
    );
    if (!schema.rows[0].users_table || !schema.rows[0].books_table) {
      throw new Error("Required application tables are missing after reset");
    }
    await client.query("COMMIT");

    const report = {
      ...before,
      completedAt: new Date().toISOString(),
      accountsRemoved: before.accountCount,
      accountsRemaining: after.rows[0].count,
      schemaPreserved: true,
      treatment: {
        books: "preserved, orphaned, hidden, and set to draft",
        chapters: "preserved and set to draft",
        readerAndWalletData: "deleted or detached according to their foreign-key rules",
        contractIdentityDocuments: "deleted with account ownership",
        contractApplications: "retained with encrypted personal details cleared",
        signedContracts: "retained with account references detached",
        uploadedCoverAssets: "preserved and detached from deleted owners",
        superadminAllowlist: "preserved in application configuration",
        oldJwtAuthorization: "rejected because deleted user IDs no longer exist"
      }
    };
    const reportPath = `account-reset-report-${crypto.randomUUID()}.json`;
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), { flag: "wx", mode: 0o600 });
    console.log(JSON.stringify(report, null, 2));
    console.log(`Report written to ${reportPath}`);
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("Reset rollback failed:", rollbackError.message);
    }
    throw error;
  } finally {
    client.release();
  }
}

if (require.main === module) {
  main()
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}

module.exports = { _test: { quoteIdentifier, verifyBackup, verifyStagingProof } };
