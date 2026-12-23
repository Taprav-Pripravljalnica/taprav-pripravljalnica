// Podatkovni tipi aplikacije. Zasloni uporabljajo samo te tipe,
// nikoli neposredno tabel baze – tako lahko lokalno bazo zamenja Supabase.

export type Vloga = "admin" | "uporabnik";

export type Jezik = "sl" | "en";
export const JEZIKI: Jezik[] = ["sl", "en"];

/**
 * Posamezne pravice, ki jih admin nastavi osebi (Dopolnilo 2).
 * Admin ima vse pravice vedno; uporabnik samo tiste, ki jih je dobil.
 */
export const PRAVICE = ["vidi_cene", "ureja_zalogo", "potrdi_plan", "obhod", "ureja_recepte"] as const;
export type Pravica = (typeof PRAVICE)[number];

/** Naprava, ki prejema potisna obvestila (podatki iz brskalnika). */
export interface PushNarocnina {
  endpoint: string;
  uporabnikId: string;
  p256dh: string;
  auth: string;
}

export interface Uporabnik {
  id: string;
  ime: string;
  vloga: Vloga;
  aktiven: boolean;
  jezik: Jezik;
  /** Dodatne pravice (pri adminu ni pomembno: admin ima vse). */
  pravice: Pravica[];
  /** Id-ji delovnih vlog (Dopolnilo 3 C); ne vplivajo na pravice. */
  delovneVloge: string[];
}

// --- Delovne vloge in urnik (Dopolnilo 3 C) ----------------------------------

export interface DelovnaVloga {
  id: string;
  ime: string;
  aktivna: boolean;
}

/** Fiksni urnik za osebo ALI za vlogo (eno od obojega je null). */
export interface Urnik {
  id: string;
  uporabnikId: string | null;
  vlogaId: string | null;
  dnevi: number[]; // 1 = ponedeljek … 7 = nedelja
  od: string | null; // "07:00", samo za prikaz
  do_: string | null;
}

export const VRSTE_ODSOTNOSTI = ["dopust", "bolniska", "prost_dan"] as const;
export type VrstaOdsotnosti = (typeof VRSTE_ODSOTNOSTI)[number];

/** Izjema od urnika, od–do vključno. */
export interface Odsotnost {
  id: string;
  uporabnikId: string;
  od: string; // YYYY-MM-DD
  do_: string;
  vrsta: VrstaOdsotnosti;
}

/** Zaprto in praznik zaprta pripravljalnico (dnevi niso delovni); dogodek in drugo sta opombi. */
export const VRSTE_ZAPRTIJ = ["zaprto", "praznik", "dogodek", "drugo"] as const;
export type VrstaZaprtja = (typeof VRSTE_ZAPRTIJ)[number];

/** Zaprtje ali poseben dan v koledarju, od–do vključno. */
export interface Zaprtje {
  id: string;
  od: string; // YYYY-MM-DD
  do_: string;
  vrsta: VrstaZaprtja;
  opis: string;
}

/**
 * Prevod vsebine recepta v en jezik (Dopolnilo 2). Seznami so po vrstnem redu
 * kot v slovenskem receptu. Kar manjka, se prikaže v slovenščini.
 * Imena sestavin so v šifrantu surovin (Surovina.prevodi).
 */
export interface PrevodRecepta {
  ime?: string;
  kategorija?: string;
  shranjevanje?: string;
  pripomocki?: string[];
  kktPredZacetkom?: string[];
  embalaza?: string[]; // imena embalaže
  koraki?: { besedilo?: string; kkt?: string[] }[];
}

export type Faza = "priprava" | "delo" | "pospravljanje";

export interface Sestavina {
  kljuc: string; // ime spremenljivke v besedilu korakov, npr. kisla_smetana
  surovinaId?: string | null; // povezava na šifrant surovin
  ime: string; // ime surovine ob shranjevanju recepta
  kolicinaG: number; // za osnovno šaržo, v enoti sestavine (ime polja je zgodovinsko)
  enota?: "g" | "kos"; // brez = g; kosi ne štejejo v težo batcha
  skupina?: string | null; // npr. »Testo«, »Nadev« (stolpec Komponenta)
  korakKljuc?: string | null; // korak, pri katerem se sestavina vzame; brez = pred začetkom
}

