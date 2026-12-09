-- Dopolnilo 1: nič se ne briše. Naloga v planu se ob »odstrani« samo arhivira.
alter table plan_naloge
  add column if not exists arhivirano  timestamptz,
  add column if not exists arhiviral_id uuid references uporabniki(id);

create index if not exists plan_naloge_aktivne_idx on plan_naloge (datum, vrstni_red) where arhivirano is null;
