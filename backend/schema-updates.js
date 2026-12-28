// Mises à jour de la base appliquées au démarrage du serveur.
//
// Elles reprennent les ajouts de database/schema.sql postérieurs à la mise en
// production, pour qu'une nouvelle version fonctionne sans manipulation dans
// Supabase. Chaque instruction peut être rejouée sans effet (« if not exists »).

const STATEMENTS = [
  `create table if not exists logos (
     hash char(64) primary key,
     mime text not null check (mime in ('image/png', 'image/jpeg')),
     content bytea not null,
     created_at timestamptz not null default now()
   )`,
  `alter table organizations add column if not exists logo_hash char(64) references logos(hash)`,
  `alter table logos enable row level security`,
  // Abonnements Stripe
  `alter table organizations add column if not exists stripe_customer_id text unique`,
  `alter table organizations add column if not exists stripe_subscription_id text`,
  `alter table organizations add column if not exists plan text`,
  `alter table organizations add column if not exists plan_periode text`,
  `alter table organizations add column if not exists subscription_status text`,
  `alter table organizations add column if not exists current_period_end timestamptz`,
  `alter table organizations add column if not exists cancel_at_period_end boolean not null default false`,
  `create table if not exists app_settings (
     key text primary key,
     value text not null,
     updated_at timestamptz not null default now()
   )`,
  `alter table app_settings enable row level security`,
  // Traductions automatiques du site (texte français → langue du visiteur)
  `create table if not exists translations (
     lang text not null,
     hash char(64) not null,
     source text not null,
     target text not null,
     created_at timestamptz not null default now(),
     primary key (lang, hash)
   )`,
  `alter table translations enable row level security`,
  // Acceptation des conditions générales (version et date, par utilisateur)
  `alter table users add column if not exists terms_version text`,
  `alter table users add column if not exists terms_accepted_at timestamptz`,
  // Entreprises de tous les pays : SIREN pour la France, numéro local ailleurs
  `alter table organizations add column if not exists country char(2) not null default 'FR'`,
  `alter table organizations add column if not exists registration_number text`,
  `alter table organizations add column if not exists vat_number text`,
  `alter table organizations alter column siren drop not null`,
  `alter table organizations add column if not exists vat_valid boolean`,
  `alter table organizations add column if not exists vat_checked_at timestamptz`,
  // Factures à des clients établis hors de France (sans SIREN)
  `alter table invoices alter column buyer_siren drop not null`,
  `create unique index if not exists organizations_registration_idx
     on organizations (country, registration_number) where registration_number is not null`,
];

async function applySchemaUpdates(pool) {
  for (const sql of STATEMENTS) await pool.query(sql);
}

module.exports = { applySchemaUpdates };
