-- Dopolnilo 3, del H: osnutek plana. Zaposleni ga ne vidijo, dokler ni potrjen.
-- Vsako »Sestavi osnutek« doda novo vrstico; stare ostanejo. Meja ur je v tabeli nastavitve (brez spremembe sheme).
create table if not exists plan_osnutki (
  id          uuid primary key default gen_random_uuid(),
  zap         bigint generated always as identity,
  teden       date not null,
  vsebina     jsonb not null,
  ustvaril_id uuid references uporabniki(id),
  ustvarjeno  timestamptz not null default clock_timestamp(),
  potrjeno    timestamptz,
  potrdil_id  uuid references uporabniki(id)
);
create index if not exists plan_osnutki_idx on plan_osnutki (teden, zap desc);
alter table plan_osnutki enable row level security;