export interface Embalaza {
  kljuc: string; // npr. vrecka_kt, omacnica
  ime: string;
  vsebinaG: number;
  kupec: string; // npr. Taprav, KT
  prioriteta: number; // vrstni red polnjenja: manjše = prej
  nalepka: boolean;
  korakKljuc?: string | null; // korak, pri katerem se embalaža vzame; brez = pri pripravi
  kosov?: number | null; // kosov v vrečki; brez = ni vrečke
  vSkatli?: number | null; // kosov v škatli; brez = ni škatle
  /** Material na 1 enoto te embalaže (npr. omačnica + nalepka), povezan s šifrantom surovin. */
  material?: MaterialEmbalaze[];
}

export interface MaterialEmbalaze {
  surovinaId: string;
  kolicina: number; // v osnovni enoti surovine (kos za embalažo in nalepke)
}

/** Mail nabavniku: naslov (prazen = še ni nastavljen), zadeva, pozdrav in podpis. */
export interface MailNabave {
  naslov: string;
  zadeva: string;
  pozdrav: string;
  podpis: string;
}

/** Nastavitve za izračun stroškov (Dopolnilo 2). */
export interface Nastavitve {
  urnaPostavkaEur: number; // ena skupna urna postavka
  rezijaPct: number; // režijski pribitek v %
  embalazaPavsalEur?: number; // € na pakiranje, če embalaža nima vpisanega materiala (privzeto 0)
  ciscenjeMin?: number; // čiščenje: minut na nalogo z receptom namesto pospravljanja v receptu (privzeto 5)
  opozoriloRokDni?: number; // koliko dni pred iztekom serije opozorimo (privzeto 2)
  cikel?: Cikel | null; // null = cikel ni nastavljen
  maxUrNaDan?: number; // največ aktivnega dela na osebo v osnutku plana (privzeto 6)
  mejaSkupineDni?: number; // v osnutek dodaj recept iz skupine, če ima manj dni zaloge (privzeto 5)
  delovniDnevi?: number[]; // dnevi za nove naloge, 1 = pon … 7 = ned (privzeto pon–pet)
  nabava?: MailNabave; // mail nabavniku (brez: še ni nastavljen)
  javiTezavo?: boolean; // gumb »Javi težavo« je viden prijavljenim (privzeto da)
}

/** Težava, ki jo uporabnik javi med uporabo. Vpisane vrednosti polj se nikoli ne shranijo. */
export interface NovaTezava {
  uporabnikId: string;
  opis: string;
  zaslon: string; // pot z iskalnim delom
  element: string | null; // npr. 'gumb »Shrani« v »Nov recept«'; null = ves zaslon
  elementPot: string | null; // pot do elementa v strani (CSS)
  naprava: string; // user agent
  velikost: string; // "390x844"
  jezik: string;
  razlicica: string;
  napake: string[]; // zadnje napake v brskalniku
}
export type Tezava = NovaTezava & { id: string; cas: string };

/** Zrušitev zaslona, ki jo aplikacija zabeleži sama. Vpisane vrednosti polj se nikoli ne shranijo. */
export interface NovaNapaka {
  uporabnikId: string;
  zaslon: string; // pot z iskalnim delom
  sporocilo: string; // besedilo napake in digest, največ 300 znakov
  naprava: string; // user agent
  velikost: string; // "390x844"
  razlicica: string;
}
export type Napaka = NovaNapaka & { id: string; cas: string };

/** Zakaj je osnutek nalogo predlagal (besedilo sestavi vmesnik). */
export type RazlogOsnutka =
  | { vrsta: "obhod"; zaporedna: number; sarz: number; zaloga: { embalaza: string; stanje: number; cilj: number; zaprtje?: number }[] }
  | { vrsta: "cikel"; zmanjka: string }
  | { vrsta: "rocno" };

export interface OsnutekNaloga {
  kljuc: string;
  datum: string;
  receptId: string;
  narocilo: NarociloKolicine | null;
  opomba: string | null;
  osebaId: string | null; // null = ostane na vlogi / odprta
  razlog: RazlogOsnutka;
  nujno: boolean;
}

