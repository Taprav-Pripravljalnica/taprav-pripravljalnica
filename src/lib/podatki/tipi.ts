// Podatkovni tipi aplikacije. Zasloni uporabljajo samo te tipe,
// nikoli neposredno tabel baze – tako lahko lokalno bazo zamenja Supabase.

export type Vloga = "admin" | "uporabnik";

export interface Uporabnik {
  id: string;
  ime: string;
  vloga: Vloga;
  aktiven: boolean;
}

export type Faza = "priprava" | "delo" | "pospravljanje";

export interface Sestavina {
  kljuc: string; // ime spremenljivke v besedilu korakov, npr. kisla_smetana
  ime: string;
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
