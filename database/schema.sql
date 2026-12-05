-- Schéma PostgreSQL (Supabase) de NUMÉWEB.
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
  buyer_siren char(9) not null,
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