/** Osnutek plana za teden (Dopolnilo 3 H); v plan gre šele ob potrditvi. */
export interface Osnutek {
  id: string;
  teden: string; // ponedeljek
  naloge: OsnutekNaloga[];
  ustvarjeno: string; // ISO (kdaj je bil osnutek sestavljen)
  potrjeno: string | null; // ISO
}

/** Cikel tednov za ciklične naloge. */
export interface Cikel {
  tednov: number;
  zacetek: string; // ponedeljek (YYYY-MM-DD) nekega 1. tedna cikla
  prosti: { teden: number; dan: number }[]; // rezervna mesta, dan 1 = pon … 7 = ned
}

export const SKLADISCA = ["hladilnica", "zamrzovalnik", "suho"] as const;
export type Skladisce = (typeof SKLADISCA)[number];

/** Štetje zaloge ob obhodu, shranjeno pri nalogi v planu. Količine so v enotah embalaže. */
export interface Stetje {
  cas: number; // ms
  vrstice: { receptId: string; embalazaKljuc: string; kolicina: number }[];
}

/**
 * Vnos zaloge: inventura (prešteto stanje) ali prejem (prejeta količina).
 * Količine v osnovni enoti (g ali kos); inventura: prešteto stanje, prejem: prejeta količina.
 * izracunano = stanje po izračunu ob vnosu (null, če ga ni).
 */
export interface ZalogaVnos {
  cas: number; // ms
  vrsta: "inventura" | "prejem";
  surovine: { surovinaId: string; kolicina: number; izracunano: number | null }[];
  izdelki: { receptId: string; embalazaKljuc: string; kolicina: number; izracunano: number | null }[];
  potrditevId: string | null; // pri prejemu: potrditev tedna (plan_potrditve), po kateri je prišlo blago
}

/** Ciljna zaloga izdelka (Dopolnilo 3 E). Vnosi se ne brišejo, velja zadnji. Količine v enotah embalaže. */
export interface CiljZaloge {
  receptId: string;
  embalazaKljuc: string;
  cilj: number;
  minimum: number;
  poraba: number | null; // predvidena tedenska poraba
  zavrnjenoPovprecje: number | null; // povprečje izdaj, pri katerem je admin zavrnil predlog
}

/** Meje številčne KKT (npr. temperatura); vsaj ena je vpisana. */
export interface MejaKkt {
  enota: string;
  min: number | null;
  max: number | null;
}

export const TIPI_KORAKA = ["aktivno", "cakanje"] as const;
export type TipKoraka = (typeof TIPI_KORAKA)[number];
export const SKALIRANJA = ["fiksno", "sorazmerno", "po_turah"] as const;
export type Skaliranje = (typeof SKALIRANJA)[number];
export const DRUGI_IZDELKI = "drugi";

export interface Korak {
  id?: string;
  faza: Faza;
  besedilo: string; // lahko vsebuje {spremenljivke}
  pogoj: string | null; // npr. "st_vreck_kt > 0"
  timerMin: number | null;
  videoUrl: string | null;
  stdCasMin: number | null;
  kkt: string[]; // KKT preverjanja v koraku
  kktMeje?: (MejaKkt | null)[]; // po vrstnem redu kkt; null = navadna kljukica
  opremaId?: string | null; // stroj, ki ga korak zasede
  opremaMin?: number | null; // koliko minut ga zasede (ena šarža)
  // Del G2. Vsa polja so neobvezna: stari recepti jih nimajo.
  kljuc?: string; // stalni ključ koraka čez verzije
  tip?: TipKoraka;
  minOseb?: number; // 0 pri čakanju
  skaliranje?: Skaliranje; // brez = fiksno
  opremaKolicina?: number | null; // koliko kapacitete stroja zasede ena šarža
  predTem?: string[]; // ključi korakov, ki morajo biti končani prej
  vzporedno?: string[]; // ključi korakov ali DRUGI_IZDELKI
  cakanjeDlje?: boolean; // po tem koraku se recept nadaljuje naslednji dan (velja za vsak korak, ne samo čakanje)
}

/** Stroj (Dopolnilo 3 G). */
export interface Oprema {
  id: string;
  ime: string;
  ureNaDan: number;
  nadomestekId: string | null;
  aktivna: boolean;
  vrsta?: "ozko_grlo" | "pribor"; // planer upošteva samo ozka grla
  kapaciteta?: number | null;
  enota?: string | null;
}

