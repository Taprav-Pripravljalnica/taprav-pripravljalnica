-- Dopolnilo 1, točka 3: surovine kot šifrant.
-- Sestavina v receptu je povezana s surovino (ne prosto besedilo), da kasneje
-- dodamo cene, stroške recepta, marže in tedenski seznam za nabavo.

create table if not exists surovine (
  id          uuid primary key default gen_random_uuid(),
  ime         text not null,                     -- slovensko ime
  enota       text not null default 'g' check (enota in ('g', 'kos')),
  kategorija  text,                              -- npr. mlečni izdelki, začimbe
  alergeni    text[] not null default '{}',
  opomba      text,
  prevodi     jsonb not null default '{}',       -- {"en": "Sour cream", "hi": "…"} (Dopolnilo 2)
  aktivna     boolean not null default true,     -- arhiv namesto brisanja (Dopolnilo 1)
  ustvarjeno  timestamptz not null default now()
);
create unique index if not exists surovine_ime_uidx on surovine (lower(ime));

-- Model za cene (še ni v uporabi): zgodovina cen surovine po dobaviteljih.
create table if not exists surovine_cene (
  id           uuid primary key default gen_random_uuid(),
  surovina_id  uuid not null references surovine(id),
  cena_eur     numeric(10,4) not null check (cena_eur >= 0),  -- cena za »kolicina« v enoti surovine
  kolicina     numeric(10,2) not null default 1000,           -- npr. 1000 g = cena za kg
  dobavitelj   text,
  velja_od     date not null default current_date,
  vnesel_id    uuid references uporabniki(id),
  vneseno      timestamptz not null default now()
);
create index if not exists surovine_cene_idx on surovine_cene (surovina_id, velja_od desc);

alter table sestavine add column if not exists surovina_id uuid references surovine(id);

-- Obstoječe sestavine poveži s surovinami (po imenu).
insert into surovine (ime)
select distinct on (lower(s.ime)) s.ime from sestavine s
where not exists (select 1 from surovine su where lower(su.ime) = lower(s.ime))
order by lower(s.ime), s.ime;

update sestavine s set surovina_id = su.id
from surovine su
where s.surovina_id is null and lower(su.ime) = lower(s.ime);

alter table surovine      enable row level security;
alter table surovine_cene enable row level security;
