// API du module de facturation : /api/v1/invoices
//
// Routes réservées au serveur Next.js (clé INVOICING_API_KEY) et à un
// utilisateur connecté : chaque entreprise ne voit que ses propres factures.

const express = require('express');
const { celebrate, Joi } = require('celebrate');
const { invoiceDraft } = require('./schema');
const { computeInvoice } = require('./compute');
const { nextInvoiceNumber } = require('./numbering');
const { buildCiiXml } = require('./cii');
const { buildFacturXPdf } = require('./pdf');
const { requireApiKey } = require('./auth');
const { requireSession } = require('../auth/sessions');
const { labelOf } = require('../einvoicing/lifecycle');
const { addInvoiceActions } = require('../einvoicing/routes');

function toInvoice(row) {
  return {
    id: Number(row.id),
    status: row.status,
    direction: row.direction,
    number: row.number,
    platform: row.platform,
    platformId: row.platform_id,
    lifecycleCode: row.lifecycle_code,
    lifecycleLabel: row.lifecycle_code ? labelOf(row.lifecycle_code) : null,
    sentAt: row.sent_at,
    paidAt: row.paid_at,
    sellerSiren: row.seller_siren,
    buyerSiren: row.buyer_siren,
    totalHt: Number(row.total_ht),
    totalVat: Number(row.total_vat),
    totalTtc: Number(row.total_ttc),
    createdAt: row.created_at,
    issuedAt: row.issued_at,
    ...row.data,
  };
}

const idParam = celebrate({
  params: Joi.object({ id: Joi.number().integer().min(1).required() }),
});

// Le vendeur d'une facture est l'entreprise du compte connecté
function checkSeller(req, res) {
  if (req.body.seller.siren !== req.account.siren) {
    res.status(400).json({
      ok: false,
      error: `Le SIREN du vendeur doit être celui de votre entreprise (${req.account.siren})`,
    });
    return false;
  }
  return true;
}

