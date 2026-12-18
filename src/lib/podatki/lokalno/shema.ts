// SQLite različica sheme iz supabase/migrations (iste tabele in stolpci).
// Razlike: id-ji in časi so besedilo, JSON in seznami so besedilo (JSON).

export const SQLITE_SHEMA = `
pragma foreign_keys = on;

create table if not exists uporabniki (
  id text primary key, ime text not null, pin_hash text not null,
  vloga text not null check (vloga in ('admin','uporabnik')),
  aktiven integer not null default 1, ustvarjen text not null
);

create table if not exists prijava_poskusi (
  kljuc text primary key, napacni integer not null default 0, zaklenjeno_do text
);

create table if not exists surovine (
  id text primary key, ime text not null, enota text not null default 'g' check (enota in ('g','kos')),
  kategorija text, alergeni text not null default '[]', opomba text, prevodi text not null default '{}',
  aktivna integer not null default 1, ustvarjeno text not null
);
create unique index if not exists surovine_ime_uidx on surovine (lower(ime));

create table if not exists surovine_cene (
  id text primary key, surovina_id text not null references surovine(id), cena_eur real not null,
  kolicina real not null default 1000, dobavitelj text, velja_od text not null,
  vnesel_id text references uporabniki(id), vneseno text not null
);

create table if not exists izvedbe_stroski (
  id text primary key, izvedba_id text not null references izvedbe(id), izracunano text not null,
  strosek text not null, izracunal_id text references uporabniki(id)
);
create index if not exists izvedbe_stroski_idx on izvedbe_stroski (izvedba_id, izracunano desc);

create table if not exists kupci (
  id text primary key, ime text not null, opomba text, aktiven integer not null default 1, ustvarjeno text not null
);
create unique index if not exists kupci_ime_uidx on kupci (lower(ime));

create table if not exists ceniki (
  id text primary key, kupec_id text references kupci(id), recept_id text not null references recepti(id),
  embalaza_kljuc text not null, cena_eur real not null check (cena_eur >= 0), velja_od text not null,
  kaj_ce integer not null default 0, vnesel_id text references uporabniki(id), vneseno text not null,
  check ((kaj_ce = 1 and kupec_id is null) or (kaj_ce = 0 and kupec_id is not null))
);
create index if not exists ceniki_idx on ceniki (recept_id, embalaza_kljuc, kupec_id, velja_od desc);

create table if not exists narocila_kupcev (
  id text primary key, kupec_id text not null references kupci(id), recept_id text not null references recepti(id),
  embalaza_kljuc text not null, kolicina integer not null check (kolicina > 0), rok text, opomba text,
  status text not null default 'odprto' check (status in ('odprto','zaprto','preklicano')),
  ustvaril_id text references uporabniki(id), ustvarjeno text not null
);

create table if not exists izdaje (
  id text primary key, kupec_id text not null references kupci(id), recept_id text not null references recepti(id),
  embalaza_kljuc text not null, kolicina integer not null check (kolicina <> 0), datum text not null,
  narocilo_id text references narocila_kupcev(id), storno_od text references izdaje(id), opomba text,
  vnesel_id text references uporabniki(id), vneseno text not null,
  check ((storno_od is null and kolicina > 0) or (storno_od is not null and kolicina < 0))
);
create unique index if not exists izdaje_storno_uidx on izdaje (storno_od) where storno_od is not null;
create index if not exists izdaje_datum_idx on izdaje (datum desc);

create table if not exists teden_zaloga (
  teden text not null, surovina_id text not null references surovine(id), kolicina real not null check (kolicina >= 0),
  vnesel_id text references uporabniki(id), vneseno text not null, primary key (teden, surovina_id)
);

create table if not exists plan_potrditve (
  id text primary key, teden text not null, podpis text not null, posnetek text not null,
  potrdil_id text references uporabniki(id), potrjeno text not null
);
create index if not exists plan_potrditve_idx on plan_potrditve (teden, potrjeno desc);

create table if not exists plan_osnutki (
  id text primary key, teden text not null, vsebina text not null,
  ustvaril_id text references uporabniki(id), ustvarjeno text not null,
  potrjeno text, potrdil_id text references uporabniki(id)
);

create table if not exists zaloga_vnosi (
  id text primary key, vrsta text not null check (vrsta in ('inventura','prejem')), cas text not null,
  surovine text not null default '[]', izdelki text not null default '[]',
  potrditev_id text unique references plan_potrditve(id), vnesel_id text references uporabniki(id)
);
create index if not exists zaloga_vnosi_cas_idx on zaloga_vnosi (cas);

create table if not exists cilji_zaloge (
  id text primary key, recept_id text not null references recepti(id), embalaza_kljuc text not null,
  cilj integer not null check (cilj >= 0), minimum integer not null check (minimum >= 0),
  poraba real check (poraba >= 0), zavrnjeno_povprecje real, cas text not null,
  vnesel_id text references uporabniki(id)
);
create index if not exists cilji_zaloge_idx on cilji_zaloge (recept_id, embalaza_kljuc);

create table if not exists nastavitve (
  kljuc text primary key, vrednost text not null, spremenil_id text references uporabniki(id), spremenjeno text not null
);

create table if not exists recepti (
  id text primary key, stevilka integer, ime text not null, kategorija text,
  osnovna_sarza_g integer not null, izgube_pct real not null default 0,
  rok_uporabe_dni integer, shranjevanje text, alergeni text not null default '[]',
  std_cas_priprava_min real not null default 0, std_cas_delo_min real not null default 0,
  std_cas_pospravljanje_min real not null default 0,
  aktiven integer not null default 1, trenutna_verzija integer not null default 1
);

create table if not exists recept_verzije (
  id text primary key, recept_id text not null references recepti(id) on delete cascade,
  verzija integer not null, vsebina text not null, spremenil_id text references uporabniki(id),
  cas text not null, unique (recept_id, verzija)
);

create table if not exists sestavine (
  id text primary key, recept_id text not null references recepti(id) on delete cascade,
  kljuc text not null, ime text not null, kolicina_g real not null,
  vrstni_red integer not null default 0, unique (recept_id, kljuc)
);

create table if not exists pripomocki (
  id text primary key, recept_id text not null references recepti(id) on delete cascade,
  ime text not null, vrstni_red integer not null default 0
);

create table if not exists kkt_pred_zacetkom (
  id text primary key, recept_id text not null references recepti(id) on delete cascade,
  besedilo text not null, vrstni_red integer not null default 0
);

create table if not exists embalaza (
  id text primary key, recept_id text not null references recepti(id) on delete cascade,
  kljuc text not null, ime text not null, vsebina_g real not null, kupec text not null,
  prioriteta integer not null default 0, nalepka integer not null default 1,
  unique (recept_id, kljuc)
);

create table if not exists oprema (
  id text primary key, ime text not null, ure_na_dan real not null check (ure_na_dan > 0),
  nadomestek_id text references oprema(id), aktivna integer not null default 1, ustvarjeno text not null
);

create table if not exists koraki (
  id text primary key, recept_id text not null references recepti(id) on delete cascade,
  vrstni_red integer not null default 0,
  faza text not null check (faza in ('priprava','delo','pospravljanje')),
  besedilo text not null, pogoj text, timer_min real, video_url text, std_cas_min real
);

create table if not exists koraki_kkt (
  id text primary key, korak_id text not null references koraki(id) on delete cascade,
  besedilo text not null, vrstni_red integer not null default 0
);

create table if not exists fiksne_naloge (
  id text primary key, dan_v_tednu integer not null check (dan_v_tednu between 1 and 7),
  recept_id text references recepti(id), besedilo text, kolicina real, razdelitev text,
  aktivna integer not null default 1
);

create table if not exists plan_naloge (
  id text primary key, datum text not null, vrstni_red integer not null default 0,
  recept_id text references recepti(id), besedilo text, kolicina real, razdelitev text,
  opomba text, status text not null default 'odprto'
    check (status in ('odprto','prevzeto','v_delu','na_cakanju','koncano')),
  prevzel_id text references uporabniki(id), prevzel_cas text,
  koncal_id text references uporabniki(id), koncal_cas text,
  fiksna_naloga_id text references fiksne_naloge(id)
);
create index if not exists plan_naloge_datum_idx on plan_naloge (datum, vrstni_red);

create table if not exists izvedbe (
  id text primary key, plan_naloga_id text references plan_naloge(id),
  uporabnik_id text not null references uporabniki(id),
  recept_id text not null references recepti(id), recept_verzija integer not null,
  faktor_sarze real not null, razdelitev text, planirano_g real,
  status text not null default 'priprava'
    check (status in ('priprava','delo','na_cakanju','zakljucek','koncano','preklicano')),
  zacetek text not null, konec text, izplen_kosi text, izplen_g real, izplen_pct real, komentar text
);

create table if not exists izvedbe_koraki (
  id text primary key, izvedba_id text not null references izvedbe(id) on delete cascade,
  korak_id text references koraki(id) on delete set null, korak_st integer,
  faza text not null check (faza in ('priprava','delo','pospravljanje')),
  zacetek text not null, konec text, kkt_potrjeno text
);

create table if not exists izvedbe_dogodki (
  id text primary key, izvedba_id text not null references izvedbe(id) on delete cascade,
  zap_st integer not null, vrsta text not null, podatki text, cas text not null, prejeto text not null
);
create index if not exists izvedbe_dogodki_idx on izvedbe_dogodki (izvedba_id, zap_st);

create table if not exists pavze (
  id text primary key, uporabnik_id text not null references uporabniki(id),
  izvedba_id text references izvedbe(id) on delete cascade,
  vrsta text not null check (vrsta in ('malica','pavza','cakanje','drugo')),
  opomba text, zacetek text not null, konec text
);

create table if not exists push_narocnine (
  endpoint text primary key, uporabnik_id text not null references uporabniki(id),
  p256dh text not null, auth text not null, aktivna integer not null default 1
);
create table if not exists push_poslano (kljuc text primary key, cas text not null);

create table if not exists odpisi (
  id text primary key, datum text not null, uporabnik_id text not null references uporabniki(id),
  izvedba_id text references izvedbe(id), izdelek_ali_surovina text not null,
  kolicina real not null, enota text not null check (enota in ('g','kos')),
  razlog text not null
    check (razlog in ('pokvarjeno','pretecen_rok','napaka','test','degustacija','drugo')),
  opomba text
);

create table if not exists odstopanja (
  id text primary key, izvedba_id text not null references izvedbe(id),
  uporabnik_id text not null references uporabniki(id), korak_st integer, kkt text not null,
  vrednost real, enota text, meja_min real, meja_max real,
  narobe text not null, ukrep text not null, cas text not null
);
create index if not exists odstopanja_cas_idx on odstopanja (cas);

create table if not exists delovne_vloge (
  id text primary key, ime text not null, aktivna integer not null default 1, ustvarjeno text not null
);
create unique index if not exists delovne_vloge_ime_uidx on delovne_vloge (lower(ime));

create table if not exists urniki (
  id text primary key, uporabnik_id text references uporabniki(id), vloga_id text references delovne_vloge(id),
  dnevi text not null, od_ure text, do_ure text, aktiven integer not null default 1, ustvarjeno text not null,
  check ((uporabnik_id is null) <> (vloga_id is null))
);

create table if not exists odsotnosti (
  id text primary key, uporabnik_id text not null references uporabniki(id), od text not null, do_dne text not null,
  vrsta text not null check (vrsta in ('dopust','bolniska','prost_dan')), preklicano integer not null default 0,
  vnesel_id text references uporabniki(id), vneseno text not null, check (do_dne >= od)
);

create table if not exists zaprtja (
  id text primary key, od text not null, do_dne text not null,
  vrsta text not null check (vrsta in ('zaprto','praznik','dogodek','drugo')), opis text not null default '',
  preklicano integer not null default 0, vnesel_id text references uporabniki(id), vneseno text not null, check (do_dne >= od)
);

create table if not exists prodaja_mesec (
  id text primary key, mesec text not null, artikel text not null, kljuc text not null,
  kanal text not null check (kanal in ('direktno','b2b')), stranka text, enota text not null default '',
  kolicina real not null, vrednost real not null, preklicano integer not null default 0,
  vnesel_id text references uporabniki(id), vneseno text not null
);
create index if not exists prodaja_mesec_mesec_idx on prodaja_mesec (mesec);
create table if not exists prodaja_povezava (
  kljuc text primary key, ime text not null, recept_id text references recepti(id),
  izloci integer not null default 0, vnesel_id text references uporabniki(id), vneseno text not null
);

create table if not exists rvc_predlog (
  kljuc text primary key, vrsta text not null check (vrsta in ('cena','normativ')), vir text not null, ime text not null, sestavina text,
  vrednost real not null, enota text not null default '', dobavitelj text,
  stanje text not null default 'caka' check (stanje in ('caka','potrjeno','zavrnjeno')),
  uvozeno text not null, odlocil_id text references uporabniki(id), odlocitev text
);

create table if not exists rvc_preslikava (
  kljuc text primary key, ime text not null,
  surovina_id text references surovine(id), recept_id text references recepti(id),
  vnesel_id text references uporabniki(id), vneseno text not null,
  check ((surovina_id is null) <> (recept_id is null))
);

create table if not exists rvc_prezri (
  kljuc text primary key, ime text not null, vnesel_id text references uporabniki(id), vneseno text not null
);

create table if not exists uvoz_recepti (
  izdelek_id text primary key,
  recept_id text not null references recepti(id)
);
create table if not exists uvoz_meritve (
  meritev_id text not null, korak_kljuc text not null,
  recept_id text not null references recepti(id),
  verzija integer not null, datum text,
  minute real not null check (minute > 0),
  faktor real not null check (faktor > 0),
  primary key (meritev_id, korak_kljuc)
);
`;

