// Podatkovni tipi aplikacije. Zasloni uporabljajo samo te tipe,
// nikoli neposredno tabel baze – tako lahko lokalno bazo zamenja Supabase.

export type Vloga = "admin" | "uporabnik";

export type Jezik = "sl" | "en" | "hi";
export const JEZIKI: Jezik[] = ["sl", "en", "hi"];

export interface Uporabnik {
  id: string;
  ime: string;
  vloga: Vloga;
  aktiven: boolean;
  jezik: Jezik;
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
  kolicinaG: number; // za osnovno šaržo
}

export interface Embalaza {
  kljuc: string; // npr. vrecka_kt, omacnica
  ime: string;
  vsebinaG: number;
  kupec: string; // npr. Taprav, KT
  prioriteta: number; // vrstni red polnjenja: manjše = prej
  nalepka: boolean;
}

export interface Korak {
  id?: string;
  faza: Faza;
  besedilo: string; // lahko vsebuje {spremenljivke}
  pogoj: string | null; // npr. "st_vreck_kt > 0"
  timerMin: number | null;
  videoUrl: string | null;
  stdCasMin: number | null;
  kkt: string[]; // KKT preverjanja v koraku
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
}

export interface Recept extends ReceptVsebina {
  id: string;
  trenutnaVerzija: number;
}

export interface ReceptPovzetek {
  id: string;
  stevilka: number | null;
  ime: string;
  kategorija: string | null;
  aktiven: boolean;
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
}

export type PodatkiSurovine = Omit<Surovina, "id" | "aktivna">;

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

// --- Odpisi -----------------------------------------------------------------

export type RazlogOdpisa = "pokvarjeno" | "pretecen_rok" | "napaka" | "test" | "degustacija" | "drugo";

export interface Odpis {
  id: string;
  datum: string; // ISO
  uporabnikId: string;
  izvedbaId: string | null;
  izdelekAliSurovina: string;
  kolicina: number;
  enota: "g" | "kos";
  razlog: RazlogOdpisa;
  opomba: string | null;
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
}

export type NovaFiksnaNaloga = Omit<FiksnaNaloga, "id" | "receptIme" | "aktivna">;

export interface NovaPlanNaloga {
  datum: string;
  receptId: string | null;
  besedilo: string | null;
  narocilo: NarociloKolicine | null;
  opomba: string | null;
}

export interface SpremembaNaloge {
  status?: StatusNaloge;
  prevzelId?: string | null;
  koncalId?: string | null;
}

// --- Rezultati ---------------------------------------------------------------

/** Končana izvedba z vsem, kar rabimo za rezultate (časi iz korakov in pavz). */
export interface IzvedbaZaRezultate {
  izvedba: IzvedbaPodatki;
  uporabnikIme: string;
  receptIme: string;
  koraki: { faza: Faza; zacetek: number; konec: number | null }[];
  pavze: { vrsta: string; zacetek: number; konec: number | null }[];
  odpisG: number;
  odpisKos: number;
}

export interface FilterRezultatov {
  od: string; // ISO (vključno)
  do_: string; // ISO (izključno)
  uporabnikId: string | null;
  receptId: string | null;
}
