-- Dopolnilo 3, del C: delovne vloge kot lastniki nalog, fiksni urnik in odsotnosti.
-- Delovne vloge so ločene od pravic (admin/uporabnik). Nič se ne briše, samo arhivira.
create table if not exists delovne_vloge (
  id         uuid primary key default gen_random_uuid(),
  ime        text not null,
  aktivna    boolean not null default true,
  ustvarjeno timestamptz not null default clock_timestamp()
);
create unique index if not exists delovne_vloge_ime_uidx on delovne_vloge (lower(ime));
insert into delovne_vloge (id, ime) values
  ('00000000-0000-4000-8000-0000000000a1', 'Slaščičar'),
  ('00000000-0000-4000-8000-0000000000a2', 'Glavni pripravljalec'),
  ('00000000-0000-4000-8000-0000000000a3', 'Pripravljalec'),
  ('00000000-0000-4000-8000-0000000000a4', 'Pomoč')
on conflict do nothing;

alter table uporabniki add column if not exists delovne_vloge jsonb not null default '[]';
alter table recepti add column if not exists lastnik_vloga_id uuid references delovne_vloge(id);
-- vloga_id: privzeti lastnik iz recepta ob nastanku naloge; privzeti_lastnik_id: oseba, ki je bila takrat lastnik.
alter table plan_naloge add column if not exists vloga_id uuid references delovne_vloge(id);
alter table plan_naloge add column if not exists privzeti_lastnik_id uuid references uporabniki(id);

-- Fiksni urnik: velja za osebo ALI za vlogo. dnevi: 1 = ponedeljek … 7 = nedelja.
create table if not exists urniki (
  id           uuid primary key default gen_random_uuid(),
  uporabnik_id uuid references uporabniki(id),
  vloga_id     uuid references delovne_vloge(id),
  dnevi        jsonb not null,
  od_ure       text,
  do_ure       text,
  aktiven      boolean not null default true,
  ustvarjeno   timestamptz not null default clock_timestamp(),
  check ((uporabnik_id is null) <> (vloga_id is null))
);

-- Izjeme od urnika (dopust, bolniška, prost dan), od–do vključno.
create table if not exists odsotnosti (
  id           uuid primary key default gen_random_uuid(),
  uporabnik_id uuid not null references uporabniki(id),
  od           date not null,
  do_dne       date not null,
  vrsta        text not null check (vrsta in ('dopust','bolniska','prost_dan')),
  preklicano   boolean not null default false,
  vnesel_id    uuid references uporabniki(id),
  vneseno      timestamptz not null default clock_timestamp(),
  check (do_dne >= od)
);
create index if not exists odsotnosti_do_idx on odsotnosti (do_dne);

alter table delovne_vloge enable row level security;
alter table urniki enable row level security;
alter table odsotnosti enable row level security;
