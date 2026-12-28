// Sessions de connexion : jeton aléatoire remis au client, seule son empreinte
// SHA-256 est stockée en base (une fuite de la table ne donne accès à rien).

const crypto = require('crypto');
const { subscriptionOf } = require('../billing/service');

const SESSION_DAYS = 30;
const INVITATION_DAYS = 7;

const newToken = () => crypto.randomBytes(32).toString('base64url');
const hashToken = (token) =>
  crypto.createHash('sha256').update(String(token)).digest('hex');

async function createSession(db, userId) {
  const token = newToken();
  await db.query(
    `insert into sessions(token_hash, user_id, expires_at)
     values ($1, $2, now() + make_interval(days => $3))`,
    [hashToken(token), userId, SESSION_DAYS],
  );
  // Ménage opportuniste des sessions expirées de cet utilisateur
  await db.query(
    'delete from sessions where user_id = $1 and expires_at <= now()',
    [userId],
  );
  return { token, maxAge: SESSION_DAYS * 86400 };
}

// Utilisateur et entreprise rattachés à un jeton valide, ou null
async function findSession(db, token) {
  if (!token) return null;
  const r = await db.query(
    `select u.id, u.email, u.name, u.role,
            o.id as org_id, o.siren as org_siren, o.name as org_name, o.profile as org_profile,
            o.logo_hash as org_logo_hash,
            to_jsonb(o) as org_row
     from sessions s
     join users u on u.id = s.user_id
     join organizations o on o.id = u.organization_id
     where s.token_hash = $1 and s.expires_at > now()`,
    [hashToken(token)],
  );
  const row = r.rows[0];
  if (!row) return null;
  return {
    user: {
      id: Number(row.id),
      email: row.email,
      name: row.name,
      role: row.role,
    },
    organization: {
      id: Number(row.org_id),
      siren: row.org_siren,
      name: row.org_name,
      profile: row.org_profile || {},
      logoHash: row.org_logo_hash || null,
      country: row.org_row?.country || 'FR',
      registration_number: row.org_row?.registration_number || null,
      vat_number: row.org_row?.vat_number || null,
      // to_jsonb : la session reste lisible même avant la mise à jour du schéma
      subscription: subscriptionOf(row.org_row || {}),
    },
  };
}

async function deleteSession(db, token) {
  await db.query('delete from sessions where token_hash = $1', [
    hashToken(token),
  ]);
}

module.exports = {
  SESSION_DAYS,
  INVITATION_DAYS,
  newToken,
  hashToken,
  createSession,
  findSession,
  deleteSession,
};
