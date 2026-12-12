-- Vrsta naloge, velikost šarže in najzgodnejši dan pri receptu (vse neobvezno).
alter table recepti add column if not exists vrsta_naloge text check (vrsta_naloge in ('fiksna','ciklicna','po_potrebi'));
alter table recepti add column if not exists sarza_min_kg numeric check (sarza_min_kg > 0);
alter table recepti add column if not exists sarza_max_kg numeric check (sarza_max_kg > 0);
alter table recepti add column if not exists najzgodneje_dan smallint check (najzgodneje_dan between 1 and 7);
