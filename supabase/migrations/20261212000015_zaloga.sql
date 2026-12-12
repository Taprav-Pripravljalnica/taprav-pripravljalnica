-- Dopolnilo 3, del D (1. del): obhod in izdaja sta nalogi v planu, štetje je shranjeno pri nalogi.
alter table plan_naloge add column if not exists vrsta text check (vrsta in ('obhod','izdaja'));
alter table plan_naloge add column if not exists narocilo_kupca_id uuid references narocila_kupcev(id);
alter table plan_naloge add column if not exists stetje jsonb;
alter table fiksne_naloge add column if not exists vrsta text check (vrsta = 'obhod');
alter table recepti add column if not exists skladisce text check (skladisce in ('hladilnica','zamrzovalnik','suho'));
