-- Taprav Pripravljalnica – začetna shema baze (Postgres / Supabase)
-- Zaženi z: supabase db push  (ali prilepi v SQL Editor v Supabase)
--
-- Varnost: aplikacija do baze dostopa SAMO prek strežnika (Next.js server actions
-- s service role ključem). RLS je vklopljen na vseh tabelah brez politik za
-- anon/authenticated, zato brskalnik do podatkov ne more neposredno.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Uporabniki in prijava
-- ---------------------------------------------------------------------------
create table uporabniki (
  id          uuid primary key default gen_random_uuid(),
  ime         text not null,
  pin_hash    text not null,                  -- bcrypt hash 4-mestnega PIN-a
  vloga       text not null check (vloga in ('admin', 'uporabnik')),
  aktiven     boolean not null default true,
  ustvarjen   timestamptz not null default now()
);

-- Omejitev poskusov prijave (npr. 5 napačnih -> 1 minuta čakanja)
create table prijava_poskusi (
  kljuc          text primary key,            -- npr. IP naslov ali id naprave
  napacni        integer not null default 0,
  zaklenjeno_do  timestamptz
);

-- ---------------------------------------------------------------------------
-- Recepti
-- ---------------------------------------------------------------------------
create table recepti (
  id                         uuid primary key default gen_random_uuid(),
  stevilka                   integer,
  ime                        text not null,
  kategorija                 text,
  osnovna_sarza_g            integer not null check (osnovna_sarza_g > 0),
  izgube_pct                 numeric(5,2) not null default 0,
  rok_uporabe_dni            integer,
  shranjevanje               text,
  alergeni                   text[] not null default '{}',
  std_cas_priprava_min       numeric(6,1) not null default 0,
  std_cas_delo_min           numeric(6,1) not null default 0,
  std_cas_pospravljanje_min  numeric(6,1) not null default 0,
  aktiven                    boolean not null default true,
  trenutna_verzija           integer not null default 1
);

-- Vsaka shranjena sprememba = nova verzija (celoten recept kot JSON) – HACCP sledljivost
create table recept_verzije (
  id            uuid primary key default gen_random_uuid(),
  recept_id     uuid not null references recepti(id) on delete cascade,
  verzija       integer not null,
  vsebina       jsonb not null,
  spremenil_id  uuid references uporabniki(id),
  cas           timestamptz not null default now(),
  unique (recept_id, verzija)
);

create table sestavine (
  id          uuid primary key default gen_random_uuid(),
  recept_id   uuid not null references recepti(id) on delete cascade,
  kljuc       text not null,                  -- ime spremenljivke, npr. kisla_smetana
  ime         text not null,
  kolicina_g  numeric(10,1) not null,         -- za osnovno šaržo
  vrstni_red  integer not null default 0,
  unique (recept_id, kljuc)
);

create table pripomocki (
  id          uuid primary key default gen_random_uuid(),
  recept_id   uuid not null references recepti(id) on delete cascade,
  ime         text not null,
  vrstni_red  integer not null default 0
);

create table kkt_pred_zacetkom (
  id          uuid primary key default gen_random_uuid(),
  recept_id   uuid not null references recepti(id) on delete cascade,
  besedilo    text not null,
  vrstni_red  integer not null default 0
);

create table embalaza (
  id          uuid primary key default gen_random_uuid(),
  recept_id   uuid not null references recepti(id) on delete cascade,
  kljuc       text not null,                  -- npr. vrecka_kt, omacnica
  ime         text not null,
  vsebina_g   numeric(10,1) not null check (vsebina_g > 0),
  kupec       text not null,                  -- npr. Taprav, KT
  prioriteta  integer not null default 0,     -- vrstni red polnjenja (manjše = prej)
  nalepka     boolean not null default true,
  unique (recept_id, kljuc)
);

create table koraki (
  id          uuid primary key default gen_random_uuid(),
  recept_id   uuid not null references recepti(id) on delete cascade,
  vrstni_red  integer not null default 0,
  faza        text not null check (faza in ('priprava', 'delo', 'pospravljanje')),
  besedilo    text not null,                  -- s spremenljivkami, npr. {kisla_smetana}
  pogoj       text,                           -- npr. "st_vreck_kt > 0"
  timer_min   numeric(6,1),
  video_url   text,
  std_cas_min numeric(6,1)
);

create table koraki_kkt (
  id          uuid primary key default gen_random_uuid(),
  korak_id    uuid not null references koraki(id) on delete cascade,
  besedilo    text not null,
  vrstni_red  integer not null default 0
);

-- ---------------------------------------------------------------------------
-- Plan dela
-- ---------------------------------------------------------------------------
create table fiksne_naloge (
  id           uuid primary key default gen_random_uuid(),
  dan_v_tednu  integer not null check (dan_v_tednu between 1 and 7),  -- 1 = ponedeljek
  recept_id    uuid references recepti(id),
  besedilo     text,
  kolicina     numeric(10,2),                 -- št. šarž ali kg (glej razdelitev)
  razdelitev   jsonb,                         -- po kupcih, npr. {"KT": {"vrecka_kt": 5}}
  aktivna      boolean not null default true,
  check (recept_id is not null or besedilo is not null)
);

