-- Ciklične naloge: fiksna naloga samo v enem tednu cikla (null = vsak teden).
-- Nastavitev cikla je JSON v tabeli nastavitve pod ključem 'cikel' (brez spremembe sheme).
alter table fiksne_naloge add column if not exists teden_cikla smallint check (teden_cikla between 1 and 52);