// Toute route /:id vérifie d'abord que la facture appartient à l'entreprise
function ownInvoiceParam({ getPool }) {
  return async (req, res, next, id) => {
    if (!/^\d{1,15}$/.test(id)) return next(); // laissé à la validation
    try {
      const r = await getPool().query(
        'select 1 from invoices where id = $1 and company_id = $2',
        [id, req.account.companyId],
      );
      if (!r.rows[0]) {
        return res
          .status(404)
          .json({ ok: false, error: 'Facture introuvable' });
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

function createInvoicingRouter({ getPool, resolveSession }) {
  const router = express.Router();
  router.use(requireApiKey);
  router.use(requireSession({ getPool, resolve: resolveSession }));
  router.param('id', ownInvoiceParam({ getPool }));

  // Calcul sans enregistrement (aperçu pour l'interface ou l'assistant IA)
  router.post('/preview', celebrate({ body: invoiceDraft }), (req, res) => {
    const computed = computeInvoice(req.body.lines);
    res.json({ ok: true, invoice: { ...req.body, ...computed } });
  });

  // Création d'une facture brouillon
  router.post(
    '/',
    celebrate({ body: invoiceDraft }),
    async (req, res, next) => {
      try {
        if (!checkSeller(req, res)) return;
        const computed = computeInvoice(req.body.lines);
        const data = { ...req.body, ...computed };
        delete data.totalHt;
        delete data.totalVat;
        delete data.totalTtc;
        const r = await getPool().query(
          `insert into invoices(status, seller_siren, buyer_siren, total_ht, total_vat, total_ttc, data, company_id)
         values ('draft', $1, $2, $3, $4, $5, $6, $7)
         returning *`,
          [
            req.body.seller.siren,
            req.body.buyer.siren,
            computed.totalHt,
            computed.totalVat,
            computed.totalTtc,
            data,
            req.account.companyId,
          ],
        );
        res.status(201).json({ ok: true, invoice: toInvoice(r.rows[0]) });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/',
    celebrate({
      query: Joi.object({
        limit: Joi.number().integer().min(1).max(100).default(20),
        offset: Joi.number().integer().min(0).default(0),
        status: Joi.string().valid('draft', 'issued', 'received'),
        direction: Joi.string().valid('outgoing', 'incoming'),
      }),
    }),
    async (req, res, next) => {
      try {
        const { limit, offset, status, direction } = req.query;
        const r = await getPool().query(
          `select * from invoices
           where company_id = $5
             and ($3::text is null or status = $3)
             and ($4::text is null or direction = $4)
           order by created_at desc limit $1 offset $2`,
          [
            limit,
            offset,
            status || null,
            direction || null,
            req.account.companyId,
          ],
        );
        res.json({ ok: true, items: r.rows.map(toInvoice), limit, offset });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get('/:id', idParam, async (req, res, next) => {
    try {
      const r = await getPool().query('select * from invoices where id = $1', [
        req.params.id,
      ]);
      if (!r.rows[0])
        return res
          .status(404)
          .json({ ok: false, error: 'Facture introuvable' });
      res.json({ ok: true, invoice: toInvoice(r.rows[0]) });
    } catch (err) {
      next(err);
    }
  });

  // Émission : attribue le numéro définitif. Une facture émise n'est plus modifiable.
  router.post('/:id/issue', idParam, async (req, res, next) => {
    const client = await getPool().connect();
    try {
      await client.query('begin');
      const found = await client.query(
        'select * from invoices where id = $1 for update',
        [req.params.id],
      );
      const row = found.rows[0];
      if (!row) {
        await client.query('rollback');
        return res
          .status(404)
          .json({ ok: false, error: 'Facture introuvable' });
      }
      if (row.status !== 'draft') {
        await client.query('rollback');
        return res.status(409).json({ ok: false, error: 'Facture déjà émise' });
      }
      const year = new Date(row.data.issueDate).getUTCFullYear();
      const number = await nextInvoiceNumber(client, row.seller_siren, year);
      const updated = await client.query(
        `update invoices set status = 'issued', number = $2, issued_at = now()
         where id = $1 returning *`,
        [row.id, number],
      );
      await client.query('commit');
      res.json({ ok: true, invoice: toInvoice(updated.rows[0]) });
    } catch (err) {
      await client.query('rollback').catch(() => {});
      next(err);
    } finally {
      client.release();
    }
  });

  addInvoiceActions(router, { getPool });

  // Téléchargement d'une facture émise : Factur-X (PDF/A-3 + XML) ou XML CII seul
  async function loadIssued(req, res) {
    const r = await getPool().query('select * from invoices where id = $1', [
      req.params.id,
    ]);
    const row = r.rows[0];
    if (!row) {
      res.status(404).json({ ok: false, error: 'Facture introuvable' });
      return null;
    }
    if (row.status === 'draft') {
      res.status(409).json({
        ok: false,
        error: 'La facture doit être émise avant d’être téléchargée',
      });
      return null;
    }
    return { ...toInvoice(row), sourceXml: row.source_xml };
  }

  router.get('/:id/facturx.pdf', idParam, async (req, res, next) => {
    try {
      const invoice = await loadIssued(req, res);
      if (!invoice) return;
      if (invoice.direction === 'incoming') {
        return res.status(409).json({
          ok: false,
          error:
            'PDF non disponible pour une facture reçue : téléchargez le XML d’origine',
        });
      }
      const { pdf } = await buildFacturXPdf(invoice);
      res
        .type('application/pdf')
        .set('Content-Disposition', `inline; filename="${invoice.number}.pdf"`)
        .send(Buffer.from(pdf));
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id/cii.xml', idParam, async (req, res, next) => {
    try {
      const invoice = await loadIssued(req, res);
      if (!invoice) return;
      res
        .type('application/xml')
        .set(
          'Content-Disposition',
          `attachment; filename="${invoice.number}.xml"`,
        )
        .send(invoice.sourceXml || buildCiiXml(invoice));
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = { createInvoicingRouter };
