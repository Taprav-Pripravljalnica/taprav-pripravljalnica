-- Dopolnilo 2, točka 3: posnetek stroška izvedbe (planirani in dejanski) ob zaključku.
-- Posnetek se ne spreminja, če se pozneje spremenijo cene. Ponoven izračun doda nov zapis,
-- stari ostanejo (nič se ne briše); velja najnovejši.
create table if not exists izvedbe_stroski (
  id          uuid primary key default gen_random_uuid(),
  izvedba_id  uuid not null references izvedbe(id),
  izracunano  timestamptz not null default now(),
  strosek     jsonb not null,           -- { planiran: Strosek, dejanski: Strosek }
  izracunal_id uuid references uporabniki(id),
  zap         bigint generated always as identity   -- zaporedje: pri istem času velja poznejši vnos
);
create index if not exists izvedbe_stroski_idx on izvedbe_stroski (izvedba_id, izracunano desc);
alter table izvedbe_stroski enable row level security;
