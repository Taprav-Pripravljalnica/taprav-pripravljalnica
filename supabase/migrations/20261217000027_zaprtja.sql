-- Koledar zaprtij in posebnih dni (zaprto, praznik, dogodek, drugo), od–do vključno.
-- Zaprti dnevi niso delovni; pred zaprtjem se ciljna zaloga poveča. Nič se ne briše, samo prekliče.
create table if not exists zaprtja (
  id        uuid primary key default gen_random_uuid(),
  od        date not null,
  do_dne    date not null,
  vrsta     text not null check (vrsta in ('zaprto','praznik','dogodek','drugo')),
  opis      text not null default '',
  preklicano boolean not null default false,
  vnesel_id uuid references uporabniki(id),
  vneseno   timestamptz not null default clock_timestamp(),
  check (do_dne >= od)
);
create index if not exists zaprtja_do_idx on zaprtja (do_dne);
alter table zaprtja enable row level security;
