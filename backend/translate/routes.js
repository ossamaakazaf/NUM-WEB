// Route publique de traduction : POST /api/v1/translate { lang, texts }

const express = require('express');
const rateLimit = require('express-rate-limit');
const { celebrate, Joi } = require('celebrate');
const { clientIp } = require('../accounts/client-ip');

const MAX_TOTAL_CHARS = 40_000;

function createTranslateRouter({ translation }) {
  const router = express.Router();

  // Les textes déjà traduits sont servis depuis la base : la limite vise les abus
  const limiter = rateLimit({
    windowMs: 15 * 60_000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: clientIp,
    skip: () => process.env.NODE_ENV === 'test',
    message: {
      ok: false,
      error: 'Trop de demandes de traduction : patientez quelques minutes.',
    },
  });

  router.get('/status', limiter, async (req, res, next) => {
    try {
      res.json(await translation.status());
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/',
    limiter,
    celebrate({
      body: Joi.object({
        lang: Joi.string()
          .pattern(/^[A-Za-z]{2,3}([-_][A-Za-z0-9]{2,8})?$/)
          .required(),
        texts: Joi.array().items(Joi.string().max(3000)).max(300).required(),
      }),
    }),
    async (req, res, next) => {
      try {
        const total = req.body.texts.reduce((n, t) => n + t.length, 0);
        if (total > MAX_TOTAL_CHARS) {
          return res.status(413).json({
            ok: false,
            error: 'Trop de texte à traduire en une fois.',
          });
        }
        const out = await translation.translate(req.body.lang, req.body.texts);
        res.json({ ok: true, enabled: translation.enabled, ...out });
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}

module.exports = { createTranslateRouter };
