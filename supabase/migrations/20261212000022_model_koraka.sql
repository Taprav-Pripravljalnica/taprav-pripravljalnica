-- Dopolnilo 3, del G2: dve vrsti opreme in polja koraka za planer. Obstoječi podatki ostanejo.
alter table oprema add column if not exists vrsta text not null default 'ozko_grlo' check (vrsta in ('ozko_grlo','pribor'));
alter table oprema add column if not exists kapaciteta double precision check (kapaciteta > 0);
alter table oprema add column if not exists enota text;
update oprema set vrsta = 'pribor'
  where lower(ime) !~ '(peči|pečic|konvektomat|šoker|zamrzoval|planetar|pomival|polnil|varil)';

-- Stalni ključ koraka (ostane čez verzije recepta, da se meritve ne izgubijo).
alter table koraki add column if not exists kljuc text;
update koraki set kljuc = id::text where kljuc is null;
alter table koraki add column if not exists tip text not null default 'aktivno' check (tip in ('aktivno','cakanje'));
alter table koraki add column if not exists min_oseb integer not null default 1 check (min_oseb >= 0);
alter table koraki add column if not exists skaliranje text not null default 'fiksno' check (skaliranje in ('fiksno','sorazmerno','po_turah'));
alter table koraki add column if not exists oprema_kolicina double precision check (oprema_kolicina > 0);
alter table koraki add column if not exists pred_tem text not null default '[]';
alter table koraki add column if not exists vzporedno text not null default '[]';
alter table koraki add column if not exists cakanje_dlje boolean not null default false;
