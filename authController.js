const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const pool = require("./pool");
const asyncHandler = require("./asyncHandler");
const { superAdminEmails } = require("./adminPolicy");

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const publicUserFields = "id, public_id AS user_id, username, full_name, email, role, bio, avatar_url, created_at";

function createToken(user) {
  return jwt.sign(
    { id: user.id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
}

function validateCredentials(email, username, password) {
  if (typeof email !== "string" || !emailPattern.test(email.trim())) {
    const error = new Error("A valid email is required");
    error.status = 400;
    throw error;
  }

  if (typeof username !== "string" || !username.trim()) {
    const error = new Error("Username is required");
    error.status = 400;
    throw error;
  }

  if (typeof password !== "string" || password.length < 6) {
    const error = new Error("Password must be at least 6 characters");
    error.status = 400;
    throw error;
  }
}

function roleAfterEmailVerification(email, requestedRole) {
  return superAdminEmails().includes(String(email).trim().toLowerCase())
    ? "superadmin"
    : requestedRole;
}

const register = asyncHandler(async (req, res) => {
  const { email, username, password } = req.body;
  validateCredentials(email, username, password);

  const normalizedEmail = email.trim().toLowerCase();
  const requestedRole = req.body.role === undefined ? "reader" : req.body.role;
  if (!["reader", "author"].includes(requestedRole)) {
    const error = new Error("Role must be reader or author");
    error.status = 400;
    throw error;
  }
  const emailVerificationToken = crypto.randomBytes(32).toString("hex");
  const emailVerificationTokenHash = crypto.createHash("sha256").update(emailVerificationToken).digest("hex");

  const normalizedUsername = username.trim();
  const passwordHash = await bcrypt.hash(password, 12);
  const fullName = typeof req.body.fullName === "string" ? req.body.fullName.trim().slice(0, 100) : "";
  const unverifiedRole = requestedRole;
  const result = await pool.query(
    `INSERT INTO users (username, email, password_hash, role, full_name, email_verified, email_verification_token_hash)
     VALUES ($1, $2, $3, $4, $5, FALSE, $6)
     RETURNING ${publicUserFields}`,
    [normalizedUsername, normalizedEmail, passwordHash, unverifiedRole, fullName, emailVerificationTokenHash]
  );

  const user = result.rows[0];
  const response = {
    user,
    emailVerificationRequired: true
  };
  if (process.env.NODE_ENV === "development") {
    response.emailVerificationToken = emailVerificationToken;
  }
  return res.status(201).json(response);
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (typeof email !== "string" || !emailPattern.test(email.trim()) ||
      typeof password !== "string") {
    const error = new Error("Valid email and password are required");
    error.status = 400;
    throw error;
  }

  const result = await pool.query(
    `SELECT id, public_id AS user_id, username, full_name, email, password_hash,
            role, bio, avatar_url, email_verified, created_at
     FROM users WHERE email = $1`,
    [email.trim().toLowerCase()]
  );

  const userRecord = result.rows[0];
  const passwordMatches = userRecord &&
    await bcrypt.compare(password, userRecord.password_hash);

  if (!passwordMatches) {
    const error = new Error("Invalid email or password");
    error.status = 401;
    throw error;
  }
  if (!userRecord.email_verified) {
    const error = new Error("Verify your email address before signing in");
    error.status = 403;
    error.code = "EMAIL_VERIFICATION_REQUIRED";
    throw error;
  }

  const { password_hash: passwordHash, ...user } = userRecord;
  return res.json({ token: createToken(user), user });
});

const me = asyncHandler(async (req, res) => {
  return res.json({ user: req.user });
});

const verifyEmail = asyncHandler(async (req, res) => {
  const token = typeof req.body.token === "string" ? req.body.token.trim() : "";
  if (!/^[a-f0-9]{64}$/i.test(token)) {
    const error = new Error("A valid email verification token is required");
    error.status = 400;
    throw error;
  }
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const result = await pool.query(
    `SELECT id, public_id AS user_id, username, full_name, email, role, bio, avatar_url, created_at
     FROM users
     WHERE email_verification_token_hash = $1`,
    [tokenHash]
  );
  if (!result.rowCount) {
    const error = new Error("Email verification token is invalid or has already been used");
    error.status = 400;
    throw error;
  }
  const user = result.rows[0];
  const role = roleAfterEmailVerification(user.email, user.role);
  const updated = await pool.query(
    `UPDATE users
     SET email_verified = TRUE,
         email_verified_at = NOW(),
         email_verification_token_hash = NULL,
         role = $2
     WHERE id = $1 AND email_verification_token_hash = $3
     RETURNING ${publicUserFields}`,
    [user.id, role, tokenHash]
  );
  if (!updated.rowCount) {
    const error = new Error("Email verification token is invalid or has already been used");
    error.status = 400;
    throw error;
  }
  const verifiedUser = updated.rows[0];
  return res.json({ token: createToken(verifiedUser), user: verifiedUser });
});

const requestDevelopmentVerification = asyncHandler(async (req, res) => {
  if (process.env.NODE_ENV !== "development") {
    const error = new Error("Email verification delivery is not configured");
    error.status = 503;
    throw error;
  }
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body.password === "string" ? req.body.password : "";
  if (!emailPattern.test(email) || !password) {
    const error = new Error("Valid email and password are required");
    error.status = 400;
    throw error;
  }
  const result = await pool.query(
    "SELECT id, password_hash, email_verified FROM users WHERE email = $1",
    [email]
  );
  const user = result.rows[0];
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    const error = new Error("Invalid email or password");
    error.status = 401;
    throw error;
  }
  if (user.email_verified) {
    return res.json({ emailVerified: true });
  }
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  await pool.query(
    "UPDATE users SET email_verification_token_hash = $1 WHERE id = $2",
    [tokenHash, user.id]
  );
  return res.json({ emailVerificationRequired: true, emailVerificationToken: token });
});

module.exports = {
  register,
  login,
  me,
  verifyEmail,
  requestDevelopmentVerification,
  _test: { roleAfterEmailVerification }
};
