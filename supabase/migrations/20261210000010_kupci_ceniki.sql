-- Dopolnilo 2, točka 4: kupci in ceniki.
-- Kupci (šifrant): npr. Žibert interno, Kavarna Tiskarna, B2B kupci. Arhiv namesto brisanja.
create table if not exists kupci (
  id          uuid primary key default gen_random_uuid(),
  ime         text not null,
  opomba      text,
  aktiven     boolean not null default true,
  ustvarjeno  timestamptz not null default now()
);
create unique index if not exists kupci_ime_uidx on kupci (lower(ime));

-- Cenik: prodajna cena izdelka na enoto embalaže (recept + ključ embalaže) za kupca.
-- Vsak vnos je nov zapis (zgodovina cen), velja najnovejši po datumu »velja od«.
-- »Kaj če« cena: kaj_ce = true, brez kupca (za izdelke, ki jih ne prodajamo).
create table if not exists ceniki (
  id            uuid primary key default gen_random_uuid(),
  kupec_id      uuid references kupci(id),
  recept_id     uuid not null references recepti(id),
  embalaza_kljuc text not null,
  cena_eur      numeric(10,4) not null check (cena_eur >= 0),
  velja_od      date not null default current_date,
  kaj_ce        boolean not null default false,
  vnesel_id     uuid references uporabniki(id),
  vneseno       timestamptz not null default now(),
  check ((kaj_ce and kupec_id is null) or (not kaj_ce and kupec_id is not null))
);
create index if not exists ceniki_idx on ceniki (recept_id, embalaza_kljuc, kupec_id, velja_od desc);

alter table kupci enable row level security;
alter table ceniki enable row level security;
