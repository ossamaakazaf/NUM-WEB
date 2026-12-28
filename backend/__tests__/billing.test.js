// Abonnements Stripe sur une vraie base PostgreSQL, avec un Stripe simulé
// (les signatures de webhook sont, elles, vérifiées par la vraie bibliothèque).
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const url = process.env.TEST_DATABASE_URL;

// Stripe simulé : garde en mémoire ce qui est créé
function fakeStripe() {
  const Stripe = require('stripe');
  const real = new Stripe('sk_test_simule');
  let n = 0;
  const id = (p) => `${p}_${++n}`;
  const db = {
    products: [],
    prices: [],
    taxRates: [],
    customers: [],
    sessions: [],
    subscriptions: {},
    portalConfigs: [],
    webhooks: [],
    calls: [],
  };
  const list = (arr) => ({ data: arr, has_more: false });
  return {
    db,
    webhooks: real.webhooks,
    products: {
      create: async (p) => {
        const o = { id: id('prod'), ...p };
        db.products.push(o);
        return o;
      },
    },
    prices: {
      list: async ({ lookup_keys }) =>
        list(db.prices.filter((p) => lookup_keys.includes(p.lookup_key))),
      create: async (p) => {
        const o = { id: id('price'), ...p };
        db.prices.push(o);
        return o;
      },
    },
    taxRates: {
      list: async () => list(db.taxRates),
      create: async (p) => {
        const o = { id: id('txr'), ...p };
        db.taxRates.push(o);
        return o;
      },
    },
    customers: {
      create: async (p) => {
        const o = { id: id('cus'), taxIds: [], ...p };
        db.customers.push(o);
        return o;
      },
      update: async (cid, p) => {
        const c = db.customers.find((x) => x.id === cid);
        Object.assign(c, p);
        return c;
      },
      listTaxIds: async (cid) =>
        list(db.customers.find((x) => x.id === cid).taxIds),
      createTaxId: async (cid, p) => {
        const t = { id: id('txi'), ...p };
        db.customers.find((x) => x.id === cid).taxIds.push(t);
        return t;
      },
    },
    checkout: {
      sessions: {
        create: async (p) => {
          const o = {
            id: id('cs_test'),
            url: 'https://checkout.stripe.test/x',
            ...p,
          };
          db.sessions.push(o);
          return o;
        },
        retrieve: async (sid) => db.sessions.find((s) => s.id === sid),
      },
    },
    subscriptions: {
      retrieve: async (sid) => db.subscriptions[sid],
    },
    billingPortal: {
      configurations: {
        list: async () => list(db.portalConfigs),
        create: async (p) => {
          const o = { id: id('bpc'), ...p };
          db.portalConfigs.push(o);
          return o;
        },
      },
      sessions: {
        create: async (p) => {
          db.calls.push(['portal', p]);
          return { url: 'https://billing.stripe.test/p' };
        },
      },
    },
    webhookEndpoints: {
      list: async () => list(db.webhooks),
      create: async (p) => {
        const o = {
          id: id('we'),
          secret: `whsec_${n}secret`,
          status: 'enabled',
          ...p,
        };
        db.webhooks.push(o);
        return o;
      },
      update: async () => ({}),
      del: async (wid) => {
        db.webhooks = db.webhooks.filter((w) => w.id !== wid);
      },
    },
  };
}

