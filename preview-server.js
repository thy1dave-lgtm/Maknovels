const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const express = require("express");

const app = express();
const port = Number(process.env.PREVIEW_PORT || 8080);
const usersByEmail = new Map();
const sessions = new Map();
let nextUserId = 1;

app.disable("x-powered-by");
app.use(express.json({ limit: "1mb" }));

function publicUser(user) {
  return {
    id: user.id,
    user_id: user.user_id,
    username: user.username,
    full_name: user.full_name,
    email: user.email,
    role: user.role,
    bio: "",
    avatar_url: null
  };
}

function issueSession(user) {
  const token = crypto.randomBytes(32).toString("hex");
  sessions.set(token, user);
  return token;
}

function requirePreviewAdmin(req, res, next) {
  const token = String(req.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const user = sessions.get(token);
  if (!user || user.previewAdmin !== true) {
    return res.status(403).json({ error: "This read-only admin mock is only available in the local preview." });
  }
  return next();
}

function readPassword(user, password) {
  const candidate = crypto.scryptSync(password, user.salt, 64);
  return crypto.timingSafeEqual(candidate, user.passwordHash);
}

app.post("/api/auth/register", (req, res) => {
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const username = typeof req.body.username === "string" ? req.body.username.trim() : "";
  const fullName = typeof req.body.fullName === "string" ? req.body.fullName.trim() : "";
  const password = typeof req.body.password === "string" ? req.body.password : "";
  const role = req.body.role === "author" ? "author" : "reader";

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      username.length < 2 || username.length > 30 ||
      fullName.length < 2 || password.length < 6) {
    return res.status(400).json({ error: "Enter a valid name, pen name, email, and password of at least 6 characters." });
  }
  if (usersByEmail.has(email)) {
    return res.status(409).json({ error: "That preview email already has a demo account. Sign in instead." });
  }

  const salt = crypto.randomBytes(16);
  const userId = nextUserId++;
  const user = {
    id: `preview-${userId}`,
    user_id: String(100000000 + userId),
    username,
    full_name: fullName,
    email,
    role,
    salt,
    passwordHash: crypto.scryptSync(password, salt, 64)
  };
  usersByEmail.set(email, user);
  return res.status(201).json({ user: publicUser(user), token: issueSession(user), previewOnly: true });
});

app.post("/api/auth/login", (req, res) => {
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body.password === "string" ? req.body.password : "";
  const user = usersByEmail.get(email);
  if (!user || !password || !readPassword(user, password)) {
    return res.status(401).json({ error: "Invalid preview email or password. Create a demo account first." });
  }
  return res.json({ user: publicUser(user), token: issueSession(user), previewOnly: true });
});

