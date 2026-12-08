function requireAuthentication(req, res, next) {
  if (req.isAuthenticated()) return next();

  return res.status(401).json({ error: "Sign in to continue." });
}

module.exports = { requireAuthentication };
