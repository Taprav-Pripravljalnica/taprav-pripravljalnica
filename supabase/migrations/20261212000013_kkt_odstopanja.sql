-- Dopolnilo 3, del B: številčne KKT v korakih in evidenca odstopanj (korektivni ukrepi, HACCP).
-- Številčna KKT = vsaj ena meja je vpisana; brez mej ostane KKT navadna kljukica.
alter table koraki_kkt add column if not exists enota text;
alter table koraki_kkt add column if not exists meja_min numeric(12,3);
alter table koraki_kkt add column if not exists meja_max numeric(12,3);

-- »Ni OK« pri KKT. id = id dogodka iz naprave, zato ponovno pošiljanje ne podvoji zapisa. Zapisi se ne brišejo.
create table if not exists odstopanja (
  id           uuid primary key,
  izvedba_id   uuid not null references izvedbe(id),
  uporabnik_id uuid not null references uporabniki(id),
  korak_st     int,                                -- null = KKT pred začetkom
  kkt          text not null,                      -- besedilo KKT ob zapisu
  vrednost     numeric,                            -- izmerjena vrednost (številčna KKT)
  enota        text,
  meja_min     numeric,
  meja_max     numeric,
  narobe       text not null,
  ukrep        text not null,
  cas          timestamptz not null
);
create index if not exists odstopanja_cas_idx on odstopanja (cas desc);

alter table odstopanja enable row level security;
