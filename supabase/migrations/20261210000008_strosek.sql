-- Dopolnilo 2, točka 3: strošek izdelka.
-- 1) Material na enoto artikla: pri vsaki embalaži recepta seznam »kaj gre zraven na 1 enoto«
--    (surovina iz šifranta + količina), npr. [{"surovinaId": "...", "kolicina": 1}].
alter table embalaza add column if not exists material jsonb not null default '[]';

-- 2) Nastavitve (ključ/vrednost): urna_postavka_eur (ena skupna), rezija_pct (pribitek v %).
create table if not exists nastavitve (
  kljuc     text primary key,
  vrednost  text not null,
  spremenil_id uuid references uporabniki(id),
  spremenjeno  timestamptz not null default now()
);
alter table nastavitve enable row level security;
