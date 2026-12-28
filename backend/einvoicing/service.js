// Échanges avec la plateforme agréée : envoi, statuts, réception, e-reporting.

const { labelOf, FINAL_STATUSES, BUYER_STATUSES } = require('./lifecycle');
const { parseCii } = require('./parse-cii');
const { buildFacturXPdf } = require('../invoicing/pdf');
const { toCents, fromCents } = require('../invoicing/compute');
const { ownedBy } = require('../invoicing/scope');
const { loadLogo } = require('../accounts/logos');

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function addEvent(db, invoiceId, code, source, message = null) {
  await db.query(
    `insert into invoice_events(invoice_id, code, label, source, message)
     values ($1, $2, $3, $4, $5)`,
    [invoiceId, code, labelOf(code), source, message],
  );
}

// Facture de l'entreprise (SIREN) : introuvable si elle appartient à une autre
async function loadInvoice(db, id, siren) {
  const r = await db.query(
    `select * from invoices where id = $1 and ${ownedBy(2)}`,
    [id, siren],
  );
  if (!r.rows[0])
    throw new HttpError(
      404,
      'Cette facture est introuvable : elle a peut-être été supprimée ou elle appartient à une autre entreprise.',
    );
  return r.rows[0];
}

const invoiceFromRow = (row) => ({
  ...row.data,
  number: row.number,
  issuedAt: row.issued_at,
  totalHt: Number(row.total_ht),
  totalVat: Number(row.total_vat),
  totalTtc: Number(row.total_ttc),
});

// Envoi d'une facture émise à la plateforme agréée
async function sendInvoice(db, platform, id, siren) {
  const row = await loadInvoice(db, id, siren);
  if (row.direction !== 'outgoing' || row.status !== 'issued') {
    throw new HttpError(409, 'Seule une facture émise peut être envoyée');
  }
  if (row.platform_id) throw new HttpError(409, 'Facture déjà envoyée');
  // La plateforme agréée ne transmet que les factures entre entreprises établies
  // en France ; une vente à un client étranger relève de l'e-reporting
  if (!row.buyer_siren) {
    throw new HttpError(
      409,
      'Cette facture est adressée à un client établi hors de France : elle ne passe pas par la plateforme agréée. Envoyez-lui directement le PDF Factur-X, et déclarez la vente en e-reporting (vente internationale).',
    );
  }

  const invoice = invoiceFromRow(row);
  const logo = await loadLogo(db, invoice.logoHash);
  const { pdf, xml } = await buildFacturXPdf(invoice, { logo });
  const result = await platform.sendInvoice({ invoice, pdf, xml });

  await db.query(
    `update invoices set platform = $2, platform_id = $3, lifecycle_code = $4, sent_at = now()
     where id = $1`,
    [id, platform.name, result.platformId, result.code],
  );
  await addEvent(db, id, result.code, 'platform', result.message);
  return {
    platformId: result.platformId,
    code: result.code,
    label: labelOf(result.code),
  };
}

// Mise à jour des statuts des factures envoyées
async function syncStatuses(db, platform) {
  const r = await db.query(
    `select id, platform_id, lifecycle_code from invoices
     where direction = 'outgoing' and platform = $1 and platform_id is not null
       and (lifecycle_code is null or lifecycle_code <> all($2::int[]))`,
    [platform.name, FINAL_STATUSES],
  );
  let updated = 0;
  for (const row of r.rows) {
    const { code, message } = await platform.getStatus(row.platform_id);
    if (code && code !== row.lifecycle_code) {
      await db.query('update invoices set lifecycle_code = $2 where id = $1', [
        row.id,
        code,
      ]);
      await addEvent(db, row.id, code, 'platform', message);
      updated += 1;
    }
  }
  return updated;
}

// Réception des factures fournisseurs
async function syncIncoming(db, platform) {
  const items = await platform.listIncoming();
  let received = 0;
  const errors = [];
  for (const item of items) {
    try {
      const parsed = parseCii(item.xml);
      const r = await db.query(
        `insert into invoices(status, direction, number, seller_siren, buyer_siren,
           total_ht, total_vat, total_ttc, data, platform, platform_id, lifecycle_code,
           issued_at, source_xml)
         values ('received', 'incoming', $1, $2, $3, $4, $5, $6, $7, $8, $9, 203, $10, $11)
         on conflict do nothing
         returning id`,
        [
          parsed.number,
          parsed.seller.siren,
          parsed.buyer.siren || '000000000',
          parsed.totalHt,
          parsed.totalVat,
          parsed.totalTtc,
          parsed,
          platform.name,
          item.platformId,
          item.receivedAt || new Date().toISOString(),
          item.xml,
        ],
      );
      if (r.rows[0]) {
        await addEvent(db, r.rows[0].id, 203, 'platform');
        received += 1;
      }
      await platform.acknowledgeIncoming(item.platformId);
    } catch (err) {
      errors.push({ platformId: item.platformId, error: err.message });
    }
  }
  return { received, errors };
}

