require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const fs = require("fs");
const path = require("path");
const authRoutes = require("./authRoutes");
const bookRoutes = require("./bookRoutes");
const contractRoutes = require("./contractRoutes");
const chapterRoutes = require("./chapterRoutes");
const adminRoutes = require("./adminRoutes");
const contestRoutes = require("./contestRoutes");
const walletRoutes = require("./walletRoutes");
const readerRoutes = require("./readerRoutes");
const pool = require("./pool");
const { superAdminEmails } = require("./adminPolicy");
const errorHandler = require("./errorHandler");

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required");
}

if (!process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET is required");
}

const app = express();
const frontendRoot = __dirname;
const port = process.env.PORT || 5000;
const defaultAllowedOrigins = [
  `http://localhost:${port}`,
  `http://127.0.0.1:${port}`,
  "http://localhost:5173",
  "https://maknovels-5b393.web.app"
];
const allowedOrigins = new Set(
  (process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(",")
    : defaultAllowedOrigins)
    .map((origin) => origin.trim())
    .filter(Boolean)
);

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
  hsts: process.env.NODE_ENV === "production" ? undefined : false
}));

app.use(cors({
  origin(origin, callback) {
    let previewOrigin = false;
    try {
      const parsed = new URL(origin);
      previewOrigin = parsed.protocol === "https:" &&
        (parsed.hostname.endsWith(".adcproxy.io") || parsed.hostname === "localhost");
    } catch (_) {
      previewOrigin = false;
    }
    if (!origin || allowedOrigins.has(origin) || previewOrigin) {
      return callback(null, true);
    }

    const error = new Error("Origin is not allowed by CORS");
    error.status = 403;
    return callback(error);
  }
}));
app.use(express.json({ limit: "10mb" }));

const apiRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many API requests. Please try again later." }
});
const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many sign-in attempts. Please try again later." }
});

app.get("/", (req, res) => {
  res.sendFile(path.join(frontendRoot, "index.html"));
});
app.get("/downloads/MakNovels-complete.zip", (req, res, next) => {
  res.download(
    path.join(__dirname, "downloads", "MakNovels-complete.zip"),
    "MakNovels-complete.zip",
    (error) => {
      if (error) next(error);
    }
  );
});
app.get(["/index.html", "/app.js", "/styles.css", "/404.html", "/logo.jpg", "/logo-light.jpeg"], (req, res, next) => {
  res.sendFile(path.join(frontendRoot, req.path.slice(1)), (error) => {
    if (error) next(error);
  });
});

app.use("/api", apiRateLimit);
app.use("/api/auth", authRateLimit, authRoutes);
app.use("/api/books", bookRoutes);
app.use("/api/contracts", contractRoutes);
app.use("/api", chapterRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/contests", contestRoutes);
app.use("/api/wallet", walletRoutes);
app.use("/api/reader", readerRoutes);

app.use((req, res, next) => {
  const error = new Error("Route not found");
  error.status = 404;
  next(error);
});

app.use(errorHandler);

async function runMigrations() {
  await pool.query(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
       version VARCHAR(255) PRIMARY KEY,
       applied_at TIMESTAMP NOT NULL DEFAULT NOW()
     )`
  );
  const client = await pool.connect();
  let lockAcquired = false;
  try {
    await client.query("SELECT pg_advisory_lock(32471, 1)");
    lockAcquired = true;
    const migrationsPath = __dirname;
    const migrations = fs.readdirSync(migrationsPath)
      .filter((name) => /^\d+_.+\.sql$/.test(name))
      .sort();

    for (const version of migrations) {
      const applied = await client.query(
        "SELECT version FROM schema_migrations WHERE version = $1",
        [version]
      );
      if (applied.rowCount) continue;

      try {
        await client.query("BEGIN");
        const migration = fs.readFileSync(path.join(migrationsPath, version), "utf8");
        await client.query(migration);
        await client.query("INSERT INTO schema_migrations (version) VALUES ($1)", [version]);
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        error.message = `Migration ${version} failed: ${error.message}`;
        throw error;
      }
    }
    for (const [templateKey, fileName] of [
      ["exclusive", "exclusive-v3.txt"],
      ["non_exclusive", "non-exclusive-v3.txt"]
    ]) {
      const templateText = fs.readFileSync(
        path.join(migrationsPath, "contract-templates", fileName),
        "utf8"
      );
      const inserted = await client.query(
        `INSERT INTO contract_template_versions
           (template_key, version, template_text, is_active)
         VALUES ($1, 3, $2, TRUE)
         ON CONFLICT (template_key, version) DO NOTHING
         RETURNING id`,
        [templateKey, templateText]
      );
      if (inserted.rowCount) {
        await client.query(
          `UPDATE contract_template_versions
           SET is_active = FALSE
           WHERE template_key = $1 AND version < 3`,
          [templateKey]
        );
      }
    }
  } finally {
    try {
      if (lockAcquired) await client.query("SELECT pg_advisory_unlock(32471, 1)");
    } finally {
      client.release();
    }
  }
}

let server;
let contestSchedulerTimer;

async function runContestScheduler() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const starts = await client.query(
      `UPDATE admin_contests
       SET status='live', public_visible=TRUE, updated_at=NOW()
       WHERE public_visible=TRUE AND status='scheduled'
         AND starts_at <= NOW() AND ends_at > NOW()
       RETURNING id,title,introduction,cover_url`
    );
    for (const contest of starts.rows) {
      await client.query(
        `INSERT INTO contest_scheduler_events (contest_id,event_type)
         VALUES ($1,'start') ON CONFLICT (contest_id,event_type) DO NOTHING`,
        [contest.id]
      );
    }
    const closes = await client.query(
      `UPDATE admin_contests
       SET status='closed', updated_at=NOW()
       WHERE status='live' AND ends_at <= NOW()
       RETURNING id,title`
    );
    for (const contest of closes.rows) {
      await client.query(
        `INSERT INTO contest_scheduler_events (contest_id,event_type)
         VALUES ($1,'end') ON CONFLICT (contest_id,event_type) DO NOTHING`,
        [contest.id]
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Contest scheduler failed:", error.message);
  } finally {
    client.release();
  }
}

async function start() {
  await runMigrations();
  await runContestScheduler();
  contestSchedulerTimer = setInterval(runContestScheduler, 60 * 1000);
  contestSchedulerTimer.unref();
  const emails = superAdminEmails();
  await pool.query(
    `UPDATE users
     SET role = 'superadmin',
         admin_previous_role = NULL,
         admin_added_by = NULL,
         admin_assigned_at = NULL
     WHERE email_verified = TRUE
       AND LOWER(email) = ANY($1::text[])`,
    [emails]
  );
  server = app.listen(port, "127.0.0.1", () => {
    console.log(`MakNovels API listening on port ${port}`);
  });
}

if (require.main === module) {
  start().catch(async (error) => {
    console.error("MakNovels API startup failed:", error);
    await pool.end();
    process.exitCode = 1;
  });
}

function shutdown() {
  if (contestSchedulerTimer) clearInterval(contestSchedulerTimer);
  if (!server) return pool.end().then(() => process.exit(0));
  server.close(() => pool.end().then(() => process.exit(0)));
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

module.exports = { app, runMigrations, runContestScheduler, start };
