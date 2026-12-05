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
  status text not null default 'draft' check (status in ('draft', 'issued')),
  number text, -- attribué à l'émission, ex. F-2026-00001
  seller_siren char(9) not null,
  buyer_siren char(9) not null,
  total_ht numeric(14, 2) not null,
  total_vat numeric(14, 2) not null,
  total_ttc numeric(14, 2) not null,
  data jsonb not null, -- vendeur, client, lignes, mentions, ventilation TVA
  created_at timestamptz not null default now(),
  issued_at timestamptz,
  unique (seller_siren, number),
  check ((status = 'issued') = (number is not null))
);

create index if not exists invoices_created_at_idx on invoices (created_at desc);

-- Une séquence par vendeur et par année : numérotation continue sans trou.
create table if not exists invoice_counters (
  seller_siren char(9) not null,
  year int not null,
  last_seq int not null,
  primary key (seller_siren, year)
);
