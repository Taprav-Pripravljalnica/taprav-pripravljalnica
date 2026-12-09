-- Dopolnilo 2: večjezičnost.
-- Vsak uporabnik ima svoj jezik vmesnika; recept ima prevode vsebine
-- (ime, pripomočki, KKT, embalaža, koraki). Imena sestavin so v surovine.prevodi.
alter table uporabniki add column if not exists jezik text not null default 'sl'
  check (jezik in ('sl', 'en', 'hi'));
alter table recepti add column if not exists prevodi jsonb not null default '{}';
