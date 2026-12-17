-- Mesečna prodaja iz Mikrograma (uvoz CSV) in potrjene povezave artiklov z recepti.
-- Nove tabele; obstoječih podatkov ne spreminja. Ponovni uvoz meseca stare vrstice samo označi kot preklicane.
create table if not exists prodaja_mesec (
  id        uuid primary key default gen_random_uuid(),
  mesec     text not null check (mesec ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  artikel   text not null,
  kljuc     text not null,
  kanal     text not null check (kanal in ('direktno','b2b')),
  stranka   text,
  enota     text not null default '',
  kolicina  numeric not null,
  vrednost  numeric not null,
  preklicano boolean not null default false,
  vnesel_id uuid references uporabniki(id),
  vneseno   timestamptz not null default clock_timestamp()
);
create index if not exists prodaja_mesec_mesec_idx on prodaja_mesec (mesec) where not preklicano;
alter table prodaja_mesec enable row level security;

create table if not exists prodaja_povezava (
  kljuc     text primary key,
  ime       text not null,
  recept_id uuid references recepti(id),
  izloci    boolean not null default false,
  vnesel_id uuid references uporabniki(id),
  vneseno   timestamptz not null default clock_timestamp()
);
alter table prodaja_povezava enable row level security;
