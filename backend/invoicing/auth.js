// Protection temporaire des routes de facturation par clé d'API
// (variable INVOICING_API_KEY, en-tête x-api-key), en attendant les comptes.

const crypto = require('crypto');

function requireApiKey(req, res, next) {
  const expected = process.env.INVOICING_API_KEY;
  if (!expected) {
    return res
      .status(503)
      .json({ ok: false, error: 'Facturation non configurée' });
  }
  const given = Buffer.from(String(req.get('x-api-key') || ''));
  const wanted = Buffer.from(expected);
  if (
    given.length !== wanted.length ||
    !crypto.timingSafeEqual(given, wanted)
  ) {
    return res.status(401).json({ ok: false, error: 'Clé d’API invalide' });
  }
  next();
}

module.exports = { requireApiKey };
