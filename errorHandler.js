function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  if (error.code === "23505") {
    return res.status(409).json({ error: "Email or username already exists" });
  }

  const status = error.status ||
    (error.type === "entity.parse.failed" ? 400 : error.code === "LIMIT_FILE_SIZE" ? 413 : 500);
  if (status >= 500) {
    console.error(error);
  }

  const payload = {
    error: status >= 500 ? "Internal server error" : error.message
  };
  if (error.code && status < 500) payload.code = error.code;
  if (Number.isInteger(error.gemCost) && status < 500) payload.gemCost = error.gemCost;
  return res.status(status).json(payload);
}

module.exports = errorHandler;
