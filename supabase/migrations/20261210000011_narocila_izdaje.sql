-- Dopolnilo 2, točka 5: naročila strank in izdaje.
-- »Narejeno« se bere iz zaključenih izvedb (izplen), zato zanj ni tabele.
-- Izdaje in naročila se ne brišejo: popravek izdaje je storno vnos z negativno količino.
create table if not exists narocila_kupcev (
  id             uuid primary key default gen_random_uuid(),
  kupec_id       uuid not null references kupci(id),
  recept_id      uuid not null references recepti(id),
  embalaza_kljuc text not null,
  kolicina       integer not null check (kolicina > 0),   -- enote embalaže
  rok            date,
  opomba         text,
  status         text not null default 'odprto' check (status in ('odprto','zaprto','preklicano')),
  ustvaril_id    uuid references uporabniki(id),
  ustvarjeno     timestamptz not null default now()
);

create table if not exists izdaje (
  id             uuid primary key default gen_random_uuid(),
  kupec_id       uuid not null references kupci(id),
  recept_id      uuid not null references recepti(id),
  embalaza_kljuc text not null,
  kolicina       integer not null check (kolicina <> 0),  -- negativna = storno
  datum          date not null default current_date,
  narocilo_id    uuid references narocila_kupcev(id),
  storno_od      uuid references izdaje(id),
  opomba         text,
  vnesel_id      uuid references uporabniki(id),
  vneseno        timestamptz not null default now(),
  zap            bigint generated always as identity,
  check ((storno_od is null and kolicina > 0) or (storno_od is not null and kolicina < 0))
);
create unique index if not exists izdaje_storno_uidx on izdaje (storno_od) where storno_od is not null;
create index if not exists izdaje_datum_idx on izdaje (datum desc);
create index if not exists izdaje_kupec_idx on izdaje (kupec_id, datum desc);

alter table narocila_kupcev enable row level security;
alter table izdaje enable row level security;
