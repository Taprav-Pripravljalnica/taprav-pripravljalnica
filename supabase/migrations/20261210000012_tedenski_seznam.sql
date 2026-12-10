-- Dopolnilo 2, točka 6: tedenski seznam surovin.
-- Pakiranje pri surovini: velikost enega pakiranja v osnovni enoti (g ali kos); naročilo se zaokroži navzgor nanj.
alter table surovine add column if not exists pakiranje numeric(12,3) check (pakiranje is null or pakiranje > 0);

-- Zaloga za teden: ročni vnos količine, ki jo že imamo (ne stalno stanje). Vnos povozi prejšnjega za isti teden in surovino.
create table if not exists teden_zaloga (
  teden       date not null,                       -- ponedeljek tedna
  surovina_id uuid not null references surovine(id),
  kolicina    numeric(14,3) not null check (kolicina >= 0),
  vnesel_id   uuid references uporabniki(id),
  vneseno     timestamptz not null default now(),
  primary key (teden, surovina_id)
);

-- Potrditev plana za teden: nov zapis ob vsaki potrditvi, stari ostanejo (zgodovina tedna).
-- podpis = prstni odtis plana ob potrditvi; če se plan spremeni, se ne ujema več (opozorilo).
create table if not exists plan_potrditve (
  id          uuid primary key default gen_random_uuid(),
  teden       date not null,
  podpis      text not null,
  posnetek    jsonb not null,                      -- potrebne surovine, zaloga in naročilo ob potrditvi
  potrdil_id  uuid references uporabniki(id),
  potrjeno    timestamptz not null default now(),
  zap         bigint generated always as identity
);
create index if not exists plan_potrditve_idx on plan_potrditve (teden, zap desc);

alter table teden_zaloga enable row level security;
alter table plan_potrditve enable row level security;
