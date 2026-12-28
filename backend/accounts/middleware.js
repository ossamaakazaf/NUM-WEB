// Authentification des appels à l'API : en-tête « Authorization: Bearer <jeton> ».
// Renseigne req.user et req.organization ; chaque route ne voit ensuite que les
// données de l'entreprise de l'utilisateur.

const { findSession } = require('./sessions');

function bearerToken(req) {
  const m = /^Bearer\s+(\S+)$/i.exec(req.get('authorization') || '');
  return m ? m[1] : null;
}

function createRequireAuth({ getPool }) {
  return async function requireAuth(req, res, next) {
    try {
      const token = bearerToken(req);
      const session = token ? await findSession(getPool(), token) : null;
      if (!session) {
        return res.status(401).json({
          ok: false,
          error: 'Votre session a expiré. Reconnectez-vous pour continuer.',
        });
      }
      req.token = token;
      req.user = session.user;
      req.organization = session.organization;
      next();
    } catch (err) {
      next(err);
    }
  };
}

function requireOwner(req, res, next) {
  if (req.user?.role !== 'owner') {
    return res.status(403).json({
      ok: false,
      error:
        'Cette action est réservée à l’administrateur du compte de votre entreprise.',
    });
  }
  next();
}

// Facturation électronique française (Factur-X avec SIREN, plateforme agréée,
// e-reporting) : réservée aux entreprises établies en France
function requireFrenchCompany(req, res, next) {
  if (req.organization?.siren) return next();
  return res.status(403).json({
    ok: false,
    error:
      'La facturation électronique de NUMEWEB est pour l’instant réservée aux entreprises établies en France (SIREN). Elle sera proposée dans d’autres pays prochainement.',
  });
}

module.exports = {
  bearerToken,
  createRequireAuth,
  requireOwner,
  requireFrenchCompany,
};
