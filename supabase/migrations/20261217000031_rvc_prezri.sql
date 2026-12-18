-- Sestavine iz RVC, ki niso del pripravljalnice (npr. pijača, kruh): preskočijo se pri izračunu porabe iz prodaje.
-- Nova tabela; obstoječih podatkov ne spreminja. Ključ je ime sestavine brez šumnikov, malimi črkami.
create table if not exists rvc_prezri (
  kljuc     text primary key,
  ime       text not null,
  vnesel_id uuid references uporabniki(id),
  vneseno   timestamptz not null default clock_timestamp()
);
alter table rvc_prezri enable row level security;
