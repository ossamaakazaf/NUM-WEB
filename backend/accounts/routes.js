// Comptes utilisateurs : /api/v1/auth
//
// Une entreprise (organisation) est identifiée par son SIREN en France, ailleurs
// par son pays et son numéro d'immatriculation local, et ne peut avoir qu'un
// seul compte. La personne qui l'inscrit en devient l'administratrice
// (rôle owner) et invite ensuite ses collaborateurs (rôle member).

const express = require('express');
const { subscriptionOf } = require('../billing/service');
const crypto = require('crypto');
const rateLimit = require('express-rate-limit');
const { celebrate, Joi } = require('celebrate');
const { siren, siret, address, vatNumber } = require('../invoicing/schema');
const {
  hashPassword,
  verifyPassword,
  verifyAgainstDummy,
} = require('./password');
const {
  INVITATION_DAYS,
  newToken,
  hashToken,
  createSession,
  findSession,
  deleteSession,
} = require('./sessions');
const { createRequireAuth, requireOwner } = require('./middleware');
const { TERMS_VERSION, acceptTerms } = require('./legal');
const { isCountry, isEU, normalizeVat } = require('./countries');
const { clientIp } = require('./client-ip');
const {
  LOGO_MAX_BYTES,
  detectImageType,
  decodeImage,
  saveLogo,
  loadLogo,
} = require('./logos');
const { checkLogoForPdf } = require('../invoicing/pdf');
const {
  appUrl,
  createMailerFromEnv,
  invitationEmail,
  passwordResetEmail,
} = require('../mail');

const RESET_MINUTES = 60;

const email = Joi.string().trim().lowercase().email().max(254);
const password = Joi.string().min(10).max(200).messages({
  'string.min': 'Le mot de passe doit contenir au moins 10 caractères',
});
const personName = Joi.string().trim().min(1).max(100);

// Fiche de l'entreprise, reprise comme « vendeur » sur ses factures.
// Le SIREN n'en fait pas partie : il est fixé à l'inscription.
const profileSchema = Joi.object({
  name: Joi.string().trim().min(1).max(200).required().label('Raison sociale'),
  siret: siret.allow(null),
  vatNumber: vatNumber.allow(null),
  address: address.allow(null),
  email: Joi.string().email().allow(null),
  legalForm: Joi.string().trim().max(50).allow(null),
  shareCapital: Joi.number().min(0).allow(null),
  rcs: Joi.string().trim().max(100).allow(null),
});

// Entreprise à l'inscription : SIREN en France ; ailleurs, numéro d'immatriculation
// local et, si l'entreprise en a un, numéro de TVA (format vérifié dans l'UE)
const companySchema = Joi.object({
  name: Joi.string().trim().min(1).max(200).required(),
  country: Joi.string()
    .uppercase()
    .length(2)
    .default('FR')
    .custom((v, h) => (isCountry(v) ? v : h.error('country.invalid'))),
  siren: Joi.when('country', {
    is: 'FR',
    then: siren.required(),
    otherwise: Joi.any().strip(),
  }),
  registrationNumber: Joi.when('country', {
    is: 'FR',
    then: Joi.any().strip(),
    otherwise: Joi.string()
      .trim()
      .min(2)
      .max(40)
      .pattern(/^[0-9A-Za-z .\-/]+$/)
      .required(),
  }),
  vatNumber: Joi.string().trim().max(30).allow('', null),
}).custom((v, h) => {
  if (!v.vatNumber) return { ...v, vatNumber: null };
  const n =
    v.country === 'FR'
      ? normalizeVat('FR', v.vatNumber)
      : normalizeVat(v.country, v.vatNumber);
  return n ? { ...v, vatNumber: n } : h.error('company.vat');
});

const idParam = celebrate({
  params: Joi.object({ id: Joi.number().integer().min(1).required() }),
});

// Vendeur à utiliser sur les factures de l'entreprise
function sellerOf(organization) {
  return {
    ...organization.profile,
    name: organization.profile?.name || organization.name,
    siren: organization.siren,
  };
}

