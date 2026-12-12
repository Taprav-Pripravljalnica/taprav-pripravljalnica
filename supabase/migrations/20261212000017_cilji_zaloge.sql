-- Dopolnilo 3, del E: ciljna zaloga izdelkov.
-- Samo dodajanje (zgodovina); velja zadnji vnos po (recept_id, embalaza_kljuc). Količine v enotah embalaže.
create table if not exists cilji_zaloge (
  id                  uuid primary key default gen_random_uuid(),
  recept_id           uuid not null references recepti(id),
  embalaza_kljuc      text not null,
  cilj                integer not null check (cilj >= 0),
  minimum             integer not null check (minimum >= 0),
  poraba              numeric check (poraba >= 0),   -- predvidena tedenska poraba
  zavrnjeno_povprecje numeric,                       -- povprečje izdaj, pri katerem je admin zavrnil predlog
  cas                 timestamptz not null default now(),
  vnesel_id           uuid references uporabniki(id),
  zap                 bigint generated always as identity
);
create index if not exists cilji_zaloge_idx on cilji_zaloge (recept_id, embalaza_kljuc, zap desc);

alter table cilji_zaloge enable row level security;
