function requireAuthor(req, res, next) {
  if (!["reader", "author"].includes(req.user.role)) {
    const error = new Error("Author access required");
    error.status = 403;
    return next(error);
  }

  return next();
}

module.exports = requireAuthor;
