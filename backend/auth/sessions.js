// Sessions : un jeton aléatoire remis au navigateur (cookie HttpOnly posé par
// le frontend), dont seule l'empreinte SHA-256 est enregistrée en base.

const crypto = require('crypto');

const SESSION_DAYS = 30;

const hashToken = (token) =>
  crypto.createHash('sha256').update(String(token)).digest('hex');

async function createSession(db, userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  await db.query(
    `insert into nw_sessions(user_id, token_hash, expires_at)
     values ($1, $2, now() + make_interval(days => $3))`,
    [userId, hashToken(token), SESSION_DAYS],
  );
  return token;
}

// Compte associé à un jeton valide, ou null
async function resolveSession(db, token) {
  if (!token || token.length > 200) return null;
  const r = await db.query(
    `select u.id as "userId", u.email, u.name, u.role,
            c.id as "companyId", c.name as "companyName", c.siren
     from nw_sessions s
     join nw_users u on u.id = s.user_id
     join nw_companies c on c.id = u.company_id
     where s.token_hash = $1 and s.expires_at > now()`,
    [hashToken(token)],
  );
  return r.rows[0] || null;
}

async function deleteSession(db, token) {
  await db.query('delete from nw_sessions where token_hash = $1', [
    hashToken(token),
  ]);
}

function bearerToken(req) {
  const m = /^Bearer\s+(\S+)$/i.exec(req.get('authorization') || '');
  return m ? m[1] : null;
}

// Middleware : exige une session valide et expose req.account
function requireSession({ getPool, resolve = resolveSession }) {
  return async (req, res, next) => {
    try {
      const account = await resolve(getPool(), bearerToken(req));
      if (!account) {
        return res.status(401).json({
          ok: false,
          code: 'session',
          error: 'Session expirée : reconnectez-vous',
        });
      }
      req.account = account;
      next();
    } catch (err) {
      next(err);
    }
  };
}

module.exports = {
  SESSION_DAYS,
  hashToken,
  createSession,
  resolveSession,
  deleteSession,
  bearerToken,
  requireSession,
};
