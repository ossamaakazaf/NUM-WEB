// backend/index.js

// --- ENV (.env à la racine) ---
require('dotenv').config({
  path: require('path').join(__dirname, '..', '.env'),
});

// --- Imports ---
const dnsCb = require('dns'); // pour pg.defaults.lookup (fallback IPv4)
const dns = require('dns').promises; // pour résoudre l’IPv4 au démarrage
const { Pool } = require('pg');
require('./db').configurePgTypes();
const { createApp } = require('./app');
const { mailStatus } = require('./mail');
const { applySchemaUpdates } = require('./schema-updates');

// ===== DB (initialisée après IPv4 resolve)
let pool;
const app = createApp({ getPool: () => pool });

// ===== Connexion PostgreSQL (Supabase) — FORCER IPv4
async function makePoolWithIPv4(dbUrl) {
  const url = new URL(dbUrl);
  const { address: ipv4 } = await dns.lookup(url.hostname, { family: 4 });

  const user = decodeURIComponent(url.username);
  const password = decodeURIComponent(url.password);
  const database = url.pathname.replace(/^\//, '') || 'postgres';
  const port = Number(url.port || 5432);

  // Forcer pg à utiliser IPv4 si jamais il refait un lookup
  const originalLookup = dnsCb.lookup;
  require('pg').defaults.lookup = (hostname, options, callback) => {
    return originalLookup(hostname, { family: 4, all: false }, callback);
  };

  return new Pool({
    host: ipv4, // IPv4 résolue
    port,
    user,
    password,
    database,
    ssl: dbUrl.includes('sslmode=require')
      ? { rejectUnauthorized: false }
      : undefined,
    statement_timeout: 10_000,
    query_timeout: 10_000,
    idle_in_transaction_session_timeout: 5_000,
  });
}

// ===== Démarrage après init DB (évite ENETUNREACH IPv6)
let server;
(async () => {
  try {
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL manquante');
    pool = await makePoolWithIPv4(process.env.DATABASE_URL);
    try {
      await applySchemaUpdates(pool);
    } catch (e) {
      // Le serveur démarre quand même : seules les nouveautés concernées seront indisponibles
      console.error('[base] mise à jour du schéma impossible :', e.message);
    }

    const PORT = process.env.PORT || 5555;
    server = app.listen(PORT, () => {
      console.log(`Serveur NUMÉWEB lancé sur http://localhost:${PORT}`);
      console.log(`[mail] e-mails ${mailStatus()}`);
      console.log(
        `[traduction] ${process.env.OPENAI_API_KEY ? 'activée' : 'désactivée : OPENAI_API_KEY absente'}`,
      );
    });

    // Abonnements : webhook Stripe créé automatiquement vers ce serveur
    const billing = app.locals.billing;
    if (!billing.enabled) {
      console.log(
        '[stripe] paiement en ligne désactivé (STRIPE_SECRET_KEY absente)',
      );
    } else {
      const base = process.env.BACKEND_URL || process.env.RENDER_EXTERNAL_URL;
      billing
        .ensureWebhook(base)
        .then((w) => {
          if (w)
            console.log(
              `[stripe] webhook ${w.created ? 'créé' : 'prêt'} : ${w.url}`,
            );
          else if (!process.env.STRIPE_WEBHOOK_SECRET)
            console.log(
              '[stripe] adresse publique inconnue : définir BACKEND_URL pour créer le webhook',
            );
          else
            console.log('[stripe] webhook configuré par STRIPE_WEBHOOK_SECRET');
        })
        .catch((e) =>
          console.error('[stripe] création du webhook impossible :', e.message),
        );
    }
  } catch (e) {
    console.error('Startup error (DB IPv4):', e);
    process.exit(1);
  }
})();

// ===== Arrêt propre
const shutdown = (signal) => {
  console.log(`\n${signal} reçu — arrêt en cours…`);
  if (server) {
    server.close(() => {
      Promise.resolve()
        .then(() => (pool ? pool.end() : undefined))
        .then(() => {
          console.log('Serveur arrêté, pool Postgres fermé.');
          process.exit(0);
        });
    });
  } else {
    process.exit(0);
  }
};
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