/** Vsebina recepta, kot jo ureja admin (brez id-ja in verzije). */
export interface ReceptVsebina {
  stevilka: number | null;
  ime: string;
  kategorija: string | null;
  osnovnaSarzaG: number;
  izgubePct: number;
  rokUporabeDni: number | null;
  shranjevanje: string | null;
  skladisce?: Skladisce | null;
  alergeni: string[];
  stdCasPripravaMin: number;
  stdCasDeloMin: number;
  stdCasPospravljanjeMin: number;
  aktiven: boolean;
  sestavine: Sestavina[];
  pripomocki: string[];
  kktPredZacetkom: string[];
  embalaza: Embalaza[];
  koraki: Korak[];
  prevodi?: Partial<Record<Jezik, PrevodRecepta>>;
  /** Privzeta delovna vloga lastnika naloge (neobvezno). */
  lastnikVlogaId?: string | null;
  vrstaNaloge?: VrstaNaloge | null;
  sarzaMinKg?: number | null; // kg, > 0
  sarzaMaxKg?: number | null; // kg, > 0
  najzgodnejeDan?: number | null; // 1 = ponedeljek … 7 = nedelja
  skupina?: string | null; // recepti z isto skupino plan dela isti dan (npr. "Ribež")
}

export const VRSTE_NALOG = ["fiksna", "ciklicna", "po_potrebi"] as const;
export type VrstaNaloge = (typeof VRSTE_NALOG)[number];

export interface Recept extends ReceptVsebina {
  id: string;
  trenutnaVerzija: number;
}

export interface ReceptPovzetek {
  id: string;
  stevilka: number | null;
  ime: string;
  kategorija: string | null;
  skupina?: string | null;
  shranjevanje: string | null;
  aktiven: boolean;
  prevodi: Recept["prevodi"];
}

export interface ReceptVerzija {
  verzija: number;
  vsebina: ReceptVsebina;
  spremenilId: string | null;
  cas: string; // ISO
}

// --- Surovine (šifrant) -----------------------------------------------------

export interface Surovina {
  id: string;
  ime: string; // slovensko
  enota: "g" | "kos";
  kategorija: string | null;
  alergeni: string[];
  opomba: string | null;
  prevodi: Partial<Record<Jezik, string>>; // ime v drugih jezikih (Dopolnilo 2)
  aktivna: boolean; // neaktivna = v arhivu (ni več za nove recepte)
  vrsta: VrstaSurovine;
  /** Velikost enega pakiranja v osnovni enoti (g ali kos); null = ni vpisano (naročilo brez zaokroževanja). */
  pakiranje: number | null;
}

/** Embalaža in nalepke so v šifrantu kot surovine s ceno na kos. */
export const VRSTE_SUROVINE = ["surovina", "embalaza", "nalepka"] as const;
export type VrstaSurovine = (typeof VRSTE_SUROVINE)[number];

export type PodatkiSurovine = Omit<Surovina, "id" | "aktivna" | "vrsta" | "pakiranje"> & {
  vrsta?: VrstaSurovine;
  pakiranje?: number | null;
};

/**
 * Nabavna cena surovine (Dopolnilo 2). Vsak vnos je trajen, nova cena doda nov zapis.
 * Cena je na osnovno enoto surovine: evro na gram (surovine v g) ali evro na kos.
 * Zaslon cene v g prikaže na kg (× 1000).
 */
export interface CenaSurovine {
  id: string;
  surovinaId: string;
  cenaNaEnoto: number;
  veljaOd: string; // YYYY-MM-DD
  dobavitelj: string | null;
  vnesel: string | null; // ime osebe
  vneseno: string; // ISO čas vnosa
}

// --- Izvedbe ----------------------------------------------------------------

/** Naročilo količine (glej src/lib/preracun.ts). */
export interface NarociloKolicine {
  nacin: "sarze" | "kg" | "embalaza";
  sarze?: number;
  kg?: number;
  kosi: Record<string, number>;
}

