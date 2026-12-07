// API plateforme agréée et e-reporting :
//   /api/v1/invoices/:id/send | /paid | /status | /events  (actions sur une facture)
//   /api/v1/platform                                     (synchronisation, bac à sable)
//   /api/v1/ereporting                                   (opérations et déclarations)

const express = require('express');
const { celebrate, Joi } = require('celebrate');
const { requireApiKey } = require('../invoicing/auth');
const { requireSession } = require('../auth/sessions');
const { getPlatform } = require('./platforms');
const { LIFECYCLE, BUYER_STATUSES } = require('./lifecycle');
const service = require('./service');
const { isValidSiren } = require('../invoicing/siren');

const idParam = celebrate({
  params: Joi.object({ id: Joi.number().integer().min(1).required() }),
});

const sirenField = Joi.string()
  .replace(/\s/g, '')
  .custom((v, h) => (isValidSiren(v) ? v : h.error('any.invalid')))
  .messages({ 'any.invalid': 'SIREN invalide' });

// Transforme une HttpError du service en réponse JSON
const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res);
  } catch (err) {
    if (err instanceof service.HttpError) {
      return res.status(err.status).json({ ok: false, error: err.message });
    }
    next(err);
  }
};

// Actions sur une facture (montées sous /api/v1/invoices)
function addInvoiceActions(router, { getPool }) {
  router.post(
    '/:id/send',
    idParam,
    handle(async (req, res) => {
      const r = await service.sendInvoice(
        getPool(),
        getPlatform(),
        req.params.id,
      );
      res.json({ ok: true, ...r });
    }),
  );

  router.post(
    '/:id/paid',
    idParam,
    celebrate({ body: Joi.object({ paidAt: Joi.date().iso() }) }),
    handle(async (req, res) => {
      const r = await service.markPaid(
        getPool(),
        getPlatform(),
        req.params.id,
        req.body.paidAt,
      );
      res.json({ ok: true, ...r });
    }),
  );

  router.post(
    '/:id/status',
    idParam,
    celebrate({
      body: Joi.object({
        code: Joi.number()
          .valid(...BUYER_STATUSES)
          .required(),
        message: Joi.string().trim().max(500).allow('', null),
      }),
    }),
    handle(async (req, res) => {
      const r = await service.setIncomingStatus(
        getPool(),
        getPlatform(),
        req.params.id,
        req.body.code,
        req.body.message || null,
      );
      res.json({ ok: true, ...r });
    }),
  );

  router.get(
    '/:id/events',
    idParam,
    handle(async (req, res) => {
      const r = await getPool().query(
        'select code, label, source, message, created_at as "createdAt" from invoice_events where invoice_id = $1 order by created_at, id',
        [req.params.id],
      );
      res.json({ ok: true, items: r.rows });
    }),
  );
}

// Le SIREN déclaré est celui de l'entreprise connectée (par défaut s'il est omis)
function ownSiren(req, res) {
  const siren = req.body.sellerSiren || req.account.siren;
  if (siren !== req.account.siren) {
    res.status(400).json({
      ok: false,
      error: `Le SIREN doit être celui de votre entreprise (${req.account.siren})`,
    });
    return null;
  }
  return siren;
}

function createPlatformRouter({ getPool, resolveSession }) {
  const router = express.Router();
  router.use(requireApiKey);
  router.use(requireSession({ getPool, resolve: resolveSession }));

  router.get('/', (_req, res) => {
    res.json({ ok: true, platform: getPlatform().name, lifecycle: LIFECYCLE });
  });

  // Récupère les nouveaux statuts et les factures reçues
  router.post(
    '/sync',
    handle(async (_req, res) => {
      const platform = getPlatform();
      const statuses = await service.syncStatuses(getPool(), platform);
      const incoming = await service.syncIncoming(getPool(), platform);
      res.json({ ok: true, statusesUpdated: statuses, ...incoming });
    }),
  );

  // Bac à sable uniquement : simule la réception d'une facture fournisseur
  router.post(
    '/sandbox/incoming',
    celebrate({
      body: Joi.object({ xml: Joi.string().max(2_000_000).required() }),
    }),
    (req, res) => {
      const platform = getPlatform();
      if (!platform.injectIncoming) {
        return res
          .status(404)
          .json({ ok: false, error: 'Disponible seulement en bac à sable' });
      }
      res
        .status(201)
        .json({ ok: true, platformId: platform.injectIncoming(req.body.xml) });
    },
  );

  return router;
}

function createEReportingRouter({ getPool, resolveSession }) {
  const router = express.Router();
  router.use(requireApiKey);
  router.use(requireSession({ getPool, resolve: resolveSession }));

  router.post(
    '/entries',
    celebrate({
      body: Joi.object({
        sellerSiren: sirenField,
        kind: Joi.string()
          .valid('b2c_sale', 'international_sale', 'payment')
          .required(),
        operationDate: Joi.date().iso().required(),
        operationCategory: Joi.string()
          .valid('biens', 'services', 'mixte')
          .required(),
        vatRate: Joi.number().valid(20, 10, 5.5, 2.1, 0).required(),
        amountHt: Joi.number().precision(2).required(),
        amountVat: Joi.number().precision(2),
        country: Joi.string().uppercase().length(2),
        description: Joi.string().trim().max(500).allow('', null),
      }),
    }),
    handle(async (req, res) => {
      const sellerSiren = ownSiren(req, res);
      if (!sellerSiren) return;
      const entry = await service.addEReportingEntry(getPool(), {
        ...req.body,
        sellerSiren,
        companyId: req.account.companyId,
      });
      res.status(201).json({ ok: true, entry });
    }),
  );

  router.get(
    '/entries',
    celebrate({
      query: Joi.object({
        limit: Joi.number().integer().min(1).max(200).default(50),
        offset: Joi.number().integer().min(0).default(0),
      }),
    }),
    handle(async (req, res) => {
      const r = await getPool().query(
        'select * from ereporting_entries where company_id = $3 order by operation_date desc, id desc limit $1 offset $2',
        [req.query.limit, req.query.offset, req.account.companyId],
      );
      res.json({ ok: true, items: r.rows });
    }),
  );

  router.post(
    '/reports',
    celebrate({
      body: Joi.object({
        sellerSiren: sirenField,
        periodStart: Joi.date().iso().required(),
        periodEnd: Joi.date().iso().min(Joi.ref('periodStart')).required(),
      }),
    }),
    handle(async (req, res) => {
      const sellerSiren = ownSiren(req, res);
      if (!sellerSiren) return;
      const iso = (d) => new Date(d).toISOString().slice(0, 10);
      const report = await service.sendEReport(getPool(), getPlatform(), {
        sellerSiren,
        companyId: req.account.companyId,
        periodStart: iso(req.body.periodStart),
        periodEnd: iso(req.body.periodEnd),
      });
      res.status(201).json({ ok: true, report });
    }),
  );

  router.get(
    '/reports',
    handle(async (req, res) => {
      const r = await getPool().query(
        'select * from ereporting_reports where company_id = $1 order by created_at desc limit 50',
        [req.account.companyId],
      );
      res.json({ ok: true, items: r.rows });
    }),
  );

  return router;
}

module.exports = {
  addInvoiceActions,
  createPlatformRouter,
  createEReportingRouter,
};
