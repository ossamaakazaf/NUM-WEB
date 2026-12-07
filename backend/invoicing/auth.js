// Clé d'API serveur à serveur (variable INVOICING_API_KEY, en-tête x-api-key) :
// seul le serveur Next.js appelle les routes de gestion. L'utilisateur, lui,
// est identifié par sa session (voir auth/sessions.js).

const crypto = require('crypto');

function hasValidApiKey(req) {
  const expected = process.env.INVOICING_API_KEY;
  if (!expected) return false;
  const given = Buffer.from(String(req.get('x-api-key') || ''));
  const wanted = Buffer.from(expected);
  return (
    given.length === wanted.length && crypto.timingSafeEqual(given, wanted)
  );
}

function requireApiKey(req, res, next) {
  if (!process.env.INVOICING_API_KEY) {
    return res
      .status(503)
      .json({ ok: false, error: 'Facturation non configurée' });
  }
  if (!hasValidApiKey(req)) {
    return res.status(401).json({ ok: false, error: 'Clé d’API invalide' });
  }
  next();
}

// Identifiant du visiteur pour les limites de débit : derrière le serveur
// Next.js, toutes les requêtes viennent de la même IP, donc on prend l'IP
// du visiteur transmise par Next.js (seulement si la clé d'API est valide).
function clientKey(req) {
  const forwarded = req.get('x-nw-client-ip');
  if (forwarded && hasValidApiKey(req)) return `c:${forwarded.slice(0, 64)}`;
  return req.ip;
}

module.exports = { requireApiKey, hasValidApiKey, clientKey };
