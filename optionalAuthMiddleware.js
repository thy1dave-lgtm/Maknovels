const jwt = require("jsonwebtoken");
const asyncHandler = require("./asyncHandler");
const pool = require("./pool");

const optionalAuthMiddleware = asyncHandler(async (req, res, next) => {
  const authorization = req.headers.authorization || "";
  if (!authorization) {
    req.user = null;
    return next();
  }

  const [scheme, token] = authorization.split(" ");
  if (scheme !== "Bearer" || !token) {
    const error = new Error("Invalid authorization header");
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
    "SELECT id, username, email, role FROM users WHERE id = $1",
    [payload.id]
  );
  if (!result.rowCount) {
    const error = new Error("User not found");
    error.status = 401;
    throw error;
  }

  req.user = result.rows[0];
  return next();
});

module.exports = optionalAuthMiddleware;
