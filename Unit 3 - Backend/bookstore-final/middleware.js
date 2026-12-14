// Authentication answers who made the request. Passport restores req.user from the session.
function requireAuthentication(req, res, next) {
  if (req.isAuthenticated()) return next();

  return res.status(401).json({ error: "Sign in to continue." });
}

// Authorization answers what that user may do. Run this after requireAuthentication.
function requireAdmin(req, res, next) {
  if (req.user.role !== "admin") {
    return res.status(403).json({ error: "Forbidden. Admins only." });
  }

  return next();
}

module.exports = { requireAuthentication, requireAdmin };