create table plan_naloge (
  id                uuid primary key default gen_random_uuid(),
  datum             date not null,
  vrstni_red        integer not null default 0,
  recept_id         uuid references recepti(id),
  besedilo          text,
  kolicina          numeric(10,2),
  razdelitev        jsonb,
  opomba            text,
  status            text not null default 'odprto'
                    check (status in ('odprto', 'prevzeto', 'v_delu', 'na_cakanju', 'koncano')),
  prevzel_id        uuid references uporabniki(id),
  prevzel_cas       timestamptz,
  koncal_id         uuid references uporabniki(id),
  koncal_cas        timestamptz,
  fiksna_naloga_id  uuid references fiksne_naloge(id),
  check (recept_id is not null or besedilo is not null)
);
create index plan_naloge_datum_idx on plan_naloge (datum, vrstni_red);

-- ---------------------------------------------------------------------------
-- Izvedbe receptov (merilni listi)
-- ---------------------------------------------------------------------------
create table izvedbe (
  id              uuid primary key default gen_random_uuid(),
  plan_naloga_id  uuid references plan_naloge(id),
  uporabnik_id    uuid not null references uporabniki(id),
  recept_id       uuid not null references recepti(id),
  recept_verzija  integer not null,
  faktor_sarze    numeric(8,4) not null,
  razdelitev      jsonb,                      -- naročilo (način, šarže/kg, kosi po embalaži)
  planirano_g     numeric(10,1),               -- planirana skupna teža
  status          text not null default 'priprava'
                  check (status in ('priprava', 'delo', 'na_cakanju', 'zakljucek', 'koncano', 'preklicano')),
  zacetek         timestamptz not null default now(),
  konec           timestamptz,
  izplen_kosi     jsonb,                      -- npr. {"omacnica": 290, "vrecka_kt": 5}
  izplen_g        numeric(10,1),
  izplen_pct      numeric(6,2),
  komentar        text
);
create index izvedbe_uporabnik_idx on izvedbe (uporabnik_id, zacetek desc);
create index izvedbe_recept_idx on izvedbe (recept_id, zacetek desc);

create table izvedbe_koraki (
  id            uuid primary key default gen_random_uuid(),
  izvedba_id    uuid not null references izvedbe(id) on delete cascade,
  korak_id      uuid references koraki(id) on delete set null,
  korak_st      integer,                      -- zaporedna št. koraka v verziji recepta (null = priprava)
  faza          text not null check (faza in ('priprava', 'delo', 'pospravljanje')),
  zacetek       timestamptz not null default now(),
  konec         timestamptz,
  kkt_potrjeno  jsonb
);

create table pavze (
  id            uuid primary key default gen_random_uuid(),
  uporabnik_id  uuid not null references uporabniki(id),
  izvedba_id    uuid references izvedbe(id) on delete cascade,
  vrsta         text not null check (vrsta in ('malica', 'pavza', 'cakanje', 'drugo')),
  opomba        text,
  zacetek       timestamptz not null default now(),
  konec         timestamptz
);

-- Dnevnik dogodkov izvedbe (Naprej, pavza, zaključek …). Iz njega se izračunajo
-- izvedbe_koraki in pavze. id določi naprava, zato se dogodek, poslan dvakrat
-- (npr. po izpadu povezave), zapiše samo enkrat.
create table izvedbe_dogodki (
  id          uuid primary key,
  izvedba_id  uuid not null references izvedbe(id) on delete cascade,
  zap_st      integer not null,               -- vrstni red na napravi
  vrsta       text not null,
  podatki     jsonb,
  cas         timestamptz not null,
  prejeto     timestamptz not null default now()
);
create index izvedbe_dogodki_idx on izvedbe_dogodki (izvedba_id, zap_st);

-- ---------------------------------------------------------------------------
-- Odpisi
-- ---------------------------------------------------------------------------
create table odpisi (
  id                    uuid primary key default gen_random_uuid(),
  datum                 timestamptz not null default now(),
  uporabnik_id          uuid not null references uporabniki(id),
  izvedba_id            uuid references izvedbe(id),
  izdelek_ali_surovina  text not null,
  kolicina              numeric(10,1) not null check (kolicina > 0),
  enota                 text not null check (enota in ('g', 'kos')),
  razlog                text not null
                        check (razlog in ('pokvarjeno', 'pretecen_rok', 'napaka', 'test', 'degustacija', 'drugo')),
  opomba                text
);
create index odpisi_datum_idx on odpisi (datum desc);

-- ---------------------------------------------------------------------------
-- RLS: vklopljen povsod, brez politik -> dostop samo prek service role (strežnik)
-- ---------------------------------------------------------------------------
alter table uporabniki        enable row level security;
alter table prijava_poskusi   enable row level security;
alter table recepti           enable row level security;
alter table recept_verzije    enable row level security;
alter table sestavine         enable row level security;
alter table pripomocki        enable row level security;
alter table kkt_pred_zacetkom enable row level security;
alter table embalaza          enable row level security;
alter table koraki            enable row level security;
alter table koraki_kkt        enable row level security;
alter table fiksne_naloge     enable row level security;
alter table plan_naloge       enable row level security;
alter table izvedbe           enable row level security;
alter table izvedbe_koraki    enable row level security;
alter table pavze             enable row level security;
alter table izvedbe_dogodki   enable row level security;
alter table odpisi            enable row level security;
