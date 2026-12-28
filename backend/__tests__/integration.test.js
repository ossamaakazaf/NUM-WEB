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
    let pool;
    let app;
    let token; // session de l'administrateur de NUMEWEB SAS
    // Service d'e-mail simulé : garde les messages envoyés
    const sent = [];
    const mailer = {
      enabled: true,
      send: async (m) => {
        sent.push(m);
      },
    };
    const lastLink = () =>
      /https?:\/\/\S+jeton=([A-Za-z0-9_-]+)/.exec(sent.at(-1).text);
    const as = (t) => (method, p) =>
      request(app)[method](`/api/v1${p}`).set('Authorization', `Bearer ${t}`);
    const api = (method, p) => as(token)(method, p);
    const register = (body) =>
      request(app)
        .post('/api/v1/auth/register')
        .send({ acceptTerms: true, ...body });
    const login = (email, password) =>
      request(app).post('/api/v1/auth/login').send({ email, password });

    beforeAll(async () => {
      const { Pool } = require('pg');
      require('../db').configurePgTypes();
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
      app = createApp({ getPool: () => pool, mailer });

      const r = await register({
        name: 'Ossama',
        email: 'Admin@NumeWeb.fr',
        password: 'motdepasse-solide',
        company: { name: 'NUMEWEB SAS', siren: '732 829 320' },
      });
      expect(r.status).toBe(201);
      expect(r.body.user.role).toBe('owner');
      expect(r.body.organization.seller.siren).toBe('732829320');
      token = r.body.token;
    });

    afterAll(async () => {
      if (pool) await pool.end();
    });

    const address = {
      line1: '1 rue de la Paix',
      postalCode: '75002',
      city: 'Paris',
    };
    const draft = {
      seller: { name: 'NUMEWEB SAS', siren: '732829320', address },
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

    it('facture un client belge : autoliquidation, PDF, pas d’envoi à la plateforme', async () => {
      const be = {
        ...draft,
        buyer: {
          name: 'Gand BV',
          vatNumber: 'BE0987654321',
          address: {
            line1: 'Korenmarkt 1',
            postalCode: '9000',
            city: 'Gent',
            country: 'BE',
          },
        },
        vatRegime: 'autoliquidation',
        issueDate: '2026-11-05',
        lines: draft.lines.map((l) => ({ ...l, vatRate: 0 })),
        vatExemptionReason: undefined,
      };
      const d = await api('post', '/invoices').send(be);
      expect(d.status).toBe(201);
      expect(d.body.invoice.totalVat).toBe(0);
      const id = d.body.invoice.id;
      expect((await api('post', `/invoices/${id}/issue`)).status).toBe(200);
      const xml = await api('get', `/invoices/${id}/cii.xml`);
      expect(xml.text).toContain('<ram:CategoryCode>AE</ram:CategoryCode>');
      expect((await api('get', `/invoices/${id}/facturx.pdf`)).status).toBe(
        200,
      );
      const sent = await api('post', `/invoices/${id}/send`);
      expect(sent.status).toBe(409);
      expect(sent.body.error).toMatch(/e-reporting/);
      // Déclarée automatiquement en e-reporting comme opération internationale
      const entries = await api('get', '/ereporting/entries');
      expect(entries.body.items).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            kind: 'international_sale',
            country: 'BE',
            amount_ht: expect.stringMatching(/^\d/),
          }),
        ]),
      );
    });

    it('enregistre le logo, l’affiche sur l’aperçu et le fige à l’émission', async () => {
      // Mise à jour du schéma au démarrage : rejouable sans effet
      const { applySchemaUpdates } = require('../schema-updates');
      await applySchemaUpdates(pool);

      const png =
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
      const refus = await api('put', '/auth/organization/logo').send({
        image: 'data:text/plain;base64,aGVsbG8gbGUgbW9uZGU=',
      });
      expect(refus.status).toBe(400);

      const up = await api('put', '/auth/organization/logo').send({
        image: png,
      });
      expect(up.status).toBe(200);
      const hash = up.body.organization.logo;
      expect(hash).toMatch(/^[0-9a-f]{64}$/);
      expect((await api('get', '/auth/me')).body.organization.logo).toBe(hash);
      const img = await api('get', '/auth/organization/logo');
      expect(img.status).toBe(200);
      expect(img.headers['content-type']).toContain('image/png');

      // Aperçu avant enregistrement, puis aperçu du brouillon
      const apercu = await api('post', '/invoices/preview.pdf').send(draft);
      expect(apercu.status).toBe(200);
      expect(apercu.headers['content-type']).toContain('application/pdf');
      const d = await api('post', '/invoices').send(draft);
      const id = d.body.invoice.id;
      expect(d.body.invoice.logoHash).toBe(hash);
      expect((await api('get', `/invoices/${id}/preview.pdf`)).status).toBe(
        200,
      );

      // À l'émission, le logo est figé sur la facture ; plus d'aperçu ensuite
      const emise = await api('post', `/invoices/${id}/issue`);
      expect(emise.body.invoice.logoHash).toBe(hash);
      expect((await api('get', `/invoices/${id}/preview.pdf`)).status).toBe(
        409,
      );

      // Retirer le logo de l'entreprise ne change pas la facture émise
      const del = await api('delete', '/auth/organization/logo');
      expect(del.body.organization.logo).toBeNull();
      expect((await api('get', '/auth/organization/logo')).status).toBe(404);
      expect((await api('get', `/invoices/${id}`)).body.invoice.logoHash).toBe(
        hash,
      );
      const pdf = await api('get', `/invoices/${id}/facturx.pdf`);
      expect(pdf.status).toBe(200);
    });

    it('résume l’activité pour le tableau de bord', async () => {
      const r = await api('get', '/invoices/summary');
      expect(r.status).toBe(200);
      expect(r.body.parMois).toHaveLength(6);
      expect(r.body.caAnnee).toBeGreaterThan(0);
      expect(r.body.aEncaisser.nombre).toBeGreaterThan(0);
      expect(r.body.recentes.length).toBeLessThanOrEqual(5);
      // Une autre entreprise ne voit rien de ces chiffres
      const autre = await register({
        name: 'Autre',
        email: 'autre-tdb@exemple.fr',
        password: 'motdepasse-solide',
        company: { name: 'Autre SAS', siren: '443061841' },
      });
      const vide = await as(autre.body.token)('get', '/invoices/summary');
      expect(vide.body.caAnnee).toBe(0);
      expect(vide.body.recentes).toHaveLength(0);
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
        buyer: { ...draft.buyer, name: 'NUMEWEB SAS', siren: '732829320' },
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

    it('refuse un second compte pour le même SIREN ou le même e-mail', async () => {
      const memeSiren = await register({
        name: 'Autre',
        email: 'autre@numeweb.fr',
        password: 'motdepasse-solide',
        company: { name: 'NUMEWEB', siren: '732829320' },
      });
      expect(memeSiren.status).toBe(409);
      const memeEmail = await register({
        name: 'Autre',
        email: 'admin@numeweb.fr',
        password: 'motdepasse-solide',
        company: { name: 'Client SARL', siren: '552100554' },
      });
      expect(memeEmail.status).toBe(409);
      const court = await register({
        name: 'Autre',
        email: 'x@client.fr',
        password: 'court',
        company: { name: 'Client SARL', siren: '552100554' },
      });
      expect(court.status).toBe(400);
      // Sans acceptation des conditions générales : refusé, avec une phrase claire
      const sansConditions = await register({
        name: 'Autre',
        email: 'x@client.fr',
        password: 'motdepasse-solide',
        company: { name: 'Client SARL', siren: '552100554' },
        acceptTerms: false,
      });
      expect(sansConditions.status).toBe(400);
      expect(sansConditions.body.error).toMatch(/conditions générales/);
    });

    it('supprime un compte : membre seul, ou entreprise entière par son administrateur', async () => {
      const r = await register({
        name: 'Zoé',
        email: 'zoe@efface.fr',
        password: 'motdepasse-solide',
        company: { name: 'Efface SARL', siren: '542051180' },
      });
      expect(r.status).toBe(201);
      const zoe = as(r.body.token);
      const inv = await zoe('post', '/auth/invitations').send({
        email: 'max@efface.fr',
      });
      const max = await request(app)
        .post('/api/v1/auth/invitations/accept')
        .send({
          token: inv.body.token,
          name: 'Max',
          password: 'motdepasse-max1',
          acceptTerms: true,
        });
      // Mauvais mot de passe : refusé
      expect(
        (
          await as(max.body.token)('post', '/auth/me/delete').send({
            password: 'pas-le-bon',
          })
        ).status,
      ).toBe(400);
      // Un membre supprime son seul compte
      const del = await as(max.body.token)('post', '/auth/me/delete').send({
        password: 'motdepasse-max1',
      });
      expect(del.body.deleted).toBe('user');
      expect((await login('max@efface.fr', 'motdepasse-max1')).status).toBe(
        401,
      );
      // Abonnement qui se renouvelle : l'administrateur doit d'abord résilier
      await pool.query(
        "update organizations set subscription_status = 'active' where siren = '542051180'",
      );
      expect(
        (
          await zoe('post', '/auth/me/delete').send({
            password: 'motdepasse-solide',
          })
        ).status,
      ).toBe(409);
      await pool.query(
        "update organizations set cancel_at_period_end = true where siren = '542051180'",
      );
      const tout = await zoe('post', '/auth/me/delete').send({
        password: 'motdepasse-solide',
      });
      expect(tout.body.deleted).toBe('organization');
      const reste = await pool.query(
        "select count(*)::int as n from organizations where siren = '542051180'",
      );
      expect(reste.rows[0].n).toBe(0);
      expect((await login('zoe@efface.fr', 'motdepasse-solide')).status).toBe(
        401,
      );
    });

    it('inscrit une entreprise hors de France avec son numéro local et sa TVA', async () => {
      const be = await register({
        name: 'Lotte',
        email: 'lotte@bruxelles.be',
        password: 'motdepasse-solide',
        company: {
          name: 'Bruxelles SRL',
          country: 'BE',
          registrationNumber: '0123.456.789',
          vatNumber: 'be 0123 456 789',
        },
      });
      expect(be.status).toBe(201);
      expect(be.body.organization).toMatchObject({
        siren: null,
        country: 'BE',
        eu: true,
        registrationNumber: '0123.456.789',
        vatNumber: 'BE0123456789',
        features: { einvoicing: false },
      });
      const lotte = as(be.body.token);
      expect((await lotte('get', '/auth/me')).body.organization.country).toBe(
        'BE',
      );
      // Même pays et même numéro : un seul compte
      const double = await register({
        name: 'Autre',
        email: 'autre@bruxelles.be',
        password: 'motdepasse-solide',
        company: {
          name: 'Bruxelles bis',
          country: 'BE',
          registrationNumber: '0123.456.789',
        },
      });
      expect(double.status).toBe(409);
      // N° de TVA au mauvais format pour le pays
      const tva = await register({
        name: 'Hans',
        email: 'hans@berlin.de',
        password: 'motdepasse-solide',
        company: {
          name: 'Berlin GmbH',
          country: 'DE',
          registrationNumber: 'HRB 12345',
          vatNumber: 'DE12',
        },
      });
      expect(tva.status).toBe(400);
      expect(tva.body.error).toMatch(/format attendu pour ce pays/);
      // Numéro local obligatoire hors de France
      const sansNumero = await register({
        name: 'Hans',
        email: 'hans@berlin.de',
        password: 'motdepasse-solide',
        company: { name: 'Berlin GmbH', country: 'DE' },
      });
      expect(sansNumero.status).toBe(400);
      expect(sansNumero.body.error).toMatch(/numéro d’immatriculation/);
      // Hors UE, sans TVA : accepté
      const ca = await register({
        name: 'Émile',
        email: 'emile@montreal.ca',
        password: 'motdepasse-solide',
        company: {
          name: 'Montréal inc.',
          country: 'CA',
          registrationNumber: '1234567890',
        },
      });
      expect(ca.status).toBe(201);
      expect(ca.body.organization.eu).toBe(false);
      // La facturation électronique française leur est fermée, avec une phrase claire
      const factures = await lotte('get', '/invoices');
      expect(factures.status).toBe(403);
      expect(factures.body.error).toMatch(/établies en France/);
      expect((await lotte('get', '/ereporting/entries')).status).toBe(403);
    });

    it('enregistre la version et la date des conditions acceptées', async () => {
      const r = await pool.query(
        "select terms_version, terms_accepted_at from users where email = 'admin@numeweb.fr'",
      );
      expect(r.rows[0].terms_version).toBe(
        require('../accounts/legal').TERMS_VERSION,
      );
      expect(r.rows[0].terms_accepted_at).toBeInstanceOf(Date);
    });

    it('connecte, renvoie le profil et déconnecte', async () => {
      expect((await login('admin@numeweb.fr', 'mauvais-mdp')).status).toBe(401);
      expect((await login('inconnu@numeweb.fr', 'mauvais-mdp')).status).toBe(
        401,
      );
      const ok = await login('ADMIN@numeweb.fr', 'motdepasse-solide');
      expect(ok.status).toBe(200);
      const t = ok.body.token;
      const me = await as(t)('get', '/auth/me');
      expect(me.body.user.email).toBe('admin@numeweb.fr');
      expect(me.body.organization.name).toBe('NUMEWEB SAS');
      await as(t)('post', '/auth/logout');
      expect((await as(t)('get', '/auth/me')).status).toBe(401);
      expect((await as(token)('get', '/auth/me')).status).toBe(200);
    });

    it('cloisonne les factures et l’e-reporting entre entreprises', async () => {
      const r = await register({
        name: 'Cliente',
        email: 'compta@client.fr',
        password: 'motdepasse-client',
        company: { name: 'Client SARL', siren: '552100554' },
      });
      expect(r.status).toBe(201);
      const client = as(r.body.token);

      const mine = await api('get', '/invoices');
      expect(mine.body.items.length).toBeGreaterThan(0);
      const id = mine.body.items.find((i) => i.direction === 'outgoing').id;

      // Ni les factures émises par NUMEWEB, ni la facture que celle-ci a reçue
      const list = await client('get', '/invoices');
      expect(list.body.items).toEqual([]);
      expect((await client('get', `/invoices/${id}`)).status).toBe(404);
      expect(
        (await client('get', `/invoices/${id}/events`)).body.items,
      ).toEqual([]);
      expect(
        (await client('post', `/invoices/${id}/paid`).send({})).status,
      ).toBe(404);
      expect((await client('get', `/invoices/${id}/facturx.pdf`)).status).toBe(
        404,
      );
      // Pas de facture au nom d'une autre entreprise
      expect((await client('post', '/invoices').send(draft)).status).toBe(403);
      expect((await client('get', '/ereporting/entries')).body.items).toEqual(
        [],
      );
      expect(
        (
          await client('post', '/ereporting/entries').send({
            sellerSiren: '732829320',
            kind: 'b2c_sale',
            operationDate: '2026-12-03',
            operationCategory: 'biens',
            vatRate: 20,
            amountHt: 10,
          })
        ).status,
      ).toBe(403);
    });

    it('invite un collaborateur, puis le retire', async () => {
      const inv = await api('post', '/auth/invitations').send({
        email: 'Equipe@NumeWeb.fr',
      });
      expect(inv.status).toBe(201);
      const info = await request(app).get(
        `/api/v1/auth/invitations/token/${inv.body.token}`,
      );
      expect(info.body.invitation).toEqual({
        email: 'equipe@numeweb.fr',
        organizationName: 'NUMEWEB SAS',
      });

      const accepted = await request(app)
        .post('/api/v1/auth/invitations/accept')
        .send({
          token: inv.body.token,
          name: 'Léa',
          password: 'motdepasse-lea',
          acceptTerms: true,
        });
      expect(accepted.status).toBe(201);
      expect(accepted.body.user.role).toBe('member');
      // Lien à usage unique
      expect(
        (
          await request(app).post('/api/v1/auth/invitations/accept').send({
            token: inv.body.token,
            name: 'X',
            password: 'motdepasse-x1',
            acceptTerms: true,
          })
        ).status,
      ).toBe(404);

      const lea = as(accepted.body.token);
      expect((await lea('get', '/invoices')).body.items.length).toBeGreaterThan(
        0,
      );
      expect(
        (await lea('put', '/auth/organization').send({ name: 'Piratage' }))
          .status,
      ).toBe(403);
      expect(
        (await lea('post', '/auth/invitations').send({ email: 'a@b.fr' }))
          .status,
      ).toBe(403);

      const members = await api('get', '/auth/members');
      expect(members.body.items.map((m) => m.email)).toEqual([
        'admin@numeweb.fr',
        'equipe@numeweb.fr',
      ]);
      const leaId = accepted.body.user.id;
      expect((await api('delete', `/auth/members/${leaId}`)).status).toBe(200);
      expect((await lea('get', '/invoices')).status).toBe(401);
    });

    it('met à jour la fiche entreprise et change le mot de passe', async () => {
      const profile = {
        name: 'NUMEWEB SAS',
        siret: '73282932000074',
        vatNumber: null,
        address,
        email: 'contact@numeweb.fr',
        legalForm: 'SAS',
        shareCapital: 1000,
        rcs: 'RCS Paris',
      };
      const bad = await api('put', '/auth/organization').send({
        ...profile,
        siret: '55210055400013',
      });
      expect(bad.status).toBe(400);
      const ok = await api('put', '/auth/organization').send(profile);
      expect(ok.status).toBe(200);
      expect(ok.body.organization.seller).toMatchObject({
        siren: '732829320',
        legalForm: 'SAS',
      });

      const other = await login('admin@numeweb.fr', 'motdepasse-solide');
      expect(
        (
          await api('put', '/auth/password').send({
            currentPassword: 'faux-mot-de-passe',
            newPassword: 'nouveau-motdepasse',
          })
        ).status,
      ).toBe(400);
      const changed = await api('put', '/auth/password').send({
        currentPassword: 'motdepasse-solide',
        newPassword: 'nouveau-motdepasse',
      });
      expect(changed.status).toBe(200);
      // Les autres sessions sont fermées, la session courante reste valide
      expect((await as(other.body.token)('get', '/auth/me')).status).toBe(401);
      expect((await api('get', '/auth/me')).status).toBe(200);
      expect(
        (await login('admin@numeweb.fr', 'nouveau-motdepasse')).status,
      ).toBe(200);
    });

    it('envoie l’invitation par e-mail', async () => {
      const inv = await api('post', '/auth/invitations').send({
        email: 'compta@numeweb.fr',
      });
      expect(inv.body.emailSent).toBe(true);
      expect(sent.at(-1).to).toBe('compta@numeweb.fr');
      expect(sent.at(-1).subject).toContain('NUMEWEB SAS');
      expect(lastLink()[1]).toBe(inv.body.token);
    });

    it('réinitialise un mot de passe oublié par e-mail', async () => {
      const forgot = (email) =>
        request(app).post('/api/v1/auth/password/forgot').send({ email });
      const before = sent.length;
      // Adresse inconnue : même réponse, aucun e-mail
      expect((await forgot('personne@nulle-part.fr')).status).toBe(200);
      expect(sent.length).toBe(before);

      const other = await login('admin@numeweb.fr', 'nouveau-motdepasse');
      expect((await forgot('Admin@NumeWeb.fr')).status).toBe(200);
      expect(sent.at(-1).to).toBe('admin@numeweb.fr');
      const [url, jeton] = lastLink();
      expect(url).toContain('/reinitialiser?jeton=');

      const reset = (t, password) =>
        request(app)
          .post('/api/v1/auth/password/reset')
          .send({ token: t, password });
      expect((await reset('jeton-bidon', 'mot-de-passe-neuf')).status).toBe(
        400,
      );
      const ok = await reset(jeton, 'mot-de-passe-neuf');
      expect(ok.status).toBe(200);
      expect(ok.body.user.email).toBe('admin@numeweb.fr');
      // Usage unique, anciennes sessions fermées, nouveau mot de passe actif
      expect((await reset(jeton, 'encore-un-autre')).status).toBe(400);
      expect((await as(other.body.token)('get', '/auth/me')).status).toBe(401);
      expect(
        (await login('admin@numeweb.fr', 'nouveau-motdepasse')).status,
      ).toBe(401);
      expect(
        (await login('admin@numeweb.fr', 'mot-de-passe-neuf')).status,
      ).toBe(200);
      token = ok.body.token;
    });
  },
);
