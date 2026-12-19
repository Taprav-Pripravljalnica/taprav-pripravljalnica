-- Težave, ki jih uporabniki javijo med uporabo. Nič se ne briše: rešena dobi čas in opombo.
create table if not exists tezave (
  id           uuid primary key default gen_random_uuid(),
  cas          timestamptz not null default clock_timestamp(),
  uporabnik_id uuid not null references uporabniki(id),
  opis         text not null check (char_length(opis) between 1 and 2000),
  zaslon       text not null,
  element      text,
  element_pot  text,
  naprava      text not null default '',
  velikost     text not null default '',
  jezik        text not null default 'sl',
  razlicica    text not null default '',
  napake       jsonb not null default '[]',
  reseno       timestamptz,
  resitev      text
);
alter table tezave enable row level security;
