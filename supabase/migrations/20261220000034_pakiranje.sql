-- Pakiranje: koliko kosov je v enem pakiranju in koliko pakiranj gre v škatlo (neobvezno),
-- ter fiksna naloga »po potrebi« (v ponedeljek lahko odpade). Brez vrednosti = kot doslej.
alter table embalaza add column if not exists kosov integer check (kosov > 0);
alter table embalaza add column if not exists v_skatli integer check (v_skatli > 0);
alter table fiksne_naloge add column if not exists po_potrebi boolean not null default false;
