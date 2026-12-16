-- Potisna obvestila: naročene naprave in katera obvestila so že poslana (da ne pridejo dvakrat).
create table push_narocnine (
  endpoint text primary key,
  uporabnik_id uuid not null references uporabniki(id),
  p256dh text not null,
  auth text not null,
  aktivna boolean not null default true
);
create table push_poslano (kljuc text primary key, cas timestamptz not null default now());
alter table push_narocnine enable row level security;
alter table push_poslano enable row level security;