export interface IzvedbaPodatki {
  id: string;
  uporabnikId: string;
  receptId: string;
  receptVerzija: number;
  planNalogaId: string | null;
  faktor: number;
  narocilo: NarociloKolicine;
  planiranoG: number;
  status: "priprava" | "delo" | "na_cakanju" | "zakljucek" | "koncano" | "preklicano";
  zacetek: number; // ms
  konec: number | null;
  izplenKosi: Record<string, number> | null;
  izplenG: number | null;
  izplenPct: number | null;
  komentar: string | null;
}

/** Dogodek iz dnevnika izvedbe, kot je shranjen (vsebina je v `podatki`). */
export interface ShranjenDogodek {
  id: string;
  zapSt: number;
  vrsta: string;
  podatki: Record<string, unknown>;
  cas: number; // ms
}

// --- Odstopanja (»Ni OK« pri KKT) ---------------------------------------------

export interface Odstopanje {
  id: string; // id dogodka iz naprave
  korakSt: number | null; // null = KKT pred začetkom
  kkt: string;
  vrednost: number | null;
  meja: MejaKkt | null;
  narobe: string;
  ukrep: string;
  cas: number; // ms
}

export interface OdstopanjePrikaz extends Odstopanje {
  izvedbaId: string;
  izvedbaZacetek: number;
  uporabnikIme: string;
  receptIme: string;
}

// --- Odpisi -----------------------------------------------------------------

export type RazlogOdpisa = "pokvarjeno" | "pretecen_rok" | "napaka" | "test" | "degustacija" | "drugo";

/** »drugo« (ni na seznamu) se nikoli ne odšteje od zaloge. */
export type VrstaOdpisa = "surovina" | "izdelek" | "drugo";

export interface Odpis {
  id: string;
  datum: string; // ISO
  uporabnikId: string;
  izvedbaId: string | null;
  izdelekAliSurovina: string;
  vrsta: VrstaOdpisa | null; // null: star vpis s prostim besedilom (prepozna se po imenu)
  surovinaId: string | null;
  kolicina: number;
  enota: "g" | "kos";
  razlog: RazlogOdpisa;
  opomba: string | null;
}

export interface MoznostiOdpisa {
  surovine: { id: string; ime: string; enota: "g" | "kos" }[];
  izdelki: { id: string; ime: string }[];
}

/** Odpis za seznam: z imenom osebe in recepta (če je bil med receptom). */
export interface OdpisPrikaz extends Odpis {
  uporabnikIme: string;
  receptIme: string | null;
}

// --- Plan dela --------------------------------------------------------------

export type StatusNaloge = "odprto" | "prevzeto" | "v_delu" | "na_cakanju" | "koncano";

export interface PlanNaloga {
  id: string;
  datum: string; // YYYY-MM-DD (Europe/Ljubljana)
  vrstniRed: number;
  receptId: string | null;
  receptIme: string | null;
  besedilo: string | null;
  narocilo: NarociloKolicine | null; // vnaprej vpisana količina (lahko prazna)
  opomba: string | null;
  status: StatusNaloge;
  prevzelId: string | null;
  prevzelIme: string | null;
  prevzelCas: number | null;
  koncalId: string | null;
  koncalIme: string | null;
  koncalCas: number | null;
  arhivirano: number | null; // ms; arhivirane naloge niso v planu, ostanejo v zgodovini
  fiksnaNalogaId: string | null; // če je nastala iz fiksne naloge
  vlogaId: string | null; // vloga lastnika iz recepta ob nastanku naloge
  vlogaIme: string | null;
  privzetiLastnikId: string | null; // kdo je bil lastnik, ko je naloga dobila izvajalca
  privzetiLastnikIme: string | null;
  vrsta: "obhod" | "izdaja" | null; // posebni nalogi; null = recept ali prosta naloga
  narociloKupcaId: string | null; // pri »izdaja«
  stetje: Stetje | null; // pri končanem obhodu
}

/** Predloga, ki se vsak teden samodejno doda v plan. */
export interface FiksnaNaloga {
  id: string;
  danVTednu: number; // 1 = ponedeljek … 7 = nedelja
  receptId: string | null;
  receptIme: string | null;
  besedilo: string | null;
  narocilo: NarociloKolicine | null;
  opomba: string | null;
  aktivna: boolean;
  vrsta?: "obhod" | null;
  tedenCikla?: number | null; // null = vsak teden; 1..52 = samo v tem tednu cikla
  poPotrebi?: boolean; // izdelava, ki lahko odpade (privzeto ne)
}

