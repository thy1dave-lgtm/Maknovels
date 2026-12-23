const jwt = require("jsonwebtoken");
const asyncHandler = require("./asyncHandler");
const pool = require("./pool");

const authMiddleware = asyncHandler(async (req, res, next) => {
  const authorization = req.headers.authorization || "";
  const [scheme, token] = authorization.split(" ");

  if (scheme !== "Bearer" || !token) {
    const error = new Error("Authentication required");
    error.status = 401;
    throw error;
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    const authError = new Error("Invalid or expired token");
    authError.status = 401;
    throw authError;
  }

  const result = await pool.query(
    "SELECT id, username, full_name, email, role, avatar_url, created_at, email_verified FROM users WHERE id = $1",
    [payload.id]
  );

  if (result.rowCount === 0) {
    const error = new Error("User not found");
    error.status = 401;
    throw error;
  }

  if (!result.rows[0].email_verified) {
    const error = new Error("Verify your email address before using authenticated services");
    error.status = 403;
    throw error;
  }

  req.user = result.rows[0];
  next();
});

module.exports = authMiddleware;