// Statut posé par l'entreprise sur une facture fournisseur reçue
async function setIncomingStatus(db, platform, id, siren, code, message) {
  const row = await loadInvoice(db, id, siren);
  if (row.direction !== 'incoming') {
    throw new HttpError(409, 'Ce statut ne concerne que les factures reçues');
  }
  if (!BUYER_STATUSES.includes(code))
    throw new HttpError(400, 'Statut non autorisé');
  if (code === 210 && !message) {
    throw new HttpError(
      400,
      'Un motif est obligatoire pour refuser une facture',
    );
  }
  await platform.sendStatus(row.platform_id, code, message);
  await db.query('update invoices set lifecycle_code = $2 where id = $1', [
    id,
    code,
  ]);
  await addEvent(db, id, code, 'user', message);
  return { code, label: labelOf(code) };
}

// Encaissement d'une facture émise (statut obligatoire 212)
async function markPaid(db, platform, id, siren, paidAt) {
  const row = await loadInvoice(db, id, siren);
  if (row.direction !== 'outgoing' || row.status !== 'issued') {
    throw new HttpError(409, 'Seule une facture émise peut être encaissée');
  }
  if (row.paid_at) throw new HttpError(409, 'Facture déjà encaissée');
  const when = paidAt ? new Date(paidAt) : new Date();
  if (row.platform_id) {
    await platform.sendStatus(
      row.platform_id,
      212,
      `Encaissée le ${when.toISOString().slice(0, 10)}`,
    );
  }
  await db.query(
    'update invoices set paid_at = $2, lifecycle_code = 212 where id = $1',
    [id, when],
  );
  await addEvent(db, id, 212, 'user');
  return { code: 212, label: labelOf(212), paidAt: when };
}

// ===== E-reporting

async function addEReportingEntry(db, entry) {
  const vat = fromCents(
    Math.round((toCents(entry.amountHt) * entry.vatRate) / 100),
  );
  const r = await db.query(
    `insert into ereporting_entries(seller_siren, kind, operation_date, operation_category,
       vat_rate, amount_ht, amount_vat, country, description)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning *`,
    [
      entry.sellerSiren,
      entry.kind,
      entry.operationDate,
      entry.operationCategory,
      entry.vatRate,
      entry.amountHt,
      entry.amountVat ?? vat,
      entry.country || null,
      entry.description || null,
    ],
  );
  return r.rows[0];
}

// Agrège les opérations d'une période (par jour, type, catégorie et taux) et
// les transmet à la plateforme.
async function sendEReport(
  db,
  platform,
  { sellerSiren, periodStart, periodEnd },
) {
  const r = await db.query(
    `select operation_date::text as date, kind, operation_category as category,
            vat_rate::float as "vatRate",
            sum(amount_ht)::float as "amountHt", sum(amount_vat)::float as "amountVat",
            count(*)::int as count, array_agg(id) as ids
     from ereporting_entries
     where seller_siren = $1 and operation_date between $2 and $3 and report_id is null
     group by 1, 2, 3, 4 order by 1, 2, 3, 4`,
    [sellerSiren, periodStart, periodEnd],
  );
  if (r.rows.length === 0)
    throw new HttpError(409, 'Aucune opération à déclarer sur cette période');

  const ids = r.rows.flatMap((x) => x.ids.map(Number));
  const rows = r.rows.map(({ ids: _ids, ...rest }) => rest);
  const payload = {
    sellerSiren,
    period: { start: periodStart, end: periodEnd },
    transactions: rows.filter((x) => x.kind !== 'payment'),
    payments: rows.filter((x) => x.kind === 'payment'),
  };
  const sent = await platform.sendEReporting(payload);

  const client = await db.connect();
  try {
    await client.query('begin');
    const rep = await client.query(
      `insert into ereporting_reports(seller_siren, period_start, period_end, platform, platform_id, payload)
       values ($1, $2, $3, $4, $5, $6) returning *`,
      [
        sellerSiren,
        periodStart,
        periodEnd,
        platform.name,
        sent.platformId,
        payload,
      ],
    );
    await client.query(
      'update ereporting_entries set report_id = $2 where id = any($1::bigint[])',
      [ids, rep.rows[0].id],
    );
    await client.query('commit');
    return rep.rows[0];
  } catch (err) {
    await client.query('rollback').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  HttpError,
  sendInvoice,
  syncStatuses,
  syncIncoming,
  setIncomingStatus,
  markPaid,
  addEReportingEntry,
  sendEReport,
};