app.get("/api/auth/me", (req, res) => {
  const token = String(req.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const user = sessions.get(token);
  if (!user) return res.status(401).json({ error: "Preview session expired. Sign in again." });
  return res.json({ user: publicUser(user), previewOnly: true });
});

app.post("/api/auth/preview-admin", (_req, res) => {
  const user = {
    id: "preview-admin",
    user_id: "100000001",
    username: "Preview Admin",
    full_name: "Local UI Preview",
    email: "admin-preview@example.test",
    role: "superadmin",
    previewAdmin: true
  };
  return res.json({ user: publicUser(user), token: issueSession(user), previewOnly: true, readOnly: true });
});

app.get("/api/books", (_req, res) => res.json({ books: [] }));
app.get("/api/books/mine", (_req, res) => res.json({ books: [] }));
app.get("/api/contracts/applications/mine", (_req, res) => res.json({ applications: [] }));
app.get("/api/reader/library", (_req, res) => res.json({ books: [] }));
app.get("/api/reader/progress", (_req, res) => res.json({ progress: [] }));
app.get("/api/reader/history", (_req, res) => res.json({ history: [] }));
app.get("/api/reader/following", (_req, res) => res.json({ authors: [] }));
app.get("/api/contests", (_req, res) => res.json({ contests: [] }));
app.get("/api/wallet", (_req, res) => res.json({ balance: 0, unlockedChapterIds: [], transactions: [], daily: null }));
app.get("/api/admin/contests", requirePreviewAdmin, (_req, res) => res.json({ contests: [] }));
app.get("/api/admin/contest-judiciary", requirePreviewAdmin, (_req, res) => res.json({ contests: [], entries: [] }));
app.get("/api/admin/contest-prompt-templates", requirePreviewAdmin, (_req, res) => res.json({ templates: [] }));
app.get("/api/admin/contest-fonts", requirePreviewAdmin, (_req, res) => res.json({ fonts: [] }));
app.get("/api/admin/applications", requirePreviewAdmin, (_req, res) => res.json({ applications: [] }));
app.get("/api/admin/admins", requirePreviewAdmin, (_req, res) => res.json({ admins: [] }));
app.get("/api/admin/books", requirePreviewAdmin, (_req, res) => res.json({ books: [] }));
app.get("/api/admin/chat", requirePreviewAdmin, (_req, res) => res.json({ messages: [], contacts: [] }));
app.get("/api/contracts/admin/applications", requirePreviewAdmin, (_req, res) => res.json({ applications: [] }));
app.get("/api/contracts/admin/contracts/awaiting-signature", requirePreviewAdmin, (_req, res) => res.json({ contracts: [] }));
app.get("/api/contracts/admin/contracts/awaiting-publication", requirePreviewAdmin, (_req, res) => res.json({ contracts: [] }));
app.get("/api/contracts/admin/templates", requirePreviewAdmin, (_req, res) => res.json({ templates: [] }));
app.get("/api/contracts/admin/settings", requirePreviewAdmin, (_req, res) => res.json({ settings: {} }));

app.use("/api", (_req, res) => {
  return res.status(503).json({
    error: "This preview uses a temporary demo account and does not connect to a real database. This API action is unavailable in preview mode."
  });
});

app.get("/app.js", (_req, res) => {
  const source = fs.readFileSync(path.join(__dirname, "app.js"), "utf8")
    .replace("Secured by your MakNovels API", "Demo only; a matching Super Admin email never grants admin access");
  return res.type("application/javascript").send(source);
});

const indexPath = path.join(__dirname, "index.html");
function sendPreviewPage(_req, res) {
  const html = fs.readFileSync(indexPath, "utf8")
    .replace(
    "</body>",
    `<aside style="position:fixed;right:12px;bottom:78px;z-index:9999;background:#151515;border:1px solid #ff7a18;color:#fff;padding:8px 12px;border-radius:10px;font:12px Inter,Arial,sans-serif;display:flex;align-items:center;gap:10px;flex-wrap:wrap">LOCAL PREVIEW · Demo only · <button id="previewAdminButton" style="border:1px solid #ff7a18;background:#23160f;color:#fff;padding:6px 9px;border-radius:7px;cursor:pointer">Open admin UI mock (read-only)</button></aside><script>document.getElementById('previewAdminButton').addEventListener('click',async()=>{const button=document.getElementById('previewAdminButton');button.disabled=true;try{const response=await fetch('/api/auth/preview-admin',{method:'POST'});const payload=await response.json();if(!response.ok)throw new Error(payload.error||'Admin preview unavailable');const user=setApiSession(payload);await finishSignIn(user);admTab='cw';openSub('adminSub');document.body.classList.add('maknovels-admin-ui-mock')}catch(error){showToast(error.message||'Admin preview unavailable')}finally{button.disabled=false}})</script></body>`
  );
  res.type("html").send(html);
}

app.get("/", sendPreviewPage);
app.get("/index.html", sendPreviewPage);
app.use(express.static(__dirname, { index: false }));

app.listen(port, "127.0.0.1", () => {
  console.log(`MakNovels local demo preview: http://127.0.0.1:${port}`);
  console.log("Demo accounts exist only in memory and are cleared when this preview server stops.");
});