// Pays et identifiants de l'entreprise, et fonctions propres à son pays
function identityOf(organization) {
  const row = organization.row || organization;
  const country = row.country || 'FR';
  return {
    country,
    eu: isEU(country),
    registrationNumber: row.registration_number || null,
    vatNumber: row.vat_number || organization.profile?.vatNumber || null,
    // Factur-X, plateforme agréée et e-reporting : entreprises établies en France
    features: { einvoicing: country === 'FR' && Boolean(organization.siren) },
  };
}

function publicOrganization(organization) {
  return {
    id: organization.id,
    siren: organization.siren,
    ...identityOf(organization),
    name: organization.name,
    profile: organization.profile || {},
    seller: sellerOf(organization),
    // Empreinte du logo : sert aussi à rafraîchir l'image quand il change
    logo: organization.logoHash || organization.logo_hash || null,
    subscription:
      organization.subscription ||
      subscriptionOf(organization.plan !== undefined ? organization : {}),
  };
}

const publicUser = (u) => ({
  id: Number(u.id),
  email: u.email,
  name: u.name,
  role: u.role,
});

// Comparaison à temps constant de deux chaînes
function sameSecret(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// Exécute fn dans une transaction ; un résultat { error } l'annule.
async function inTransaction(pool, fn) {
  const client = await pool.connect();
  try {
    await client.query('begin');
    const result = await fn(client);
    await client.query(result?.error ? 'rollback' : 'commit');
    return result;
  } catch (err) {
    await client.query('rollback').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

function createAccountsRouter({ getPool, mailer = createMailerFromEnv() }) {
  const router = express.Router();
  const requireAuth = createRequireAuth({ getPool });

  // Limite les essais de mot de passe et la création de comptes en rafale
  const authLimiter = rateLimit({
    windowMs: 15 * 60_000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test',
    keyGenerator: clientIp,
    message: {
      ok: false,
      error:
        'Trop de tentatives en peu de temps. Patientez quelques minutes avant de réessayer.',
    },
  });

  // Essais de mot de passe et demandes de réinitialisation, comptés par compte
  const accountLimiter = rateLimit({
    windowMs: 15 * 60_000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test',
    keyGenerator: (req) =>
      `compte:${String(req.body?.email || '')
        .trim()
        .toLowerCase()}`,
    message: {
      ok: false,
      error:
        'Trop de tentatives pour ce compte : réessayez dans quelques minutes',
    },
  });

  router.get('/config', (_req, res) => {
    res.json({
      ok: true,
      registrationCodeRequired: Boolean(process.env.REGISTRATION_CODE),
      emailEnabled: mailer.enabled,
    });
  });

  // ===== Inscription : crée l'entreprise et son administrateur
  router.post(
    '/register',
    authLimiter,
    celebrate({
      body: Joi.object({
        name: personName.required(),
        email: email.required(),
        password: password.required(),
        company: companySchema.required(),
        registrationCode: Joi.string().allow('', null),
        acceptTerms,
      }),
    }),
    async (req, res, next) => {
      try {
        const expected = process.env.REGISTRATION_CODE;
        if (
          expected &&
          !sameSecret(req.body.registrationCode || '', expected)
        ) {
          return res.status(403).json({
            ok: false,
            error: 'Le code d’inscription saisi n’est pas valide.',
          });
        }
        const { name, company } = req.body;
        const vatNumber = company.vatNumber;
        const passwordHash = await hashPassword(req.body.password);
        const result = await inTransaction(getPool(), async (db) => {
          const org = await db.query(
            `insert into organizations(siren, country, registration_number, vat_number, name, profile)
             values ($1, $2, $3, $4, $5, $6)
             on conflict do nothing
             returning *`,
            [
              company.country === 'FR' ? company.siren : null,
              company.country,
              company.country === 'FR' ? null : company.registrationNumber,
              vatNumber,
              company.name,
              {
                name: company.name,
                ...(vatNumber ? { vatNumber } : {}),
              },
            ],
          );
          if (!org.rows[0]) {
            return {
              error:
                'Cette entreprise a déjà un compte NUMEWEB. Demandez une invitation à son administrateur.',
            };
          }
          const user = await db.query(
            `insert into users(organization_id, email, name, password_hash, role,
                               terms_version, terms_accepted_at)
             values ($1, $2, $3, $4, 'owner', $5, now())
             on conflict do nothing
             returning *`,
            [org.rows[0].id, req.body.email, name, passwordHash, TERMS_VERSION],
          );
          if (!user.rows[0]) {
            return {
              error:
                'Un compte existe déjà avec cette adresse e-mail. Connectez-vous ou utilisez « Mot de passe oublié ».',
            };
          }
          const session = await createSession(db, user.rows[0].id);
          return { org: org.rows[0], user: user.rows[0], session };
        });
        if (result.error) {
          return res.status(409).json({ ok: false, error: result.error });
        }
        res.status(201).json({
          ok: true,
          token: result.session.token,
          maxAge: result.session.maxAge,
          user: publicUser(result.user),
          organization: publicOrganization({
            ...result.org,
            id: Number(result.org.id),
          }),
        });
      } catch (err) {
        next(err);
      }
    },
  );

  // ===== Connexion
  router.post(
    '/login',
    authLimiter,
    accountLimiter,
    celebrate({
      body: Joi.object({
        email: email.required(),
        password: Joi.string().max(200).required(),
      }),
    }),
    async (req, res, next) => {
      try {
        const r = await getPool().query(
          'select * from users where lower(email) = $1',
          [req.body.email],
        );
        const user = r.rows[0];
        const valid = user
          ? await verifyPassword(req.body.password, user.password_hash)
          : await verifyAgainstDummy(req.body.password);
        if (!valid) {
          return res.status(401).json({
            ok: false,
            error: 'L’adresse e-mail ou le mot de passe est incorrect.',
          });
        }
        const session = await createSession(getPool(), user.id);
        await getPool().query(
          'update users set last_login_at = now() where id = $1',
          [user.id],
        );
        const me = await findSession(getPool(), session.token);
        res.json({
          ok: true,
          token: session.token,
          maxAge: session.maxAge,
          user: me.user,
          organization: publicOrganization(me.organization),
        });
      } catch (err) {
        next(err);
      }
    },
  );

  // ===== Invitation : consultation (publique, par jeton) et acceptation
  async function findInvitation(db, token, lock = false) {
    const r = await db.query(
      `select i.*, o.name as org_name from invitations i
       join organizations o on o.id = i.organization_id
       where i.token_hash = $1 and i.accepted_at is null and i.expires_at > now()
       ${lock ? 'for update of i' : ''}`,
      [hashToken(token)],
    );
    return r.rows[0] || null;
  }

  router.get(
    '/invitations/token/:token',
    authLimiter,
    async (req, res, next) => {
      try {
        const inv = await findInvitation(getPool(), req.params.token);
        if (!inv) {
          return res.status(404).json({
            ok: false,
            error:
              'Cette invitation n’est plus valable : elle a déjà été utilisée ou elle a expiré. Demandez-en une nouvelle à l’administrateur.',
          });
        }
        res.json({
          ok: true,
          invitation: { email: inv.email, organizationName: inv.org_name },
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/invitations/accept',
    authLimiter,
    celebrate({
      body: Joi.object({
        token: Joi.string().max(200).required(),
        name: personName.required(),
        password: password.required(),
        acceptTerms,
      }),
    }),
    async (req, res, next) => {
      try {
        const passwordHash = await hashPassword(req.body.password);
        const result = await inTransaction(getPool(), async (db) => {
          const inv = await findInvitation(db, req.body.token, true);
          if (!inv) {
            return {
              status: 404,
              error:
                'Cette invitation n’est plus valable : elle a déjà été utilisée ou elle a expiré. Demandez-en une nouvelle à l’administrateur.',
            };
          }
          const user = await db.query(
            `insert into users(organization_id, email, name, password_hash, role,
                               terms_version, terms_accepted_at)
             values ($1, $2, $3, $4, $5, $6, now())
             on conflict do nothing
             returning *`,
            [
              inv.organization_id,
              inv.email,
              req.body.name,
              passwordHash,
              inv.role,
              TERMS_VERSION,
            ],
          );
          if (!user.rows[0]) {
            return {
              status: 409,
              error:
                'Un compte existe déjà avec cette adresse e-mail. Connectez-vous ou utilisez « Mot de passe oublié ».',
            };
          }
          await db.query(
            'update invitations set accepted_at = now() where id = $1',
            [inv.id],
          );
          return {
            user: user.rows[0],
            session: await createSession(db, user.rows[0].id),
          };
        });
        if (result.error) {
          return res
            .status(result.status)
            .json({ ok: false, error: result.error });
        }
        const me = await findSession(getPool(), result.session.token);
        res.status(201).json({
          ok: true,
          token: result.session.token,
          maxAge: result.session.maxAge,
          user: me.user,
          organization: publicOrganization(me.organization),
        });
      } catch (err) {
        next(err);
      }
    },
  );

  // ===== Mot de passe oublié : lien par e-mail, valable une heure, à usage unique
  router.post(
    '/password/forgot',
    authLimiter,
    accountLimiter,
    celebrate({ body: Joi.object({ email: email.required() }) }),
    async (req, res, next) => {
      try {
        if (!mailer.enabled) {
          return res.status(503).json({
            ok: false,
            error:
              'La réinitialisation par e-mail n’est pas encore disponible : contactez l’administrateur du compte de votre entreprise',
          });
        }
        const r = await getPool().query(
          'select id, name, email from users where lower(email) = $1',
          [req.body.email],
        );
        const user = r.rows[0];
        // Même réponse que le compte existe ou non (pas d'énumération des comptes)
        if (user) {
          const token = newToken();
          await getPool().query(
            'delete from password_resets where user_id = $1',
            [user.id],
          );
          await getPool().query(
            `insert into password_resets(token_hash, user_id, expires_at)
             values ($1, $2, now() + make_interval(mins => $3))`,
            [hashToken(token), user.id, RESET_MINUTES],
          );
          const mail = passwordResetEmail({
            name: user.name,
            url: `${appUrl()}/reinitialiser?jeton=${token}`,
            minutes: RESET_MINUTES,
          });
          try {
            const sent = await mailer.send({ to: user.email, ...mail });
            console.log(
              `[mail] réinitialisation : e-mail transmis à Resend${sent?.id ? ` (id ${sent.id})` : ''}`,
            );
          } catch (err) {
            console.error('[mail] réinitialisation : échec —', err.message);
          }
        } else {
          console.log(
            '[mail] réinitialisation : aucun compte pour cette adresse, rien n’est envoyé',
          );
        }
        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/password/reset',
    authLimiter,
    celebrate({
      body: Joi.object({
        token: Joi.string().max(200).required(),
        password: password.required(),
      }),
    }),
    async (req, res, next) => {
      try {
        const passwordHash = await hashPassword(req.body.password);
        const result = await inTransaction(getPool(), async (db) => {
          const r = await db.query(
            `select user_id from password_resets
             where token_hash = $1 and expires_at > now() and used_at is null
             for update`,
            [hashToken(req.body.token)],
          );
          const userId = r.rows[0]?.user_id;
          if (!userId) {
            return {
              error:
                'Ce lien n’est plus valable : il a déjà servi ou il a expiré. Refaites une demande de réinitialisation du mot de passe.',
            };
          }
          await db.query(
            'update password_resets set used_at = now() where token_hash = $1',
            [hashToken(req.body.token)],
          );
          await db.query('update users set password_hash = $2 where id = $1', [
            userId,
            passwordHash,
          ]);
          // Toutes les sessions existantes sont fermées
          await db.query('delete from sessions where user_id = $1', [userId]);
          return { session: await createSession(db, userId) };
        });
        if (result.error) {
          return res.status(400).json({ ok: false, error: result.error });
        }
        const me = await findSession(getPool(), result.session.token);
        res.json({
          ok: true,
          token: result.session.token,
          maxAge: result.session.maxAge,
          user: me.user,
          organization: publicOrganization(me.organization),
        });
      } catch (err) {
        next(err);
      }
    },
  );

  // ===== Routes réservées aux utilisateurs connectés
  router.use(requireAuth);

  router.get('/me', (req, res) => {
    res.json({
      ok: true,
      user: req.user,
      organization: publicOrganization(req.organization),
    });
  });

  router.post('/logout', async (req, res, next) => {
    try {
      await deleteSession(getPool(), req.token);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  router.put(
    '/me',
    celebrate({ body: Joi.object({ name: personName.required() }) }),
    async (req, res, next) => {
      try {
        const r = await getPool().query(
          'update users set name = $2 where id = $1 returning *',
          [req.user.id, req.body.name],
        );
        res.json({ ok: true, user: publicUser(r.rows[0]) });
      } catch (err) {
        next(err);
      }
    },
  );

  // ===== Suppression du compte (droit à l'effacement, RGPD art. 17)
  // Un membre supprime son propre compte. L'administrateur supprime le compte
  // de toute l'entreprise : membres, invitations, factures et déclarations.
  // Mot de passe exigé ; refusé tant qu'un abonnement doit encore se renouveler.
  router.post(
    '/me/delete',
    accountLimiter,
    celebrate({
      body: Joi.object({ password: Joi.string().max(200).required() }),
    }),
    async (req, res, next) => {
      try {
        const r = await getPool().query(
          'select password_hash from users where id = $1',
          [req.user.id],
        );
        const ok = await verifyPassword(
          req.body.password,
          r.rows[0]?.password_hash,
        );
        if (!ok) {
          return res.status(400).json({
            ok: false,
            error: 'Le mot de passe est incorrect.',
          });
        }
        if (req.user.role !== 'owner') {
          await getPool().query('delete from users where id = $1', [
            req.user.id,
          ]);
          return res.json({ ok: true, deleted: 'user' });
        }
        const org = (
          await getPool().query('select * from organizations where id = $1', [
            req.organization.id,
          ])
        ).rows[0];
        const sub = subscriptionOf(org || {});
        if (sub.active && !sub.cancelAtPeriodEnd) {
          return res.status(409).json({
            ok: false,
            error:
              'Votre abonnement est encore actif. Résiliez-le d’abord dans « Gérer mon abonnement » : vous pourrez ensuite supprimer le compte.',
          });
        }
        await inTransaction(getPool(), async (db) => {
          const siren = org.siren;
          if (siren) {
            await db.query(
              `delete from invoices where (direction = 'outgoing' and seller_siren = $1)
                 or (direction = 'incoming' and buyer_siren = $1)`,
              [siren],
            );
            await db.query(
              'delete from invoice_counters where seller_siren = $1',
              [siren],
            );
            await db.query(
              'delete from ereporting_entries where seller_siren = $1',
              [siren],
            );
            await db.query(
              'delete from ereporting_reports where seller_siren = $1',
              [siren],
            );
          }
          // Membres, sessions, invitations et liens de réinitialisation suivent
          await db.query('delete from organizations where id = $1', [org.id]);
          return {};
        });
        res.json({ ok: true, deleted: 'organization' });
      } catch (err) {
        next(err);
      }
    },
  );

  // Changement de mot de passe : les autres sessions sont fermées
  router.put(
    '/password',
    celebrate({
      body: Joi.object({
        currentPassword: Joi.string().max(200).required(),
        newPassword: password.required(),
      }),
    }),
    async (req, res, next) => {
      try {
        const r = await getPool().query(
          'select password_hash from users where id = $1',
          [req.user.id],
        );
        const ok = await verifyPassword(
          req.body.currentPassword,
          r.rows[0]?.password_hash,
        );
        if (!ok) {
          return res.status(400).json({
            ok: false,
            error: 'Le mot de passe actuel est incorrect.',
          });
        }
        await getPool().query(
          'update users set password_hash = $2 where id = $1',
          [req.user.id, await hashPassword(req.body.newPassword)],
        );
        await getPool().query(
          'delete from sessions where user_id = $1 and token_hash <> $2',
          [req.user.id, hashToken(req.token)],
        );
        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    },
  );

  // Fiche de l'entreprise (informations reprises sur les factures)
  router.put(
    '/organization',
    requireOwner,
    celebrate({ body: profileSchema }),
    async (req, res, next) => {
      try {
        const profile = req.body;
        const country = req.organization.country || 'FR';
        // Le pays de l'entreprise est fixé à l'inscription : l'adresse du siège s'y trouve
        if (profile.address) profile.address.country = country;
        if (profile.vatNumber && country !== 'FR') {
          const n = normalizeVat(country, profile.vatNumber);
          if (!n) {
            return res.status(400).json({
              ok: false,
              error:
                'Le n° de TVA n’a pas le format attendu pour le pays de votre entreprise. Vérifiez-le, ou laissez le champ vide si votre entreprise n’en a pas.',
            });
          }
          profile.vatNumber = n;
        }
        if (
          profile.siret &&
          !profile.siret.startsWith(req.organization.siren || '-')
        ) {
          return res.status(400).json({
            ok: false,
            error:
              'Le SIRET doit commencer par les 9 chiffres du SIREN de votre entreprise.',
          });
        }
        const r = await getPool().query(
          `update organizations set name = $2, profile = $3, vat_number = $4,
             vat_valid = case when vat_number is distinct from $4 then null else vat_valid end,
             vat_checked_at = case when vat_number is distinct from $4 then null else vat_checked_at end
           where id = $1 returning *`,
          [
            req.organization.id,
            profile.name,
            profile,
            profile.vatNumber || null,
          ],
        );
        const org = { ...r.rows[0], id: Number(r.rows[0].id) };
        res.json({ ok: true, organization: publicOrganization(org) });
      } catch (err) {
        next(err);
      }
    },
  );

  // ===== Logo de l'entreprise (affiché sur les factures)
  router.get('/organization/logo', async (req, res, next) => {
    try {
      const logo = await loadLogo(getPool(), req.organization.logoHash);
      if (!logo)
        return res.status(404).json({
          ok: false,
          error: 'Votre entreprise n’a pas encore de logo.',
        });
      res
        .type(logo.mime)
        .set('Cache-Control', 'private, max-age=86400')
        .send(logo.content);
    } catch (err) {
      next(err);
    }
  });

  router.put(
    '/organization/logo',
    requireOwner,
    celebrate({
      body: Joi.object({ image: Joi.string().max(1_000_000).required() }),
    }),
    async (req, res, next) => {
      try {
        const buf = decodeImage(req.body.image);
        const mime = buf && detectImageType(buf);
        if (!mime) {
          return res.status(400).json({
            ok: false,
            error: 'Le logo doit être une image au format PNG ou JPEG.',
          });
        }
        if (buf.length > LOGO_MAX_BYTES) {
          return res.status(400).json({
            ok: false,
            error:
              'Le logo ne doit pas dépasser 500 Ko. Choisissez une image plus légère.',
          });
        }
        if (!(await checkLogoForPdf(buf, mime))) {
          return res.status(400).json({
            ok: false,
            error:
              'Cette image est illisible : enregistrez-la à nouveau en PNG ou JPEG',
          });
        }
        const hash = await saveLogo(getPool(), buf, mime);
        const r = await getPool().query(
          'update organizations set logo_hash = $2 where id = $1 returning *',
          [req.organization.id, hash],
        );
        const org = { ...r.rows[0], id: Number(r.rows[0].id) };
        res.json({ ok: true, organization: publicOrganization(org) });
      } catch (err) {
        next(err);
      }
    },
  );

  router.delete('/organization/logo', requireOwner, async (req, res, next) => {
    try {
      // Le fichier est conservé : les factures déjà émises l'utilisent encore
      const r = await getPool().query(
        'update organizations set logo_hash = null where id = $1 returning *',
        [req.organization.id],
      );
      const org = { ...r.rows[0], id: Number(r.rows[0].id) };
      res.json({ ok: true, organization: publicOrganization(org) });
    } catch (err) {
      next(err);
    }
  });

  // ===== Membres de l'entreprise
  router.get('/members', async (req, res, next) => {
    try {
      const r = await getPool().query(
        `select id, email, name, role, created_at as "createdAt", last_login_at as "lastLoginAt"
         from users where organization_id = $1 order by created_at`,
        [req.organization.id],
      );
      res.json({
        ok: true,
        items: r.rows.map((u) => ({ ...u, id: Number(u.id) })),
      });
    } catch (err) {
      next(err);
    }
  });

  router.delete(
    '/members/:id',
    requireOwner,
    idParam,
    async (req, res, next) => {
      try {
        if (Number(req.params.id) === req.user.id) {
          return res.status(409).json({
            ok: false,
            error:
              'Vous ne pouvez pas retirer votre propre compte de l’équipe.',
          });
        }
        const r = await getPool().query(
          'delete from users where id = $1 and organization_id = $2 returning id',
          [req.params.id, req.organization.id],
        );
        if (!r.rows[0]) {
          return res.status(404).json({
            ok: false,
            error: 'Ce membre ne fait plus partie de l’équipe.',
          });
        }
        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    },
  );

  // ===== Invitations (le lien est à transmettre par l'administrateur)
  router.get('/invitations', requireOwner, async (req, res, next) => {
    try {
      const r = await getPool().query(
        `select id, email, role, created_at as "createdAt", expires_at as "expiresAt"
         from invitations
         where organization_id = $1 and accepted_at is null and expires_at > now()
         order by created_at desc`,
        [req.organization.id],
      );
      res.json({
        ok: true,
        items: r.rows.map((i) => ({ ...i, id: Number(i.id) })),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/invitations',
    requireOwner,
    celebrate({
      body: Joi.object({
        email: email.required(),
        role: Joi.string().valid('member', 'owner').default('member'),
      }),
    }),
    async (req, res, next) => {
      try {
        const exists = await getPool().query(
          'select 1 from users where lower(email) = $1',
          [req.body.email],
        );
        if (exists.rows[0]) {
          return res.status(409).json({
            ok: false,
            error:
              'Un compte existe déjà avec cette adresse e-mail. Connectez-vous ou utilisez « Mot de passe oublié ».',
          });
        }
        const token = newToken();
        const r = await getPool().query(
          `insert into invitations(organization_id, email, role, token_hash, invited_by, expires_at)
           values ($1, $2, $3, $4, $5, now() + make_interval(days => $6))
           returning id, email, role, created_at as "createdAt", expires_at as "expiresAt"`,
          [
            req.organization.id,
            req.body.email,
            req.body.role,
            hashToken(token),
            req.user.id,
            INVITATION_DAYS,
          ],
        );
        // Envoi de l'invitation par e-mail si le service est configuré ;
        // le lien est de toute façon renvoyé à l'administrateur.
        let emailSent = false;
        if (mailer.enabled) {
          try {
            await mailer.send({
              to: req.body.email,
              ...invitationEmail({
                organizationName: req.organization.name,
                inviterName: req.user.name,
                url: `${appUrl()}/invitation?jeton=${token}`,
                days: INVITATION_DAYS,
              }),
            });
            emailSent = true;
          } catch (err) {
            console.error('[mail] invitation', err.message);
          }
        }
        res.status(201).json({
          ok: true,
          token,
          emailSent,
          invitation: { ...r.rows[0], id: Number(r.rows[0].id) },
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.delete(
    '/invitations/:id',
    requireOwner,
    idParam,
    async (req, res, next) => {
      try {
        await getPool().query(
          'delete from invitations where id = $1 and organization_id = $2 and accepted_at is null',
          [req.params.id, req.organization.id],
        );
        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}

module.exports = { createAccountsRouter, sellerOf };
