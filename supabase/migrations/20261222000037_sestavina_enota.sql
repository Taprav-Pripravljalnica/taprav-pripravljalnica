-- Sestavina ima enoto: g (privzeto, vsi obstoječi podatki) ali kos. Polje kolicina_g velja za izbrano enoto.
alter table sestavine add column if not exists enota text not null default 'g' check (enota in ('g', 'kos'));
