-- Dopolnilo 3, del D (2. del): zaloga surovin in izdelkov.
-- Vnos je inventura (prešteto stanje) ali prejem (prejeta količina). Nič se ne briše; stara teden_zaloga ostane.
-- Količine v osnovni enoti (g ali kos); izracunano = stanje po izračunu ob vnosu (null, če ga ni).
create table if not exists zaloga_vnosi (
  id           uuid primary key default gen_random_uuid(),
  vrsta        text not null check (vrsta in ('inventura','prejem')),
  cas          timestamptz not null,
  surovine     jsonb not null default '[]',   -- [{ surovinaId, kolicina, izracunano }]
  izdelki      jsonb not null default '[]',   -- [{ receptId, embalazaKljuc, kolicina, izracunano }]
  potrditev_id uuid unique references plan_potrditve(id), -- prejem po potrditvi tedna; vsaka potrditev se prejme enkrat
  vnesel_id    uuid references uporabniki(id),
  zap          bigint generated always as identity
);
create index if not exists zaloga_vnosi_cas_idx on zaloga_vnosi (cas, zap);

alter table zaloga_vnosi enable row level security;
