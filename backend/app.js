// backend/app.js — définition de l'application Express (sans démarrage serveur),
// pour pouvoir la tester avec supertest.

const express = require('express');
const helmet = require('helmet');
const morgan = require('morgan');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const { celebrate, Joi } = require('celebrate');
const { validationErrors } = require('./validation-messages');
const compression = require('compression');
const { createInvoicingRouter } = require('./invoicing/routes');
const { createAccountsRouter } = require('./accounts/routes');
const { clientIp } = require('./accounts/client-ip');
const { createBilling, stripeFromEnv } = require('./billing/service');
const {
  createTranslationService,
  translatorFromEnv,
} = require('./translate/service');
const { createTranslateRouter } = require('./translate/routes');
const {
  createBillingRouter,
  createBillingWebhook,
} = require('./billing/routes');
const {
  createPlatformRouter,
  createEReportingRouter,
} = require('./einvoicing/routes');

function createApp({ getPool, mailer, billing, translator }) {
  const app = express();
  const abonnements =
    billing || createBilling({ stripe: stripeFromEnv(), getPool });
  app.locals.billing = abonnements;

  app.set('trust proxy', 1); // Render est derrière un proxy

  // ===== Sécurité & middlewares
  app.use(helmet());
  app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
  app.use(compression());

  const allowed = [
    'http://localhost:3000',
    'https://numeweb.com',
    'https://www.numeweb.com',
    'https://api.numeweb.com',
  ]; // ajoute ton domaine prod ici (ex. 'https://numeweb.com')
  app.use(
    cors({
      origin: (origin, cb) => cb(null, !origin || allowed.includes(origin)),
      credentials: true,
    }),
  );

  // Webhook Stripe : lit le corps brut, donc avant express.json()
  app.post(
    '/api/v1/billing/webhook',
    ...createBillingWebhook({ billing: abonnements }),
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(
    rateLimit({
      windowMs: 60_000,
      max: 120,
      standardHeaders: true,
      legacyHeaders: false,
      keyGenerator: clientIp,
      message: {
        ok: false,
        error:
          'Trop de demandes en peu de temps. Patientez une minute puis réessayez.',
      },
    }),
  );

  // ===== Routes simples
  app.get('/health', (_req, res) => {
    res.json({
      ok: true,
      time: new Date().toISOString(),
      version: process.env.APP_VERSION || 'dev',
      sha: process.env.GIT_SHA || null,
    });
  });

  app.get('/', (_req, res) => {
    res.send('Backend NUMÉWEB opérationnel');
  });

  // ===== (Move 5) Insert réel en DB + déduplication
  app.post(
    '/api/v1/subscribe',
    celebrate({
      body: Joi.object({
        email: Joi.string().email().required(),
      }),
    }),
    async (req, res, next) => {
      try {
        const { email } = req.body;
        const insert = await getPool().query(
          'insert into subscribers(email) values($1) returning id, email, created_at',
          [email],
        );
        res.status(201).json({ ok: true, subscriber: insert.rows[0] });
      } catch (err) {
        // 23505 = unique violation (email déjà présent)
        if (err.code === '23505') {
          return res
            .status(200)
            .json({ ok: true, message: 'Email déjà inscrit' });
        }
        next(err);
      }
    },
  );

  // Pas de route de listing des abonnés : leurs e-mails sont des données
  // personnelles et l'API est publique. Consulter la table dans Supabase.

  // ===== Compte total
  app.get('/api/v1/subscribers/count', async (_req, res, next) => {
    try {
      const r = await getPool().query(
        'select count(*)::int as count from subscribers',
      );
      res.json({ ok: true, count: r.rows[0].count });
    } catch (err) {
      next(err);
    }
  });

  // ===== Ping DB
  app.get('/api/v1/db-ping', async (_req, res) => {
    try {
      const r = await getPool().query('SELECT NOW() as now');
      res.json({ ok: true, now: r.rows[0].now });
    } catch (err) {
      console.error('[db-ping]', err);
      res
        .status(500)
        .json({ ok: false, error: 'La base de données ne répond pas.' });
    }
  });

  // ===== Comptes utilisateurs
  app.use('/api/v1/auth', createAccountsRouter({ getPool, mailer }));

  // ===== Facturation
  app.use('/api/v1/invoices', createInvoicingRouter({ getPool }));
  app.use('/api/v1/platform', createPlatformRouter({ getPool }));
  app.use('/api/v1/ereporting', createEReportingRouter({ getPool }));

  // ===== Traduction automatique du site
  app.use(
    '/api/v1/translate',
    createTranslateRouter({
      translation: createTranslationService({
        getPool,
        translator: translator === undefined ? translatorFromEnv() : translator,
      }),
    }),
  );

  // ===== Abonnements (Stripe)
  app.use(
    '/api/v1/billing',
    createBillingRouter({ getPool, billing: abonnements }),
  );

  // ===== Erreurs de validation (phrases lisibles) AVANT 404
  app.use(validationErrors());

  // ===== 404 final
  app.use((_req, res) =>
    res.status(404).json({
      ok: false,
      error: 'Cette adresse n’existe pas sur le serveur NUMÉWEB.',
    }),
  );

  // ===== Error handler global : jamais de message technique pour le visiteur
  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({
        ok: false,
        error:
          'La demande envoyée est illisible. Rechargez la page puis réessayez.',
      });
    }
    if (err.type === 'entity.too.large') {
      return res.status(413).json({
        ok: false,
        error: 'Le contenu envoyé est trop volumineux.',
      });
    }
    const status = err.status || err.statusCode || 500;
    if (status >= 500) console.error('[error]', err);
    res.status(status).json({
      ok: false,
      error:
        (status < 500 || err.expose) && err.message
          ? err.message
          : 'Une erreur est survenue de notre côté. Réessayez dans quelques instants ; si le problème continue, écrivez-nous à contact@numeweb.com.',
    });
  });

  return app;
}

module.exports = { createApp };