/**
 * Stolpci, dodani po prvi različici (kot migracije v supabase/migrations).
 * Obstoječa lokalna baza jih dobi ob zagonu, podatki ostanejo.
 */
export const SQLITE_DOPOLNITVE: [tabela: string, stolpec: string, definicija: string][] = [
  ["odpisi", "surovina_id", "text references surovine(id)"],
  ["odpisi", "vrsta", "text check (vrsta in ('surovina','izdelek','drugo'))"],
  ["plan_naloge", "arhivirano", "text"],
  ["plan_naloge", "arhiviral_id", "text references uporabniki(id)"],
  ["sestavine", "surovina_id", "text references surovine(id)"],
  ["fiksne_naloge", "opomba", "text"],
  ["fiksne_naloge", "ustvarjeno", "text"],
  ["plan_naloge", "fiksna_datum", "text"],
  ["uporabniki", "jezik", "text not null default 'sl'"],
  ["uporabniki", "pravice", "text not null default '[]'"],
  ["surovine", "vrsta", "text not null default 'surovina'"],
  ["surovine", "pakiranje", "real"],
  ["embalaza", "material", "text not null default '[]'"],
  ["recepti", "prevodi", "text not null default '{}'"],
  ["koraki_kkt", "enota", "text"],
  ["koraki_kkt", "meja_min", "real"],
  ["koraki_kkt", "meja_max", "real"],
  ["uporabniki", "delovne_vloge", "text not null default '[]'"],
  ["recepti", "lastnik_vloga_id", "text references delovne_vloge(id)"],
  ["plan_naloge", "vloga_id", "text references delovne_vloge(id)"],
  ["plan_naloge", "privzeti_lastnik_id", "text references uporabniki(id)"],
  ["plan_naloge", "vrsta", "text check (vrsta in ('obhod','izdaja'))"],
  ["plan_naloge", "narocilo_kupca_id", "text references narocila_kupcev(id)"],
  ["plan_naloge", "stetje", "text"],
  ["odpisi", "razveljavljen", "text"],
  ["odpisi", "razveljavil_id", "text references uporabniki(id)"],
  ["fiksne_naloge", "vrsta", "text check (vrsta = 'obhod')"],
  ["recepti", "skladisce", "text check (skladisce in ('hladilnica','zamrzovalnik','suho'))"],
  ["recepti", "vrsta_naloge", "text check (vrsta_naloge in ('fiksna','ciklicna','po_potrebi'))"],
  ["recepti", "sarza_min_kg", "real check (sarza_min_kg > 0)"],
  ["recepti", "sarza_max_kg", "real check (sarza_max_kg > 0)"],
  ["recepti", "najzgodneje_dan", "integer check (najzgodneje_dan between 1 and 7)"],
  ["fiksne_naloge", "teden_cikla", "integer check (teden_cikla between 1 and 52)"],
  ["koraki", "oprema_id", "text references oprema(id)"],
  ["koraki", "oprema_min", "real check (oprema_min > 0)"],
  ["oprema", "vrsta", "text not null default 'ozko_grlo' check (vrsta in ('ozko_grlo','pribor'))"],
  ["oprema", "kapaciteta", "real check (kapaciteta > 0)"],
  ["oprema", "enota", "text"],
  ["koraki", "kljuc", "text"],
  ["koraki", "tip", "text not null default 'aktivno' check (tip in ('aktivno','cakanje'))"],
  ["koraki", "min_oseb", "integer not null default 1 check (min_oseb >= 0)"],
  ["koraki", "skaliranje", "text not null default 'fiksno' check (skaliranje in ('fiksno','sorazmerno','po_turah'))"],
  ["koraki", "oprema_kolicina", "real check (oprema_kolicina > 0)"],
  ["koraki", "pred_tem", "text not null default '[]'"],
  ["koraki", "vzporedno", "text not null default '[]'"],
  ["koraki", "cakanje_dlje", "integer not null default 0"],
  ["sestavine", "skupina", "text"],
  ["sestavine", "korak_kljuc", "text"],
];

/** Indeksi, ki se ustvarijo po dopolnitvah. */
export const SQLITE_INDEKSI = `
insert or ignore into delovne_vloge (id, ime, ustvarjeno) values
  ('00000000-0000-4000-8000-0000000000a1', 'Slaščičar', '2026-12-12T00:00:00.000Z'),
  ('00000000-0000-4000-8000-0000000000a2', 'Glavni pripravljalec', '2026-12-12T00:00:00.001Z'),
  ('00000000-0000-4000-8000-0000000000a3', 'Pripravljalec', '2026-12-12T00:00:00.002Z'),
  ('00000000-0000-4000-8000-0000000000a4', 'Pomoč', '2026-12-12T00:00:00.003Z');
drop index if exists plan_naloge_fiksna_dan_uidx;
update plan_naloge set fiksna_datum = datum where fiksna_naloga_id is not null and fiksna_datum is null;
create unique index if not exists plan_naloge_fiksna_izvor_uidx
  on plan_naloge (fiksna_naloga_id, fiksna_datum) where fiksna_naloga_id is not null;
`;
