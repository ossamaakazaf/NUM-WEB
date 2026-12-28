-- Schéma PostgreSQL (Supabase) de NUMEWEB.
-- À exécuter une fois dans l'éditeur SQL de Supabase (idempotent).

create table if not exists subscribers (
  id bigint generated always as identity primary key,
  email text not null unique,
  created_at timestamptz not null default now()
);

create index if not exists subscribers_created_at_idx
  on subscribers (created_at desc);

-- ===== Facturation électronique (étape 1 : factures et numérotation)

create table if not exists invoices (
  id bigint generated always as identity primary key,
  status text not null default 'draft'
    check (status in ('draft', 'issued', 'received')),
  -- outgoing = facture émise par l'entreprise, incoming = facture fournisseur reçue
  direction text not null default 'outgoing' check (direction in ('outgoing', 'incoming')),
  number text, -- attribué à l'émission, ex. F-2026-00001
  seller_siren char(9) not null,
  buyer_siren char(9), -- null : client établi hors de France
  total_ht numeric(14, 2) not null,
  total_vat numeric(14, 2) not null,
  total_ttc numeric(14, 2) not null,
  data jsonb not null, -- vendeur, client, lignes, mentions, ventilation TVA
  created_at timestamptz not null default now(),
  issued_at timestamptz,
  -- Plateforme agréée : identifiant chez la plateforme et dernier statut du cycle de vie
  platform text,
  platform_id text unique,
  lifecycle_code int,
  sent_at timestamptz,
  paid_at timestamptz,
  source_xml text, -- XML d'origine d'une facture reçue
  unique (seller_siren, number),
  check ((status = 'draft') = (number is null))
);

create index if not exists invoices_created_at_idx on invoices (created_at desc);
-- Chaque entreprise voit ses factures émises (vendeur) et reçues (acheteur)
create index if not exists invoices_seller_idx on invoices (seller_siren, created_at desc);
create index if not exists invoices_buyer_idx on invoices (buyer_siren, created_at desc);

-- Une séquence par vendeur et par année : numérotation continue sans trou.
create table if not exists invoice_counters (
  seller_siren char(9) not null,
  year int not null,
  last_seq int not null,
  primary key (seller_siren, year)
);

-- ===== Cycle de vie des factures (statuts échangés avec la plateforme agréée)

create table if not exists invoice_events (
  id bigint generated always as identity primary key,
  invoice_id bigint not null references invoices(id) on delete cascade,
  code int not null, -- ex. 200 Déposée, 212 Encaissée
  label text not null,
  source text not null, -- numeweb | platform | user
  message text,
  created_at timestamptz not null default now()
);

create index if not exists invoice_events_invoice_idx on invoice_events (invoice_id, created_at);

-- ===== E-reporting (ventes aux particuliers, opérations internationales, paiements)

