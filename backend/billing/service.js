// Abonnements payés en ligne avec Stripe.
//
// Seule variable obligatoire : STRIPE_SECRET_KEY. Le reste se met en place tout
// seul au premier besoin :
// - les produits et prix (Essentiel, Pro ; mensuel, annuel) avec un « lookup_key »,
// - le taux de TVA française à 20 %, appliqué selon le pays du client (billing/tax.js),
//   sauf si Stripe Tax est activé sur le compte : il calcule alors la taxe lui-même,
// - la configuration du portail client (moyen de paiement, factures, résiliation),
// - le webhook vers ce serveur (adresse RENDER_EXTERNAL_URL ou BACKEND_URL), dont
//   le secret est gardé en base. STRIPE_WEBHOOK_SECRET reste possible pour un
//   webhook créé à la main.

const {
  PLANS,
  INTERVALS,
  lookupKey,
  parseLookupKey,
  ACTIVE_STATUSES,
} = require('./plans');
const { taxTreatment, invoiceFooter } = require('./tax');
const { checkVatNumber } = require('./vies');
const { isEU } = require('../accounts/countries');

// Nouvelle vérification VIES d'un n° de TVA au-delà de ce délai
const VAT_CHECK_DAYS = 30;

const WEBHOOK_PATH = '/api/v1/billing/webhook';
const WEBHOOK_EVENTS = [
  'checkout.session.completed',
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
];

const appUrl = () =>
  (process.env.APP_URL || 'http://localhost:3000').replace(/\/+$/, '');

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  err.expose = true; // message rédigé pour le visiteur
  return err;
}

const toDate = (s) => (s ? new Date(s * 1000) : null);

// Résumé de l'abonnement d'une entreprise, tel que le voit l'application
function subscriptionOf(org) {
  const status = org.subscription_status || null;
  return {
    plan: org.plan || null,
    periode: org.plan_periode || null,
    status,
    active: ACTIVE_STATUSES.includes(status),
    currentPeriodEnd: org.current_period_end || null,
    cancelAtPeriodEnd: Boolean(org.cancel_at_period_end),
  };
}

