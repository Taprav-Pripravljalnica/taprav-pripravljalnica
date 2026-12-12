-- Dopolnilo 3, del U: uvoz receptov iz tabele MERITVE. Obstoječi podatki ostanejo.
alter table sestavine add column if not exists skupina text;

-- Kateri recept je nastal iz katerega »Izdelek ID« (ponovni uvoz posodobi istega).
create table if not exists uvoz_recepti (
  izdelek_id text primary key,
  recept_id  uuid not null references recepti(id)
);
alter table uvoz_recepti enable row level security;

-- Meritve iz tabele. Ločeno od izvedb, da ne spremenijo zaloge, rezultatov ali stroškov.
create table if not exists uvoz_meritve (
  meritev_id  text not null,
  korak_kljuc text not null,
  recept_id   uuid not null references recepti(id),
  verzija     integer not null,
  datum       date,
  minute      double precision not null check (minute > 0),
  faktor      double precision not null check (faktor > 0),
  primary key (meritev_id, korak_kljuc)
);
create index if not exists uvoz_meritve_recept_idx on uvoz_meritve (recept_id);
alter table uvoz_meritve enable row level security;
