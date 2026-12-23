function requireAdmin(req, res, next) {
  if (!req.user || !["admin", "superadmin"].includes(req.user.role)) {
    const error = new Error("Admin access required");
    error.status = 403;
    return next(error);
  }

  return next();
}

function requireSuperadmin(req, res, next) {
  if (!req.user || req.user.role !== "superadmin") {
    const error = new Error("Superadmin access required");
    error.status = 403;
    return next(error);
  }

  return next();
}

module.exports = { requireAdmin, requireSuperadmin };
