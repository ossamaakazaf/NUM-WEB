// Comptes utilisateurs : /api/v1/auth
//   POST /register  création d'une entreprise et de son premier utilisateur
//   POST /login     connexion par e-mail et mot de passe
//   POST /logout    fin de la session courante
//   GET  /me        compte connecté
//
// Ces routes sont appelées par le serveur Next.js (clé INVOICING_API_KEY),
// qui garde le jeton de session dans un cookie HttpOnly.

const express = require('express');
const rateLimit = require('express-rate-limit');
const { celebrate, Joi } = require('celebrate');
const { requireApiKey, clientKey } = require('../invoicing/auth');
const { isValidSiren } = require('../invoicing/siren');
const { hashPassword, verifyPassword, dummyHash } = require('./password');
const {
  createSession,
  deleteSession,
  bearerToken,
  requireSession,
} = require('./sessions');

const email = Joi.string().trim().lowercase().email().max(254);
const password = Joi.string().min(10).max(200);

const toAccount = (a) => ({
  user: { id: a.userId, email: a.email, name: a.name, role: a.role },
  company: { id: a.companyId, name: a.companyName, siren: a.siren },
});

// Rattache à la nouvelle entreprise les données créées avant les comptes
// (factures et e-reporting sans propriétaire portant son SIREN).
async function claimOrphans(client, companyId, siren) {
  await client.query(
    `update invoices set company_id = $1
     where company_id is null
       and ((direction = 'outgoing' and seller_siren = $2)
         or (direction = 'incoming' and buyer_siren = $2))`,
    [companyId, siren],
  );
  for (const table of ['ereporting_entries', 'ereporting_reports']) {
    await client.query(
      `update ${table} set company_id = $1 where company_id is null and seller_siren = $2`,
      [companyId, siren],
    );
  }
}

function createAuthRouter({ getPool, resolveSession }) {
  const router = express.Router();
  router.use(requireApiKey);

  // Limite les essais de mot de passe (par visiteur, IP transmise par le frontend)
  const limiter = rateLimit({
    windowMs: 15 * 60_000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: clientKey,
    message: {
      ok: false,
      error: 'Trop de tentatives, réessayez dans quelques minutes',
    },
  });

  router.post(
    '/register',
    limiter,
    celebrate({
      body: Joi.object({
        companyName: Joi.string().trim().min(2).max(200).required(),
        siren: Joi.string()
          .replace(/\s/g, '')
          .custom((v, h) => (isValidSiren(v) ? v : h.error('any.invalid')))
          .messages({ 'any.invalid': 'SIREN invalide' })
          .required(),
        name: Joi.string().trim().min(2).max(120).required(),
        email: email.required(),
        password: password.required().messages({
          'string.min': 'Le mot de passe doit faire au moins 10 caractères',
        }),
      }),
    }),
    async (req, res, next) => {
      const { companyName, siren, name } = req.body;
      let client;
      try {
        const hash = await hashPassword(req.body.password);
        client = await getPool().connect();
        await client.query('begin');
        const exists = await client.query(
          'select 1 from nw_users where lower(email) = $1',
          [req.body.email],
        );
        if (exists.rows[0]) {
          await client.query('rollback');
          return res.status(409).json({
            ok: false,
            error: 'Un compte existe déjà avec cette adresse e-mail',
          });
        }
        const company = await client.query(
          `insert into nw_companies(name, siren) values ($1, $2)
           on conflict (siren) do nothing returning id`,
          [companyName, siren],
        );
        if (!company.rows[0]) {
          await client.query('rollback');
          return res.status(409).json({
            ok: false,
            error:
              'Cette entreprise (SIREN) a déjà un compte : demandez un accès à son responsable',
          });
        }
        const companyId = company.rows[0].id;
        const user = await client.query(
          `insert into nw_users(company_id, email, name, password_hash, role, last_login_at)
           values ($1, $2, $3, $4, 'owner', now()) returning id`,
          [companyId, req.body.email, name, hash],
        );
        await claimOrphans(client, companyId, siren);
        const token = await createSession(client, user.rows[0].id);
        await client.query('commit');
        res.status(201).json({
          ok: true,
          token,
          ...toAccount({
            userId: user.rows[0].id,
            email: req.body.email,
            name,
            role: 'owner',
            companyId,
            companyName,
            siren,
          }),
        });
      } catch (err) {
        if (client) await client.query('rollback').catch(() => {});
        if (err.code === '23505') {
          return res
            .status(409)
            .json({ ok: false, error: 'Ce compte existe déjà' });
        }
        next(err);
      } finally {
        if (client) client.release();
      }
    },
  );

  router.post(
    '/login',
    limiter,
    celebrate({
      body: Joi.object({
        email: email.required(),
        password: Joi.string().max(200).required(),
      }),
    }),
    async (req, res, next) => {
      try {
        const db = getPool();
        const r = await db.query(
          'select id, password_hash from nw_users where lower(email) = $1',
          [req.body.email],
        );
        const user = r.rows[0];
        const ok = await verifyPassword(
          req.body.password,
          user ? user.password_hash : await dummyHash(),
        );
        if (!user || !ok) {
          return res.status(401).json({
            ok: false,
            error: 'E-mail ou mot de passe incorrect',
          });
        }
        await db.query(
          'update nw_users set last_login_at = now() where id = $1',
          [user.id],
        );
        // Ménage : sessions expirées de cet utilisateur
        await db.query(
          'delete from nw_sessions where user_id = $1 and expires_at < now()',
          [user.id],
        );
        const token = await createSession(db, user.id);
        const account = await resolveSession(db, token);
        res.json({ ok: true, token, ...toAccount(account) });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post('/logout', async (req, res, next) => {
    try {
      const token = bearerToken(req);
      if (token) await deleteSession(getPool(), token);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  router.get(
    '/me',
    requireSession({ getPool, resolve: resolveSession }),
    (req, res) => {
      res.json({ ok: true, ...toAccount(req.account) });
    },
  );

  return router;
}

module.exports = { createAuthRouter };