export type NovaFiksnaNaloga = Omit<FiksnaNaloga, "id" | "receptIme" | "aktivna">;
// (vrsta pri fiksni nalogi: samo »obhod«)

export interface NovaPlanNaloga {
  datum: string;
  vrsta?: PlanNaloga["vrsta"];
  narociloKupcaId?: string | null;
  receptId: string | null;
  besedilo: string | null;
  narocilo: NarociloKolicine | null;
  opomba: string | null;
}

export interface SpremembaNaloge {
  status?: StatusNaloge;
  prevzelId?: string | null;
  koncalId?: string | null;
  privzetiLastnikId?: string | null;
  narocilo?: NarociloKolicine | null;
}

// --- Rezultati ---------------------------------------------------------------

/** Končana izvedba z vsem, kar rabimo za rezultate (časi iz korakov in pavz). */
export interface IzvedbaZaRezultate {
  izvedba: IzvedbaPodatki;
  uporabnikIme: string;
  receptIme: string;
  koraki: { korakSt?: number | null; faza: Faza; zacetek: number; konec: number | null }[];
  pavze: { vrsta: string; zacetek: number; konec: number | null }[];
  odpisG: number;
  odpisKos: number;
  /** Število pomočnikov; prazno = izvedba nima tega podatka. Dopolni ga stran Meritve. */
  pomocnikov?: number | null;
}

/** Meritev koraka, uvožena iz tabele (Dopolnilo 3 U); ni izvedba v aplikaciji. */
export interface UvozenaMeritev {
  meritevId: string;
  korakKljuc: string;
  receptId: string;
  verzija: number; // verzija recepta ob prvem uvozu
  datum: string | null; // YYYY-MM-DD
  minute: number; // neto čas za celotno količino
  faktor: number; // faktor šarže
}

export interface Kupec {
  id: string;
  ime: string;
  opomba: string | null;
  aktiven: boolean; // neaktiven = v arhivu
}

/**
 * Vnos v ceniku: prodajna cena izdelka na enoto embalaže. Vnosi se ne brišejo,
 * velja najnovejši po datumu. »Kaj če« cena nima kupca (izdelek, ki ga ne prodajamo).
 */
export interface CenikVnos {
  id: string;
  kupecId: string | null;
  receptId: string;
  embalazaKljuc: string;
  cenaEur: number;
  veljaOd: string; // YYYY-MM-DD
  kajCe: boolean;
  vnesel: string | null; // ime osebe
  vneseno: string; // ISO
}

/** Potrditev plana za teden (zgodovina; velja najnovejša). */
export interface PotrditevTedna {
  id: string;
  teden: string; // ponedeljek, YYYY-MM-DD
  podpis: string;
  posnetek: unknown;
  potrdil: string | null; // ime osebe
  potrjeno: string; // ISO
}

export type StatusNarocila = "odprto" | "zaprto" | "preklicano";

/** Naročilo stranke: količina je v enotah embalaže (npr. 20 omačnic). */
export interface NarociloKupca {
  id: string;
  kupecId: string;
  receptId: string;
  embalazaKljuc: string;
  kolicina: number;
  rok: string | null; // YYYY-MM-DD
  opomba: string | null;
  status: StatusNarocila;
  ustvaril: string | null;
  ustvarjeno: string; // ISO
  izdano: number; // seštevek izdaj (brez stornov) za to naročilo
}

/** Izdaja kupcu. Negativna količina = storno prejšnje izdaje (stornoOd). */
export interface Izdaja {
  id: string;
  kupecId: string;
  receptId: string;
  embalazaKljuc: string;
  kolicina: number;
  datum: string; // YYYY-MM-DD
  narociloId: string | null;
  stornoOd: string | null;
  opomba: string | null;
  vnesel: string | null; // ime osebe
  vneseno: string; // ISO
}

/** Shranjen posnetek stroška izvedbe; vsebina je { planiran, dejanski } (glej lib/strosek.ts). */
export interface PosnetekStroska {
  izvedbaId: string;
  izracunano: string; // ISO
  strosek: unknown;
}

export interface FilterRezultatov {
  od: string; // ISO (vključno)
  do_: string; // ISO (izključno)
  uporabnikId: string | null;
  receptId: string | null;
}
