-- Dopolnilo 2, točka 1: pravice po osebi.
-- Poleg vloge (admin/uporabnik) ima oseba lahko posamezne pravice, ki jih nastavi admin
-- (npr. vidi_cene, ureja_zalogo, potrdi_plan). Admin ima vse pravice vedno, zato se
-- pri adminu seznam ne uporablja. Privzeto: nobena (cene, stroške in promet vidijo samo admini).
alter table uporabniki add column if not exists pravice text[] not null default '{}';
