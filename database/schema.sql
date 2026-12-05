-- Schéma PostgreSQL (Supabase) de NUMÉWEB.
-- À exécuter une fois dans l'éditeur SQL de Supabase (idempotent).

create table if not exists subscribers (
  id bigint generated always as identity primary key,
  email text not null unique,
  created_at timestamptz not null default now()
);

create index if not exists subscribers_created_at_idx
  on subscribers (created_at desc);
