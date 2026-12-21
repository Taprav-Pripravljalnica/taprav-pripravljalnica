-- Zrušitve zaslona, ki jih aplikacija zabeleži sama (prijavljeni uporabnik). Nič se ne briše: obravnavana dobi čas in opombo.
create table if not exists napake (
  id           uuid primary key default gen_random_uuid(),
  cas          timestamptz not null default clock_timestamp(),
  uporabnik_id uuid not null references uporabniki(id),
  zaslon       text not null,
  sporocilo    text not null check (char_length(sporocilo) between 1 and 300),
  naprava      text not null default '',
  velikost     text not null default '',
  razlicica    text not null default '',
  reseno       timestamptz,
  resitev      text
);
alter table napake enable row level security;
