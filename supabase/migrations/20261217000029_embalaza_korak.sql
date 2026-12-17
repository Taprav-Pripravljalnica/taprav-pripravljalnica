-- Embalaža ima lahko korak, pri katerem se vzame (stalni ključ koraka, ne številka).
-- Brez vrednosti = kot doslej (pri pripravi). Obstoječi podatki se ne spremenijo.
alter table embalaza add column if not exists korak_kljuc text;
