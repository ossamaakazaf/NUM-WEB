// API du module de facturation : /api/v1/invoices
//
// Réservé aux utilisateurs connectés ; chaque entreprise ne voit que ses factures.

const express = require('express');
const { celebrate, Joi } = require('celebrate');
const { invoiceDraft } = require('./schema');
const { computeInvoice } = require('./compute');
const { nextInvoiceNumber } = require('./numbering');
const { buildCiiXml } = require('./cii');
const { buildFacturXPdf } = require('./pdf');
const {
  createRequireAuth,
  requireFrenchCompany,
} = require('../accounts/middleware');
const { ownedBy } = require('./scope');
const { labelOf } = require('../einvoicing/lifecycle');
const { addInvoiceActions } = require('../einvoicing/routes');
const { loadLogo } = require('../accounts/logos');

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

// Une entreprise ne peut émettre de factures qu'en son propre nom
function sellerIsOrganization(req, res, next) {
  if (req.body.seller.siren !== req.organization.siren) {
    return res.status(403).json({
      ok: false,
      error: `Vous ne pouvez émettre des factures qu’au nom de votre entreprise (SIREN ${req.organization.siren}).`,
    });
  }
  next();
}

function createInvoicingRouter({ getPool }) {
  const router = express.Router();
  router.use(createRequireAuth({ getPool }));
  router.use(requireFrenchCompany);

  // Calcul sans enregistrement (aperçu pour l'interface ou l'assistant IA)
  router.post(
    '/preview',
    celebrate({ body: invoiceDraft }),
    sellerIsOrganization,
    (req, res) => {
      const computed = computeInvoice(req.body.lines);
      res.json({ ok: true, invoice: { ...req.body, ...computed } });
    },
  );

  // Aperçu PDF avant enregistrement : la facture telle qu'elle sera, filigranée
  async function sendPreview(res, invoice, logoHash) {
    const logo = await loadLogo(getPool(), logoHash);
    const { pdf } = await buildFacturXPdf(
      { number: 'APERÇU', issuedAt: new Date().toISOString(), ...invoice },
      { logo, preview: true },
    );
    res
      .type('application/pdf')
      .set('Content-Disposition', 'inline; filename="apercu-facture.pdf"')
      .set('Cache-Control', 'no-store')
      .send(Buffer.from(pdf));
  }

  router.post(
    '/preview.pdf',
    celebrate({ body: invoiceDraft }),
    sellerIsOrganization,
    async (req, res, next) => {
      try {
        const computed = computeInvoice(req.body.lines);
        await sendPreview(
          res,
          { ...req.body, ...computed },
          req.organization.logoHash,
        );
      } catch (err) {
        next(err);
      }
    },
  );

  // Création d'une facture brouillon
  router.post(
    '/',
    celebrate({ body: invoiceDraft }),
    sellerIsOrganization,
    async (req, res, next) => {
      try {
        const computed = computeInvoice(req.body.lines);
        const data = {
          ...req.body,
          ...computed,
          logoHash: req.organization.logoHash || null,
        };
        delete data.totalHt;
        delete data.totalVat;
        delete data.totalTtc;
        const r = await getPool().query(
          `insert into invoices(status, seller_siren, buyer_siren, total_ht, total_vat, total_ttc, data)
         values ('draft', $1, $2, $3, $4, $5, $6)
         returning *`,
          [
            req.body.seller.siren,
            req.body.buyer.siren,
            computed.totalHt,
            computed.totalVat,
            computed.totalTtc,
            data,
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
           where ${ownedBy(5)}
             and ($3::text is null or status = $3)
             and ($4::text is null or direction = $4)
           order by created_at desc limit $1 offset $2`,
          [
            limit,
            offset,
            status || null,
            direction || null,
            req.organization.siren,
          ],
        );
        res.json({ ok: true, items: r.rows.map(toInvoice), limit, offset });
      } catch (err) {
        next(err);
      }
    },
  );

  // Chiffres du tableau de bord de l'entreprise
  router.get('/summary', async (req, res, next) => {
    try {
      const siren = req.organization.siren;
      // Factures émises en attente de paiement (hors refusées ou rejetées)
      const enAttente = `direction = 'outgoing' and status = 'issued' and paid_at is null
        and coalesce(lifecycle_code, 0) not in (210, 213)`;
      const totals = await getPool().query(
        `select
           coalesce(sum(total_ht) filter (where direction = 'outgoing' and status = 'issued'
             and issued_at >= date_trunc('month', now())), 0) as ca_mois,
           coalesce(sum(total_ht) filter (where direction = 'outgoing' and status = 'issued'
             and issued_at >= date_trunc('year', now())), 0) as ca_annee,
           count(*) filter (where ${enAttente}) as a_encaisser_nb,
           coalesce(sum(total_ttc) filter (where ${enAttente}), 0) as a_encaisser,
           count(*) filter (where ${enAttente} and (data->>'dueDate')::date < current_date) as en_retard_nb,
           coalesce(sum(total_ttc) filter (where ${enAttente}
             and (data->>'dueDate')::date < current_date), 0) as en_retard,
           count(*) filter (where status = 'draft') as brouillons_nb,
           count(*) filter (where direction = 'outgoing' and status = 'issued'
             and platform_id is null and buyer_siren is not null) as a_envoyer_nb,
           count(*) filter (where direction = 'incoming' and paid_at is null
             and coalesce(lifecycle_code, 0) not in (210, 213)) as a_payer_nb,
           coalesce(sum(total_ttc) filter (where direction = 'incoming' and paid_at is null
             and coalesce(lifecycle_code, 0) not in (210, 213)), 0) as a_payer
         from invoices where ${ownedBy(1)}`,
        [siren],
      );
      // Six derniers mois, en TTC : facturé (à l'émission) et encaissé (au paiement)
      const mois = await getPool().query(
        `with m as (
           select generate_series(date_trunc('month', now()) - interval '5 months',
                                  date_trunc('month', now()), interval '1 month') as debut
         )
         select to_char(m.debut, 'YYYY-MM') as mois,
           coalesce((select sum(total_ttc) from invoices
             where ${ownedBy(1)} and direction = 'outgoing' and status = 'issued'
               and date_trunc('month', issued_at) = m.debut), 0) as facture,
           coalesce((select sum(total_ttc) from invoices
             where ${ownedBy(1)} and direction = 'outgoing'
               and date_trunc('month', paid_at) = m.debut), 0) as encaisse
         from m order by m.debut`,
        [siren],
      );
      const recentes = await getPool().query(
        `select * from invoices where ${ownedBy(1)}
         order by created_at desc limit 5`,
        [siren],
      );
      const t = totals.rows[0];
      const n = (v) => Number(v);
      res.json({
        ok: true,
        caMois: n(t.ca_mois),
        caAnnee: n(t.ca_annee),
        aEncaisser: { montant: n(t.a_encaisser), nombre: n(t.a_encaisser_nb) },
        enRetard: { montant: n(t.en_retard), nombre: n(t.en_retard_nb) },
        aPayer: { montant: n(t.a_payer), nombre: n(t.a_payer_nb) },
        brouillons: n(t.brouillons_nb),
        aEnvoyer: n(t.a_envoyer_nb),
        parMois: mois.rows.map((r) => ({
          mois: r.mois,
          facture: n(r.facture),
          encaisse: n(r.encaisse),
        })),
        recentes: recentes.rows.map(toInvoice),
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', idParam, async (req, res, next) => {
    try {
      const r = await getPool().query(
        `select * from invoices where id = $1 and ${ownedBy(2)}`,
        [req.params.id, req.organization.siren],
      );
      if (!r.rows[0])
        return res.status(404).json({
          ok: false,
          error:
            'Cette facture est introuvable : elle a peut-être été supprimée ou elle appartient à une autre entreprise.',
        });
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
        `select * from invoices where id = $1 and ${ownedBy(2)} for update`,
        [req.params.id, req.organization.siren],
      );
      const row = found.rows[0];
      if (!row) {
        await client.query('rollback');
        return res.status(404).json({
          ok: false,
          error:
            'Cette facture est introuvable : elle a peut-être été supprimée ou elle appartient à une autre entreprise.',
        });
      }
      if (row.status !== 'draft') {
        await client.query('rollback');
        return res.status(409).json({
          ok: false,
          error:
            'Cette facture a déjà été émise : elle ne peut plus être modifiée.',
        });
      }
      const year = new Date(row.data.issueDate).getUTCFullYear();
      const number = await nextInvoiceNumber(client, row.seller_siren, year);
      const updated = await client.query(
        `update invoices set status = 'issued', number = $2, issued_at = now(),
           data = data || jsonb_build_object('logoHash', $3::text)
         where id = $1 returning *`,
        [row.id, number, req.organization.logoHash || null],
      );
      // Vente à un client établi hors de France : elle ne passe pas par la
      // plateforme agréée et se déclare en e-reporting (opération internationale)
      if (!row.buyer_siren) {
        const d = row.data;
        await client.query(
          `insert into ereporting_entries(seller_siren, kind, operation_date, operation_category,
             vat_rate, amount_ht, amount_vat, country, description)
           select $1, 'international_sale', $2, $3, b.rate, b.base, b.vat, $4, $5
           from jsonb_to_recordset($6::jsonb) as b(rate numeric, base numeric, vat numeric)`,
          [
            row.seller_siren,
            d.issueDate,
            d.operationCategory,
            d.buyer?.address?.country || null,
            `Facture ${number} – ${d.buyer?.name || ''}`.slice(0, 500),
            JSON.stringify(
              (d.vatBreakdown || []).map((v) => ({
                rate: v.rate,
                base: v.baseHt,
                vat: v.vatAmount,
              })),
            ),
          ],
        );
      }
      await client.query('commit');
      res.json({ ok: true, invoice: toInvoice(updated.rows[0]) });
    } catch (err) {
      await client.query('rollback').catch(() => {});
      next(err);
    } finally {
      client.release();
    }
  });

  // Aperçu d'un brouillon enregistré, avec le logo actuel de l'entreprise
  router.get('/:id/preview.pdf', idParam, async (req, res, next) => {
    try {
      const r = await getPool().query(
        `select * from invoices where id = $1 and ${ownedBy(2)}`,
        [req.params.id, req.organization.siren],
      );
      const row = r.rows[0];
      if (!row)
        return res.status(404).json({
          ok: false,
          error:
            'Cette facture est introuvable : elle a peut-être été supprimée ou elle appartient à une autre entreprise.',
        });
      if (row.status !== 'draft' || row.direction !== 'outgoing') {
        return res.status(409).json({
          ok: false,
          error:
            'L’aperçu est réservé aux brouillons. Pour une facture émise, téléchargez directement son PDF.',
        });
      }
      const invoice = toInvoice(row);
      delete invoice.number;
      await sendPreview(res, invoice, req.organization.logoHash);
    } catch (err) {
      next(err);
    }
  });

  addInvoiceActions(router, { getPool });

  // Téléchargement d'une facture émise : Factur-X (PDF/A-3 + XML) ou XML CII seul
  async function loadIssued(req, res) {
    const r = await getPool().query(
      `select * from invoices where id = $1 and ${ownedBy(2)}`,
      [req.params.id, req.organization.siren],
    );
    const row = r.rows[0];
    if (!row) {
      res.status(404).json({
        ok: false,
        error:
          'Cette facture est introuvable : elle a peut-être été supprimée ou elle appartient à une autre entreprise.',
      });
      return null;
    }
    if (row.status === 'draft') {
      res.status(409).json({
        ok: false,
        error: 'La facture doit être émise avant de pouvoir être téléchargée.',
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
            'Il n’y a pas de PDF pour une facture reçue : téléchargez le fichier XML d’origine.',
        });
      }
      const logo = await loadLogo(getPool(), invoice.logoHash);
      const { pdf } = await buildFacturXPdf(invoice, { logo });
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
