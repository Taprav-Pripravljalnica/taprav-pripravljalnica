-- Fiksne naloge: predloge, ki se vsak teden samodejno dodajo v plan.
alter table fiksne_naloge
  add column if not exists opomba     text,
  add column if not exists ustvarjeno timestamptz not null default now();

-- Dan, za katerega je bila naloga ustvarjena iz fiksne. Ostane enak, tudi če
-- admin nalogo premakne na drug dan – tako se na prvotni dan ne doda ponovno.
alter table plan_naloge add column if not exists fiksna_datum date;
update plan_naloge set fiksna_datum = datum where fiksna_naloga_id is not null and fiksna_datum is null;

-- Ista fiksna naloga se za isti dan doda samo enkrat (tudi če je bila premaknjena ali odstranjena).
create unique index if not exists plan_naloge_fiksna_izvor_uidx
  on plan_naloge (fiksna_naloga_id, fiksna_datum) where fiksna_naloga_id is not null;
