-- Predlogi iz tabele RVC (normativi jedi in izdelkov, cene surovin). Nič se ne uporabi, dokler admin ne potrdi.
-- Nova tabela; obstoječih podatkov ne spreminja. Ponovni uvoz spremenjene vrednosti vrne predlog na »čaka«.
create table if not exists rvc_predlog (
  kljuc      text primary key,
  vrsta      text not null check (vrsta in ('cena','normativ')),
  vir        text not null,
  ime        text not null,
  sestavina  text,
  vrednost   numeric not null,
  enota      text not null default '',
  dobavitelj text,
  stanje     text not null default 'caka' check (stanje in ('caka','potrjeno','zavrnjeno')),
  uvozeno    timestamptz not null default clock_timestamp(),
  odlocil_id uuid references uporabniki(id),
  odlocitev  timestamptz
);
alter table rvc_predlog enable row level security;