create table if not exists ereporting_reports (
  id bigint generated always as identity primary key,
  seller_siren char(9) not null,
  period_start date not null,
  period_end date not null,
  status text not null default 'sent',
  platform text,
  platform_id text,
  payload jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists ereporting_entries (
  id bigint generated always as identity primary key,
  seller_siren char(9) not null,
  kind text not null check (kind in ('b2c_sale', 'international_sale', 'payment')),
  operation_date date not null,
  operation_category text not null check (operation_category in ('biens', 'services', 'mixte')),
  vat_rate numeric(5, 2) not null,
  amount_ht numeric(14, 2) not null,
  amount_vat numeric(14, 2) not null,
  country char(2),
  description text,
  report_id bigint references ereporting_reports(id),
  created_at timestamptz not null default now()
);

create index if not exists ereporting_entries_period_idx
  on ereporting_entries (seller_siren, operation_date);

-- ===== Comptes utilisateurs
-- Une entreprise (SIREN) = un compte. Ses factures et son e-reporting sont
-- rattachés par le SIREN : les données saisies avant les comptes y sont reprises.

create table if not exists organizations (
  id bigint generated always as identity primary key,
  siren char(9) unique, -- entreprises établies en France
  country char(2) not null default 'FR', -- pays d'établissement (ISO 3166-1)
  registration_number text, -- numéro d'immatriculation local, hors France
  vat_number text, -- n° de TVA (intracommunautaire dans l'UE)
  vat_valid boolean, -- n° reconnu par VIES (entreprises de l'UE hors France)
  vat_checked_at timestamptz,
  name text not null,
  profile jsonb not null default '{}'::jsonb, -- fiche vendeur : adresse, TVA, forme juridique…
  created_at timestamptz not null default now()
);

create unique index if not exists organizations_registration_idx
  on organizations (country, registration_number) where registration_number is not null;

create table if not exists users (
  id bigint generated always as identity primary key,
  organization_id bigint not null references organizations(id) on delete cascade,
  email text not null,
  name text not null,
  password_hash text not null, -- scrypt
  role text not null default 'member' check (role in ('owner', 'member')),
  terms_version text, -- version des conditions générales acceptées
  terms_accepted_at timestamptz,
  created_at timestamptz not null default now(),
  last_login_at timestamptz
);

create unique index if not exists users_email_idx on users (lower(email));
create index if not exists users_organization_idx on users (organization_id);

-- Sessions : seule l'empreinte SHA-256 du jeton est stockée
create table if not exists sessions (
  token_hash text primary key,
  user_id bigint not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index if not exists sessions_user_idx on sessions (user_id);

create table if not exists invitations (
  id bigint generated always as identity primary key,
  organization_id bigint not null references organizations(id) on delete cascade,
  email text not null,
  role text not null default 'member' check (role in ('owner', 'member')),
  token_hash text not null unique,
  invited_by bigint references users(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  accepted_at timestamptz
);

create index if not exists invitations_organization_idx on invitations (organization_id);

-- Liens de réinitialisation de mot de passe (empreinte du jeton, une heure, usage unique)
create table if not exists password_resets (
  token_hash text primary key,
  user_id bigint not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);

create index if not exists password_resets_user_idx on password_resets (user_id);

-- ===== Sécurité Supabase : fermer l'API automatique (PostgREST)
-- Supabase expose les tables du schéma public via son API REST avec la clé « anon ».
-- NUMEWEB n'utilise pas cette API : le backend se connecte directement à PostgreSQL
-- en tant que propriétaire des tables, et n'est donc pas concerné par RLS.
-- Activer RLS sans aucune politique interdit tout accès par l'API.

alter table subscribers enable row level security;
alter table invoices enable row level security;
alter table invoice_counters enable row level security;
alter table invoice_events enable row level security;
alter table ereporting_reports enable row level security;
alter table ereporting_entries enable row level security;
alter table organizations enable row level security;
alter table users enable row level security;
alter table sessions enable row level security;
alter table invitations enable row level security;
alter table password_resets enable row level security;

-- ===== Logos des entreprises
-- Chaque logo est rangé sous l'empreinte SHA-256 de son contenu : une facture
-- garde ainsi le logo qu'elle avait à son émission, même si l'entreprise le change.
create table if not exists logos (
  hash char(64) primary key,
  mime text not null check (mime in ('image/png', 'image/jpeg')),
  content bytea not null,
  created_at timestamptz not null default now()
);
alter table organizations add column if not exists logo_hash char(64) references logos(hash);
alter table logos enable row level security;

-- ===== Abonnements Stripe
alter table organizations add column if not exists stripe_customer_id text unique;
alter table organizations add column if not exists stripe_subscription_id text;
alter table organizations add column if not exists plan text;            -- essentiel | pro | premium
alter table organizations add column if not exists plan_periode text;    -- mensuel | annuel
alter table organizations add column if not exists subscription_status text; -- statut Stripe
alter table organizations add column if not exists current_period_end timestamptz;
alter table organizations add column if not exists cancel_at_period_end boolean not null default false;

-- Réglages internes (secret du webhook Stripe créé automatiquement)
create table if not exists app_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);
alter table app_settings enable row level security;

-- ===== Traductions automatiques du site (texte français → langue du visiteur)
create table if not exists translations (
  lang text not null,
  hash char(64) not null,       -- SHA-256 de « langue + texte »
  source text not null,
  target text not null,
  created_at timestamptz not null default now(),
  primary key (lang, hash)
);
alter table translations enable row level security;
