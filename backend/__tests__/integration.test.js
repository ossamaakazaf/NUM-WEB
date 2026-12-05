// Parcours complet sur une vraie base PostgreSQL.
// Lancé seulement si TEST_DATABASE_URL est défini (c'est le cas dans la CI).
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)(
  'intégration PostgreSQL : facturation électronique',
  () => {
    const KEY = 'cle-integration';
    let pool;
    let app;
    const api = (method, p) =>
      request(app)[method](`/api/v1${p}`).set('x-api-key', KEY);

    beforeAll(async () => {
      const { Pool } = require('pg');
      require('../db').configurePgTypes();
      process.env.INVOICING_API_KEY = KEY;
      process.env.EINVOICING_PLATFORM = 'sandbox';
      const admin = new Pool({ connectionString: url });
      await admin.query(
        'drop schema if exists nw_test cascade; create schema nw_test',
      );
      await admin.end();
      pool = new Pool({
        connectionString: url,
        options: '-c search_path=nw_test',
      });
      const schema = fs.readFileSync(
        path.join(__dirname, '../../database/schema.sql'),
        'utf8',
      );
      await pool.query(schema);
      await pool.query(schema); // idempotent
      const { createApp } = require('../app');
      app = createApp({ getPool: () => pool });
    });

    afterAll(async () => {
      if (pool) await pool.end();
      delete process.env.INVOICING_API_KEY;
    });

    const address = {
      line1: '1 rue de la Paix',
      postalCode: '75002',
      city: 'Paris',
    };
    const draft = {
      seller: { name: 'NUMÉWEB SAS', siren: '732829320', address },
      buyer: { name: 'Client SARL', siren: '552100554', address },
      operationCategory: 'services',
      issueDate: '2026-12-05',
      dueDate: '2027-01-04',
      lines: [
        { description: 'Conseil', quantity: 2, unitPrice: 450, vatRate: 20 },
      ],
      paymentTerms: { latePenaltyRate: 12.15 },
    };

    it('crée, émet, numérote sans trou, envoie, suit et encaisse une facture', async () => {
      const a = await api('post', '/invoices').send(draft);
      const b = await api('post', '/invoices').send(draft);
      expect(a.status).toBe(201);
      const [ia, ib] = await Promise.all([
        api('post', `/invoices/${a.body.invoice.id}/issue`),
        api('post', `/invoices/${b.body.invoice.id}/issue`),
      ]);
      expect([ia.body.invoice.number, ib.body.invoice.number].sort()).toEqual([
        'F-2026-00001',
        'F-2026-00002',
      ]);
      const id = a.body.invoice.id;

      const pdf = await api('get', `/invoices/${id}/facturx.pdf`);
      expect(pdf.status).toBe(200);
      expect(pdf.headers['content-type']).toContain('application/pdf');

      const sent = await api('post', `/invoices/${id}/send`);
      expect(sent.body.code).toBe(200);
      expect((await api('post', `/invoices/${id}/send`)).status).toBe(409);

      await api('post', '/platform/sync');
      const paid = await api('post', `/invoices/${id}/paid`).send({});
      expect(paid.body.code).toBe(212);

      const events = await api('get', `/invoices/${id}/events`);
      expect(events.body.items.map((e) => e.code)).toEqual([200, 201, 212]);
    });

    it('reçoit une facture fournisseur et pose un statut', async () => {
      const { computeInvoice } = require('../invoicing/compute');
      const { buildCiiXml } = require('../invoicing/cii');
      const supplier = {
        ...draft,
        seller: {
          ...draft.seller,
          name: 'Fournisseur SAS',
          siren: '552100554',
        },
        buyer: { ...draft.buyer, name: 'NUMÉWEB SAS', siren: '732829320' },
        number: 'FOURN-1',
      };
      const xml = buildCiiXml({
        ...supplier,
        ...computeInvoice(supplier.lines),
      });
      await api('post', '/platform/sandbox/incoming').send({ xml });
      const sync = await api('post', '/platform/sync');
      expect(sync.body.received).toBe(1);

      const list = await api('get', '/invoices?direction=incoming');
      const inv = list.body.items[0];
      expect(inv.number).toBe('FOURN-1');
      expect(inv.totalTtc).toBe(1080);
      expect(inv.lifecycleCode).toBe(203);

      expect(
        (await api('post', `/invoices/${inv.id}/status`).send({ code: 210 }))
          .status,
      ).toBe(400);
      const ok = await api('post', `/invoices/${inv.id}/status`).send({
        code: 205,
      });
      expect(ok.body.label).toBe('Approuvée');
      const x = await api('get', `/invoices/${inv.id}/cii.xml`);
      expect(x.text).toContain('FOURN-1');
    });

    it('agrège et transmet l’e-reporting une seule fois par opération', async () => {
      const entry = {
        sellerSiren: '732829320',
        kind: 'b2c_sale',
        operationDate: '2026-12-03',
        operationCategory: 'biens',
        vatRate: 20,
      };
      await api('post', '/ereporting/entries').send({
        ...entry,
        amountHt: 100,
      });
      await api('post', '/ereporting/entries').send({
        ...entry,
        amountHt: 50.5,
      });
      const period = {
        sellerSiren: '732829320',
        periodStart: '2026-12-01',
        periodEnd: '2026-12-10',
      };
      const rep = await api('post', '/ereporting/reports').send(period);
      expect(rep.status).toBe(201);
      expect(rep.body.report.period_start).toBe('2026-12-01');
      expect(rep.body.report.payload.transactions).toEqual([
        expect.objectContaining({ amountHt: 150.5, amountVat: 30.1, count: 2 }),
      ]);
      expect(
        (await api('post', '/ereporting/reports').send(period)).status,
      ).toBe(409);
    });
  },
);
