-- Dopolnilo 3, del G: oprema (ozka grla). Nič se ne briše, samo arhivira.
create table if not exists oprema (
  id            uuid primary key default gen_random_uuid(),
  ime           text not null,
  ure_na_dan    double precision not null check (ure_na_dan > 0),
  nadomestek_id uuid references oprema(id),
  aktivna       boolean not null default true,
  ustvarjeno    timestamptz not null default clock_timestamp()
);
alter table oprema enable row level security;

-- Korak recepta: na katerem stroju in koliko minut je zaseden (na eno šaržo).
alter table koraki add column if not exists oprema_id uuid references oprema(id);
alter table koraki add column if not exists oprema_min double precision check (oprema_min > 0);
