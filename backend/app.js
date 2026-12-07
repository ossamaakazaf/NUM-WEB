// backend/app.js — définition de l'application Express (sans démarrage serveur),
// pour pouvoir la tester avec supertest.

const express = require('express');
const helmet = require('helmet');
const morgan = require('morgan');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const { celebrate, Joi, errors: celebrateErrors } = require('celebrate');
const compression = require('compression');
const { createInvoicingRouter } = require('./invoicing/routes');
const {
  createPlatformRouter,
  createEReportingRouter,
} = require('./einvoicing/routes');
const { createAuthRouter } = require('./auth/routes');
const { resolveSession: defaultResolveSession } = require('./auth/sessions');
const { requireApiKey, clientKey } = require('./invoicing/auth');

// resolveSession(pool, jeton) → compte connecté ou null (remplaçable dans les tests)
function createApp({ getPool, resolveSession = defaultResolveSession }) {
  const app = express();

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

  app.use(express.json({ limit: '1mb' }));
  app.use(
    rateLimit({
      windowMs: 60_000,
      max: 120,
      standardHeaders: true,
      legacyHeaders: false,
      keyGenerator: clientKey,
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

  // ===== Listing paginé
  // Liste des e-mails : réservée au serveur (clé d'API)
  app.get(
    '/api/v1/subscribers',
    requireApiKey,
    celebrate({
      query: Joi.object({
        limit: Joi.number().integer().min(1).max(100).default(20),
        offset: Joi.number().integer().min(0).default(0),
      }),
    }),
    async (req, res, next) => {
      try {
        const { limit, offset } = req.query;
        const r = await getPool().query(
          'select id, email, created_at from subscribers order by created_at desc limit $1 offset $2',
          [limit, offset],
        );
        res.json({ ok: true, items: r.rows, limit, offset });
      } catch (err) {
        next(err);
      }
    },
  );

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
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // ===== Comptes et facturation (chaque entreprise ne voit que ses données)
  const deps = { getPool, resolveSession };
  app.use('/api/v1/auth', createAuthRouter(deps));
  app.use('/api/v1/invoices', createInvoicingRouter(deps));
  app.use('/api/v1/platform', createPlatformRouter(deps));
  app.use('/api/v1/ereporting', createEReportingRouter(deps));

  // ===== Celebrate errors AVANT 404
  app.use(celebrateErrors());

  // ===== 404 final
  app.use((_req, res) => res.status(404).json({ error: 'Not found' }));

  // ===== Error handler global
  app.use((err, _req, res, _next) => {
    console.error('[error]', err);
    res
      .status(err.status || 500)
      .json({ ok: false, error: err.message || 'Internal Server Error' });
  });

  return app;
}

module.exports = { createApp };
