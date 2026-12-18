-- Preslikava imen sestavin iz RVC na surovine ali recepte v aplikaciji (za izračun porabe iz prodaje).
-- Nova tabela; obstoječih podatkov ne spreminja. Ključ je ime sestavine brez šumnikov, malimi črkami.
create table if not exists rvc_preslikava (
  kljuc      text primary key,
  ime        text not null,
  surovina_id uuid references surovine(id),
  recept_id  uuid references recepti(id),
  vnesel_id  uuid references uporabniki(id),
  vneseno    timestamptz not null default clock_timestamp(),
  check (num_nonnulls(surovina_id, recept_id) = 1)
);
alter table rvc_preslikava enable row level security;
