-- Sestavina ima lahko korak, pri katerem jo zaposleni vzame (stalni ključ koraka, ne številka).
-- Brez vrednosti = »pred začetkom« (kot doslej). Obstoječi podatki se ne spremenijo.
alter table sestavine add column if not exists korak_kljuc text;