describe.skipIf(!url)('abonnements Stripe', () => {
  let pool;
  let app;
  let stripe;
  let billing;
  let token;
  let memberToken;
  let otherToken;
  const viesCalls = [];
  let viesDown = false;
  const api = (t) => (method, p) =>
    request(app)[method](`/api/v1${p}`).set('Authorization', `Bearer ${t}`);

  // Abonnement simulé, au format des versions récentes de l'API (échéance sur la ligne)
  function subscription(sid, { customer, orgId, key, status, end }) {
    const price = stripe.db.prices.find((p) => p.lookup_key === key);
    stripe.db.subscriptions[sid] = {
      id: sid,
      customer,
      status,
      cancel_at_period_end: false,
      cancel_at: null,
      metadata: { organization_id: String(orgId) },
      items: { data: [{ price, current_period_end: end }] },
    };
  }

  async function sendEvent(event, secret) {
    const payload = JSON.stringify(event);
    const header = stripe.webhooks.generateTestHeaderString({
      payload,
      secret,
    });
    return request(app)
      .post('/api/v1/billing/webhook')
      .set('Content-Type', 'application/json')
      .set('Stripe-Signature', header)
      .send(payload);
  }

  beforeAll(async () => {
    const { Pool } = require('pg');
    require('../db').configurePgTypes();
    const admin = new Pool({ connectionString: url });
    await admin.query(
      'drop schema if exists nw_billing cascade; create schema nw_billing',
    );
    await admin.end();
    pool = new Pool({
      connectionString: url,
      options: '-c search_path=nw_billing',
    });
    await pool.query(
      fs.readFileSync(
        path.join(__dirname, '../../database/schema.sql'),
        'utf8',
      ),
    );
    await require('../schema-updates').applySchemaUpdates(pool);

    stripe = fakeStripe();
    const { createBilling } = require('../billing/service');
    // VIES simulé : numéros connus, ou service indisponible
    const vies = async (vat) => {
      viesCalls.push(vat);
      if (viesDown) {
        const e = new Error(
          'Le service européen de vérification des numéros de TVA (VIES) ne répond pas pour le moment. Réessayez dans quelques minutes.',
        );
        e.status = 503;
        e.expose = true;
        throw e;
      }
      return { valid: vat !== 'DE999999999' };
    };
    billing = createBilling({ stripe, getPool: () => pool, vies });
    const { createApp } = require('../app');
    const mailer = { enabled: true, send: async () => {} };
    app = createApp({ getPool: () => pool, mailer, billing });

    const r = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Ossama',
        email: 'admin@abonne.fr',
        password: 'motdepasse-solide',
        company: { name: 'Abonné SAS', siren: '732829320' },
        acceptTerms: true,
      });
    token = r.body.token;
    const inv = await api(token)('post', '/auth/invitations').send({
      email: 'membre@abonne.fr',
    });
    const acc = await request(app)
      .post('/api/v1/auth/invitations/accept')
      .send({
        token: inv.body.token,
        name: 'Léa',
        password: 'motdepasse-lea',
        acceptTerms: true,
      });
    memberToken = acc.body.token;
    const o = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Autre',
        email: 'autre@ailleurs.fr',
        password: 'motdepasse-solide',
        company: { name: 'Ailleurs SARL', siren: '443061841' },
        acceptTerms: true,
      });
    otherToken = o.body.token;
  });

  afterAll(async () => {
    if (pool) await pool.end();
  });

  it('crée le webhook une fois et garde son secret en base', async () => {
    const w1 = await billing.ensureWebhook('https://api.exemple.fr/');
    expect(w1.created).toBe(true);
    expect(w1.url).toBe('https://api.exemple.fr/api/v1/billing/webhook');
    const w2 = await billing.ensureWebhook('https://api.exemple.fr');
    expect(w2.created).toBe(false);
    expect(stripe.db.webhooks).toHaveLength(1);
    const s = await pool.query(
      "select value from app_settings where key = 'stripe_webhook_test'",
    );
    expect(JSON.parse(s.rows[0].value).id).toBe(w1.id);
  });

  it('ouvre un paiement Stripe pour l’administrateur seulement', async () => {
    const st = await api(token)('get', '/billing/status');
    expect(st.body.enabled).toBe(true);
    expect(st.body.subscription.active).toBe(false);

    const m = await api(memberToken)('post', '/billing/checkout').send({
      plan: 'pro',
      periode: 'annuel',
    });
    expect(m.status).toBe(403);

    const bad = await api(token)('post', '/billing/checkout').send({
      plan: 'premium',
      periode: 'annuel',
    });
    expect(bad.status).toBe(400);

    const r = await api(token)('post', '/billing/checkout').send({
      plan: 'pro',
      periode: 'annuel',
    });
    expect(r.status).toBe(200);
    expect(r.body.url).toMatch(/^https:\/\/checkout\.stripe\.test/);

    // Catalogue, TVA et client créés une seule fois
    expect(stripe.db.prices).toHaveLength(4);
    expect(stripe.db.products).toHaveLength(2);
    const pro = stripe.db.prices.find(
      (p) => p.lookup_key === 'numeweb_pro_annuel',
    );
    expect(pro.unit_amount).toBe(79200);
    expect(pro.tax_behavior).toBe('exclusive');
    expect(stripe.db.taxRates[0].percentage).toBe(20);
    const session = stripe.db.sessions[0];
    expect(session.line_items[0]).toEqual({
      price: pro.id,
      quantity: 1,
      tax_rates: [stripe.db.taxRates[0].id],
    });
    expect(session.customer).toBe(stripe.db.customers[0].id);
    expect(session.success_url).toContain('{CHECKOUT_SESSION_ID}');

    await api(token)('post', '/billing/checkout').send({
      plan: 'essentiel',
      periode: 'mensuel',
    });
    expect(stripe.db.customers).toHaveLength(1);
    expect(stripe.db.prices).toHaveLength(4);
  });

  it('active l’abonnement au retour du paiement', async () => {
    const session = stripe.db.sessions[0];
    const orgId = Number(session.client_reference_id);
    const end = Math.floor(Date.now() / 1000) + 365 * 86400;
    subscription('sub_1', {
      customer: session.customer,
      orgId,
      key: 'numeweb_pro_annuel',
      status: 'active',
      end,
    });
    session.subscription = 'sub_1';

    // Une autre entreprise ne peut pas s'approprier ce paiement
    const vol = await api(otherToken)('post', '/billing/sync').send({
      sessionId: session.id,
    });
    expect(vol.status).toBe(404);

    const r = await api(token)('post', '/billing/sync').send({
      sessionId: session.id,
    });
    expect(r.status).toBe(200);
    expect(r.body.subscription).toMatchObject({
      plan: 'pro',
      periode: 'annuel',
      status: 'active',
      active: true,
    });
    expect(new Date(r.body.subscription.currentPeriodEnd).getTime()).toBe(
      end * 1000,
    );

    const me = await api(token)('get', '/auth/me');
    expect(me.body.organization.subscription.plan).toBe('pro');
    const other = await api(otherToken)('get', '/auth/me');
    expect(other.body.organization.subscription.active).toBe(false);

    // Déjà abonné : pas de second paiement
    const again = await api(token)('post', '/billing/checkout').send({
      plan: 'pro',
      periode: 'mensuel',
    });
    expect(again.status).toBe(409);
  });

  it('ouvre le portail client', async () => {
    const r = await api(token)('post', '/billing/portal');
    expect(r.status).toBe(200);
    expect(r.body.url).toMatch(/billing\.stripe\.test/);
    expect(stripe.db.portalConfigs).toHaveLength(1);
    const conf = stripe.db.portalConfigs[0];
    expect(conf.features.subscription_update.products).toHaveLength(2);
    expect(conf.features.subscription_cancel.mode).toBe('at_period_end');

    const none = await api(otherToken)('post', '/billing/portal');
    expect(none.status).toBe(409);
  });

  it('suit les changements envoyés par le webhook signé', async () => {
    const secret = stripe.db.webhooks[0].secret;
    const sub = stripe.db.subscriptions.sub_1;

    const faux = await sendEvent(
      {
        id: 'evt_x',
        type: 'customer.subscription.updated',
        data: { object: { id: 'sub_1' } },
      },
      'whsec_mauvais',
    );
    expect(faux.status).toBe(400);

    // Paiement en échec : l'accès reste ouvert pendant les relances
    sub.status = 'past_due';
    let r = await sendEvent(
      {
        id: 'evt_1',
        type: 'customer.subscription.updated',
        data: { object: { id: 'sub_1' } },
      },
      secret,
    );
    expect(r.status).toBe(200);
    let me = await api(token)('get', '/auth/me');
    expect(me.body.organization.subscription).toMatchObject({
      status: 'past_due',
      active: true,
    });

    // Résiliation en fin de période, puis fin de l'abonnement
    sub.status = 'active';
    sub.cancel_at_period_end = true;
    await sendEvent(
      {
        id: 'evt_2',
        type: 'customer.subscription.updated',
        data: { object: { id: 'sub_1' } },
      },
      secret,
    );
    me = await api(token)('get', '/auth/me');
    expect(me.body.organization.subscription.cancelAtPeriodEnd).toBe(true);

    sub.status = 'canceled';
    r = await sendEvent(
      {
        id: 'evt_3',
        type: 'customer.subscription.deleted',
        data: { object: { id: 'sub_1' } },
      },
      secret,
    );
    expect(r.status).toBe(200);
    me = await api(token)('get', '/auth/me');
    expect(me.body.organization.subscription).toMatchObject({
      status: 'canceled',
      active: false,
    });
  });

  describe('TVA selon le pays de l’entreprise', () => {
    // Inscrit une entreprise et ouvre un paiement ; renvoie la session et le client Stripe
    async function payer(company, email) {
      const r = await request(app).post('/api/v1/auth/register').send({
        name: 'Test',
        email,
        password: 'motdepasse-solide',
        company,
        acceptTerms: true,
      });
      expect(r.status).toBe(201);
      const c = await api(r.body.token)('post', '/billing/checkout').send({
        plan: 'essentiel',
        periode: 'mensuel',
      });
      const session = stripe.db.sessions.at(-1);
      const customer = stripe.db.customers.find(
        (x) => x.id === session.customer,
      );
      return { res: c, session, customer, token: r.body.token };
    }

    it('France : TVA française à 20 % et mentions B2B sur les factures', async () => {
      const { res, session, customer } = await payer(
        { name: 'Paris SAS', siren: '552100554' },
        'fr@tva.fr',
      );
      expect(res.status).toBe(200);
      expect(session.line_items[0].tax_rates).toHaveLength(1);
      expect(session.metadata).toBeDefined();
      expect(session.subscription_data.metadata.tax).toBe('fr_vat');
      expect(customer.invoice_settings.footer).toMatch(/40 €/);
      expect(customer.invoice_settings.footer).not.toMatch(/Autoliquidation/);
    });

    it('UE avec n° de TVA valide : autoliquidation, sans TVA française', async () => {
      const {
        res,
        session,
        customer,
        token: t,
      } = await payer(
        {
          name: 'Gand BV',
          country: 'BE',
          registrationNumber: '0987654321',
          vatNumber: 'BE0987654321',
        },
        'be@tva.be',
      );
      expect(res.status).toBe(200);
      expect(session.line_items[0].tax_rates).toBeUndefined();
      expect(session.subscription_data.metadata.tax).toBe('reverse_charge');
      expect(customer.invoice_settings.footer).toMatch(
        /Autoliquidation.*BE0987654321/,
      );
      expect(customer.taxIds).toEqual([
        expect.objectContaining({ type: 'eu_vat', value: 'BE0987654321' }),
      ]);
      expect(viesCalls).toEqual(['BE0987654321']);
      // Vérification gardée 30 jours : pas de nouvel appel à VIES
      await api(t)('post', '/billing/checkout').send({
        plan: 'pro',
        periode: 'mensuel',
      });
      expect(viesCalls).toHaveLength(1);
      expect(customer.taxIds).toHaveLength(1);
    });

    it('UE avec un n° de TVA refusé par VIES : TVA française à 20 %', async () => {
      const { session } = await payer(
        {
          name: 'Köln GmbH',
          country: 'DE',
          registrationNumber: 'HRB 999',
          vatNumber: 'DE999999999',
        },
        'de@tva.de',
      );
      expect(session.line_items[0].tax_rates).toHaveLength(1);
      expect(session.subscription_data.metadata.tax).toBe('eu_no_vat');
    });

    it('hors UE : TVA non applicable (CGI art. 259-1)', async () => {
      const { session, customer } = await payer(
        {
          name: 'Genève SA',
          country: 'CH',
          registrationNumber: 'CHE-123.456.789',
        },
        'ch@tva.ch',
      );
      expect(session.line_items[0].tax_rates).toBeUndefined();
      expect(customer.invoice_settings.footer).toMatch(/259-1/);
      expect(session.locale).toBe('auto');
    });

    it('VIES indisponible : pas de paiement, avec une phrase claire', async () => {
      viesDown = true;
      const { res } = await payer(
        {
          name: 'Lyon-Milan Srl',
          country: 'IT',
          registrationNumber: 'MI-123',
          vatNumber: 'IT12345678901',
        },
        'it@tva.it',
      );
      viesDown = false;
      expect(res.status).toBe(503);
      expect(res.body.error).toMatch(/VIES/);
    });

    it('Stripe Tax activé : la taxe est calculée par Stripe', async () => {
      const { createBilling } = require('../billing/service');
      const avecTax = createBilling({
        stripe: {
          ...stripe,
          tax: { settings: { retrieve: async () => ({ status: 'active' }) } },
        },
        getPool: () => pool,
        vies: async () => ({ valid: true }),
      });
      const org = (
        await pool.query(
          "select * from organizations where siren = '552100554'",
        )
      ).rows[0];
      await avecTax.createCheckout({
        organization: { ...org, id: Number(org.id) },
        user: { email: 'fr@tva.fr' },
        plan: 'pro',
        periode: 'annuel',
      });
      const session = stripe.db.sessions.at(-1);
      expect(session.automatic_tax).toEqual({ enabled: true });
      expect(session.line_items[0].tax_rates).toBeUndefined();
      expect(session.subscription_data.metadata.tax).toBe('stripe_tax');
    });
  });

  it('refuse les paiements quand Stripe n’est pas configuré', async () => {
    const { createApp } = require('../app');
    const sans = createApp({ getPool: () => pool, mailer: { enabled: false } });
    const st = await request(sans)
      .get('/api/v1/billing/status')
      .set('Authorization', `Bearer ${token}`);
    expect(st.body.enabled).toBe(false);
    const r = await request(sans)
      .post('/api/v1/billing/checkout')
      .set('Authorization', `Bearer ${token}`)
      .send({ plan: 'pro', periode: 'mensuel' });
    expect(r.status).toBe(503);
  });
});
