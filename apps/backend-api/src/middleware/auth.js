// Integration adapter: replace with the verified Phase 2 JWT/session middleware.
// Never trust a user ID sent in request body or query parameters.
function requireUser(req, res, next) {
  if (!req.user || !req.user.id) return res.status(401).json({ error: 'Authentication middleware must attach a verified req.user.' });
  next();
}
function requireCreator(req, res, next) {
  if (!req.user || req.user.id !== process.env.CREATOR_USER_ID || req.user.role !== 'creator') return res.status(403).json({ error: 'Creator permission required.' });
  next();
}
module.exports = { requireUser, requireCreator };
