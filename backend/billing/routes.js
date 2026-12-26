// Routes des abonnements : état, paiement (Stripe Checkout), portail client et webhook.

const express = require('express');
const { celebrate, Joi } = require('celebrate');
const { createRequireAuth, requireOwner } = require('../accounts/middleware');

function createBillingRouter({ getPool, billing }) {
  const router = express.Router();
  const requireAuth = createRequireAuth({ getPool });

  router.use(requireAuth);

  router.get('/status', async (req, res, next) => {
    try {
      res.json({ ok: true, ...(await billing.status(req.organization)) });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/checkout',
    requireOwner,
    celebrate({
      body: Joi.object({
        plan: Joi.string().valid('essentiel', 'pro').required(),
        periode: Joi.string().valid('mensuel', 'annuel').required(),
      }),
    }),
    async (req, res, next) => {
      try {
        const out = await billing.createCheckout({
          organization: req.organization,
          user: req.user,
          ...req.body,
        });
        res.json({ ok: true, ...out });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/sync',
    celebrate({
      body: Joi.object({
        sessionId: Joi.string()
          .pattern(/^cs_[A-Za-z0-9_]+$/)
          .max(255)
          .required(),
      }),
    }),
    async (req, res, next) => {
      try {
        const out = await billing.syncCheckout({
          organization: req.organization,
          sessionId: req.body.sessionId,
        });
        res.json({ ok: true, ...out });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post('/portal', requireOwner, async (req, res, next) => {
    try {
      res.json({
        ok: true,
        ...(await billing.createPortal({ organization: req.organization })),
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

// Webhook Stripe : corps brut indispensable pour vérifier la signature,
// donc monté avant express.json().
function createBillingWebhook({ billing }) {
  return [
    express.raw({ type: 'application/json', limit: '1mb' }),
    async (req, res) => {
      try {
        const out = await billing.handleWebhook(
          req.body,
          req.get('stripe-signature') || '',
        );
        res.json(out);
      } catch (err) {
        if (!err.status || err.status >= 500)
          console.error('[stripe] webhook :', err.message);
        res
          .status(err.status || 500)
          .json({ ok: false, error: err.message || 'Erreur' });
      }
    },
  ];
}

module.exports = { createBillingRouter, createBillingWebhook };