function createBilling({ stripe, getPool, vies = checkVatNumber }) {
  const enabled = Boolean(stripe);
  const mode = () =>
    /_live_/.test(process.env.STRIPE_SECRET_KEY || '') ? 'live' : 'test';
  const cache = {};

  function ensureEnabled() {
    if (!enabled) {
      throw httpError(
        503,
        'Le paiement en ligne n’est pas encore activé. Écrivez-nous à contact@numeweb.com.',
      );
    }
  }

  // ===== Réglages gardés en base (secret du webhook)
  async function getSetting(key) {
    const r = await getPool().query(
      'select value from app_settings where key = $1',
      [key],
    );
    return r.rows[0]?.value ?? null;
  }
  async function setSetting(key, value) {
    await getPool().query(
      `insert into app_settings(key, value) values ($1, $2)
       on conflict (key) do update set value = excluded.value, updated_at = now()`,
      [key, value],
    );
  }

  // ===== Catalogue : un produit par offre, un prix par période
  async function catalog() {
    if (cache.catalog) return cache.catalog;
    const keys = [];
    for (const plan of Object.keys(PLANS))
      for (const periode of Object.keys(INTERVALS))
        keys.push(lookupKey(plan, periode));

    const found = await stripe.prices.list({
      lookup_keys: keys,
      active: true,
      limit: 100,
    });
    const prices = {};
    const products = {};
    for (const p of found.data) {
      prices[p.lookup_key] = p.id;
      const parsed = parseLookupKey(p.lookup_key);
      if (parsed) products[parsed.plan] = p.product?.id || p.product;
    }

    for (const [plan, def] of Object.entries(PLANS)) {
      for (const [periode, interval] of Object.entries(INTERVALS)) {
        const key = lookupKey(plan, periode);
        if (prices[key]) continue;
        if (!products[plan]) {
          const product = await stripe.products.create({
            name: `NUMEWEB ${def.nom}`,
            description: def.description,
            metadata: { numeweb_plan: plan },
          });
          products[plan] = product.id;
        }
        const price = await stripe.prices.create({
          product: products[plan],
          currency: 'eur',
          unit_amount: def.prix[periode],
          recurring: { interval },
          tax_behavior: 'exclusive',
          lookup_key: key,
          nickname: `${def.nom} ${periode}`,
          metadata: { numeweb_plan: plan, numeweb_periode: periode },
        });
        prices[key] = price.id;
      }
    }
    cache.catalog = { prices, products };
    return cache.catalog;
  }

  // ===== TVA française à 20 %, ajoutée aux prix HT
  async function taxRate() {
    if (process.env.STRIPE_TAX_RATE_ID) return process.env.STRIPE_TAX_RATE_ID;
    if (cache.taxRate) return cache.taxRate;
    const list = await stripe.taxRates.list({ active: true, limit: 100 });
    let rate = list.data.find((t) => t.metadata?.numeweb === 'tva20');
    if (!rate) {
      rate = await stripe.taxRates.create({
        display_name: 'TVA',
        description: 'TVA française 20 %',
        percentage: 20,
        inclusive: false,
        country: 'FR',
        jurisdiction: 'FR',
        metadata: { numeweb: 'tva20' },
      });
    }
    cache.taxRate = rate.id;
    return rate.id;
  }

  // ===== Stripe Tax : activé sur le compte Stripe ? (STRIPE_TAX=off pour l'ignorer)
  async function stripeTaxActive() {
    if (process.env.STRIPE_TAX === 'off') return false;
    if (cache.stripeTax !== undefined) return cache.stripeTax;
    try {
      const settings = await stripe.tax?.settings?.retrieve?.();
      cache.stripeTax = settings?.status === 'active';
    } catch {
      cache.stripeTax = false;
    }
    return cache.stripeTax;
  }

  // ===== Traitement fiscal de l'entreprise : son n° de TVA est vérifié sur VIES
  // (dans l'UE, hors France), au plus tous les 30 jours ou quand il change
  async function treatmentFor(org) {
    const country = org.country || 'FR';
    const vatNumber = org.vat_number || null;
    let vatValid = org.vat_valid;
    if (country !== 'FR' && isEU(country) && vatNumber) {
      const stale =
        !org.vat_checked_at ||
        Date.now() - new Date(org.vat_checked_at).getTime() >
          VAT_CHECK_DAYS * 86400_000;
      if (stale || vatValid == null) {
        ({ valid: vatValid } = await vies(vatNumber));
        await getPool().query(
          'update organizations set vat_valid = $2, vat_checked_at = now() where id = $1',
          [org.id, vatValid],
        );
      }
    }
    return taxTreatment({ country, vatNumber, vatValid });
  }

  // ===== Portail client : moyen de paiement, factures, changement d'offre, résiliation
  async function portalConfiguration() {
    if (cache.portal) return cache.portal;
    const list = await stripe.billingPortal.configurations.list({
      active: true,
      limit: 100,
    });
    let conf = list.data.find((c) => c.metadata?.numeweb === 'portail');
    if (!conf) {
      const { prices, products } = await catalog();
      conf = await stripe.billingPortal.configurations.create({
        business_profile: { headline: 'NUMEWEB : votre abonnement' },
        default_return_url: `${appUrl()}/compte`,
        features: {
          customer_update: {
            enabled: true,
            allowed_updates: ['name', 'email', 'address', 'tax_id'],
          },
          invoice_history: { enabled: true },
          payment_method_update: { enabled: true },
          subscription_cancel: {
            enabled: true,
            mode: 'at_period_end',
          },
          subscription_update: {
            enabled: true,
            default_allowed_updates: ['price'],
            proration_behavior: 'create_prorations',
            products: Object.keys(PLANS).map((plan) => ({
              product: products[plan],
              prices: Object.keys(INTERVALS).map(
                (periode) => prices[lookupKey(plan, periode)],
              ),
            })),
          },
        },
        metadata: { numeweb: 'portail' },
      });
    }
    cache.portal = conf.id;
    return conf.id;
  }

  // ===== Client Stripe de l'entreprise (créé au premier paiement)
  async function customerFor(organization, user) {
    const r = await getPool().query(
      'select stripe_customer_id from organizations where id = $1',
      [organization.id],
    );
    if (r.rows[0]?.stripe_customer_id) return r.rows[0].stripe_customer_id;
    const customer = await stripe.customers.create({
      name: organization.name,
      email: user.email,
      preferred_locales: (organization.country || 'FR') === 'FR' ? ['fr'] : [],
      metadata: {
        organization_id: String(organization.id),
        country: organization.country || 'FR',
        ...(organization.siren ? { siren: organization.siren } : {}),
        ...(organization.registration_number
          ? { registration_number: organization.registration_number }
          : {}),
      },
    });
    // Si un autre onglet l'a créé entre-temps, on garde le premier
    const u = await getPool().query(
      `update organizations set stripe_customer_id = coalesce(stripe_customer_id, $2)
       where id = $1 returning stripe_customer_id`,
      [organization.id, customer.id],
    );
    return u.rows[0].stripe_customer_id;
  }

  // N° de TVA intracommunautaire du client, affiché sur ses factures Stripe
  async function addVatId(customer, vatNumber) {
    const existing = await stripe.customers.listTaxIds(customer, {
      limit: 100,
    });
    // Stripe attend le préfixe EL pour la Grèce, comme VIES
    if (existing.data.some((t) => t.value === vatNumber)) return;
    await stripe.customers.createTaxId(customer, {
      type: 'eu_vat',
      value: vatNumber,
    });
  }

  async function loadOrganization(id) {
    const r = await getPool().query(
      'select * from organizations where id = $1',
      [id],
    );
    return r.rows[0] || null;
  }

  // ===== Mise à jour de l'entreprise à partir d'un abonnement Stripe
  async function applySubscription(sub) {
    const item = sub.items?.data?.[0];
    const price = item?.price || {};
    const parsed = parseLookupKey(price.lookup_key) || {
      plan: price.metadata?.numeweb_plan || null,
      periode: price.metadata?.numeweb_periode || null,
    };
    const customerId =
      typeof sub.customer === 'string' ? sub.customer : sub.customer?.id;
    const orgId = Number(sub.metadata?.organization_id) || null;
    // L'échéance est portée par la ligne d'abonnement dans les versions récentes de l'API
    const periodEnd = item?.current_period_end ?? sub.current_period_end;

    const r = await getPool().query(
      `update organizations
          set stripe_customer_id = coalesce(stripe_customer_id, $2),
              stripe_subscription_id = $3,
              plan = $4,
              plan_periode = $5,
              subscription_status = $6,
              current_period_end = $7,
              cancel_at_period_end = $8
        where (stripe_customer_id = $2 or (id = $1 and stripe_customer_id is null))
          and (stripe_subscription_id is null or stripe_subscription_id = $3
               or $6 <> 'canceled')
        returning *`,
      [
        orgId,
        customerId,
        sub.id,
        parsed.plan,
        parsed.periode,
        sub.status,
        toDate(periodEnd),
        Boolean(sub.cancel_at_period_end || sub.cancel_at),
      ],
    );
    return r.rows[0] || null;
  }

  async function refreshSubscription(id) {
    const sub = await stripe.subscriptions.retrieve(id);
    return applySubscription(sub);
  }

  // ===== Actions de l'utilisateur
  async function status(organization) {
    const org = await loadOrganization(organization.id);
    return { enabled, subscription: subscriptionOf(org || {}) };
  }

  async function createCheckout({ organization, user, plan, periode }) {
    ensureEnabled();
    if (!PLANS[plan] || !INTERVALS[periode])
      throw httpError(400, 'Cette offre n’existe pas.');
    const org = await loadOrganization(organization.id);
    if (subscriptionOf(org).active) {
      throw httpError(
        409,
        'Votre entreprise a déjà un abonnement. Pour changer d’offre, passez par « Gérer mon abonnement » dans Mon compte.',
      );
    }
    const auto = await stripeTaxActive();
    // Sans Stripe Tax : TVA selon le pays (vérification VIES avant le paiement)
    const treatment = auto ? null : await treatmentFor(org);
    const [{ prices }, customer] = await Promise.all([
      catalog(),
      customerFor({ ...organization, ...org }, user),
    ]);
    const line = { price: prices[lookupKey(plan, periode)], quantity: 1 };
    if (treatment?.rate === 20) line.tax_rates = [await taxRate()];
    if (treatment) {
      // Mention fiscale et mentions B2B sur les factures ; n° de TVA du client
      await stripe.customers.update(customer, {
        invoice_settings: { footer: invoiceFooter(treatment) },
      });
      if (treatment.kind === 'reverse_charge') {
        await addVatId(customer, org.vat_number);
      }
    }
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer,
      client_reference_id: String(organization.id),
      line_items: [line],
      locale: 'auto',
      billing_address_collection: 'required',
      ...(auto
        ? {
            automatic_tax: { enabled: true },
            tax_id_collection: { enabled: true },
          }
        : {}),
      customer_update: { name: 'auto', address: 'auto' },
      allow_promotion_codes: true,
      metadata: { organization_id: String(organization.id), plan, periode },
      subscription_data: {
        metadata: {
          organization_id: String(organization.id),
          tax: auto ? 'stripe_tax' : treatment.kind,
        },
      },
      success_url: `${appUrl()}/compte?abonnement=ok&session_id={CHECKOUT_SESSION_ID}#abonnement`,
      cancel_url: `${appUrl()}/abonnements?annule=1&offre=${plan}&periode=${periode}`,
    });
    return { url: session.url };
  }

  // Au retour du paiement, sans attendre le webhook
  async function syncCheckout({ organization, sessionId }) {
    ensureEnabled();
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.client_reference_id !== String(organization.id)) {
      throw httpError(404, 'Ce paiement est introuvable.');
    }
    if (session.subscription) {
      const id =
        typeof session.subscription === 'string'
          ? session.subscription
          : session.subscription.id;
      await refreshSubscription(id);
    }
    return status(organization);
  }

  async function createPortal({ organization }) {
    ensureEnabled();
    const org = await loadOrganization(organization.id);
    if (!org?.stripe_customer_id) {
      throw httpError(
        409,
        'Votre entreprise n’a pas encore d’abonnement à gérer.',
      );
    }
    const session = await stripe.billingPortal.sessions.create({
      customer: org.stripe_customer_id,
      configuration: await portalConfiguration(),
      return_url: `${appUrl()}/compte#abonnement`,
      locale: 'auto',
    });
    return { url: session.url };
  }

  // ===== Webhook
  const webhookKey = () => `stripe_webhook_${mode()}`;

  async function webhookSecret() {
    if (process.env.STRIPE_WEBHOOK_SECRET)
      return process.env.STRIPE_WEBHOOK_SECRET;
    if (cache.webhookSecret) return cache.webhookSecret;
    const saved = await getSetting(webhookKey());
    cache.webhookSecret = saved ? JSON.parse(saved).secret : null;
    return cache.webhookSecret;
  }

  // Crée (ou recrée) le webhook Stripe vers ce serveur. Appelé au démarrage.
  async function ensureWebhook(baseUrl) {
    if (!enabled || process.env.STRIPE_WEBHOOK_SECRET || !baseUrl) return null;
    const url = `${baseUrl.replace(/\/+$/, '')}${WEBHOOK_PATH}`;
    const saved = JSON.parse((await getSetting(webhookKey())) || 'null');
    const list = await stripe.webhookEndpoints.list({ limit: 100 });
    const mine = list.data.filter((w) => w.url === url);
    const current = saved && mine.find((w) => w.id === saved.id);
    if (current) {
      const missing = WEBHOOK_EVENTS.some(
        (e) => !current.enabled_events.includes(e),
      );
      if (missing || current.status === 'disabled') {
        await stripe.webhookEndpoints.update(current.id, {
          enabled_events: WEBHOOK_EVENTS,
          disabled: false,
        });
      }
      cache.webhookSecret = saved.secret;
      return { id: current.id, url, created: false };
    }
    // Secret perdu : on remplace nos anciens webhooks vers cette adresse
    for (const w of mine) {
      if (w.metadata?.numeweb === 'webhook')
        await stripe.webhookEndpoints.del(w.id);
    }
    const created = await stripe.webhookEndpoints.create({
      url,
      enabled_events: WEBHOOK_EVENTS,
      description: 'NUMEWEB : abonnements',
      metadata: { numeweb: 'webhook' },
    });
    await setSetting(
      webhookKey(),
      JSON.stringify({ id: created.id, secret: created.secret }),
    );
    cache.webhookSecret = created.secret;
    return { id: created.id, url, created: true };
  }

  async function handleWebhook(rawBody, signature) {
    ensureEnabled();
    const secret = await webhookSecret();
    if (!secret) throw httpError(503, 'Webhook Stripe non configuré');
    let event;
    try {
      event = stripe.webhooks.constructEvent(rawBody, signature, secret);
    } catch {
      throw httpError(400, 'Signature Stripe invalide');
    }
    const obj = event.data.object;
    if (event.type === 'checkout.session.completed' && obj.subscription) {
      const id =
        typeof obj.subscription === 'string'
          ? obj.subscription
          : obj.subscription.id;
      await refreshSubscription(id);
    } else if (event.type.startsWith('customer.subscription.')) {
      // On relit l'abonnement : les événements peuvent arriver dans le désordre
      await refreshSubscription(obj.id);
    }
    return { received: true, type: event.type };
  }

  return {
    enabled,
    status,
    createCheckout,
    syncCheckout,
    createPortal,
    ensureWebhook,
    handleWebhook,
    applySubscription,
  };
}

function stripeFromEnv() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  const Stripe = require('stripe');
  return new Stripe(key, { appInfo: { name: 'NUMEWEB' } });
}

module.exports = {
  createBilling,
  stripeFromEnv,
  subscriptionOf,
  WEBHOOK_PATH,
  WEBHOOK_EVENTS,
};
