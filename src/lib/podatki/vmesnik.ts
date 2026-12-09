import type {
  Jezik,
  FilterRezultatov,
  IzvedbaZaRezultate,
  FiksnaNaloga,
  NovaFiksnaNaloga,
  PodatkiSurovine,
  Surovina,
  NovaPlanNaloga,
  PlanNaloga,
  SpremembaNaloge,
  Faza,
  IzvedbaPodatki,
  NarociloKolicine,
  Odpis,
  OdpisPrikaz,
  ShranjenDogodek,
  Recept,
  ReceptPovzetek,
  ReceptVerzija,
  ReceptVsebina,
  Uporabnik,
  Vloga,
} from "./tipi";

/**
 * Ena podatkovna plast za celo aplikacijo.
 * Izvedbi: lokalna (SQLite na računalniku) in kasneje Supabase.
 * Vse funkcije tečejo samo na strežniku.
 */
export interface Podatki {
  // --- Uporabniki -----------------------------------------------------------
  seznamUporabnikov(): Promise<Uporabnik[]>;
  uporabnikPoId(id: string): Promise<Uporabnik | null>;
  /** Poišče aktivnega uporabnika s tem PIN-om (primerja s hashi). */
  uporabnikPoPinu(pin: string): Promise<Uporabnik | null>;
  /** Vrže napako, če PIN ni 4 števke ali ga že ima drug uporabnik. */
  ustvariUporabnika(v: { ime: string; vloga: Vloga; pin: string }): Promise<Uporabnik>;
  /** Spremeni ime, vlogo ali aktivnost (arhiv namesto brisanja). */
  posodobiUporabnika(id: string, v: { ime?: string; vloga?: Vloga; aktiven?: boolean }): Promise<Uporabnik>;
  /** Nov PIN; vrže napako, če ni 4 števke ali ga ima že nekdo drug. */
  nastaviPin(id: string, pin: string): Promise<void>;
  nastaviJezik(id: string, jezik: Jezik): Promise<void>;

  // --- Omejitev poskusov prijave -------------------------------------------
  /** Vrne čas (ISO), do kdaj je prijava zaklenjena, ali null. */
  prijavaZaklenjenaDo(kljuc: string): Promise<string | null>;
  zabeleziNapacnoPrijavo(kljuc: string): Promise<void>;
  /** Število napačnih poskusov od zadnjega zaklepa ali uspešne prijave. */
  steviloNapacnihPrijav(kljuc: string): Promise<number>;
  pocistiPoskusePrijave(kljuc: string): Promise<void>;

  // --- Recepti --------------------------------------------------------------
  seznamReceptov(): Promise<ReceptPovzetek[]>;
  receptPoId(id: string): Promise<Recept | null>;
  /** Shrani recept kot novo verzijo. Brez id-ja ustvari nov recept. */
  shraniRecept(vsebina: ReceptVsebina, spremenilId: string | null, id?: string): Promise<Recept>;
  verzijeRecepta(id: string): Promise<ReceptVerzija[]>;
  /** Vsebina recepta, kot je bila v dani verziji (za izvedbo – HACCP). */
  receptVerzija(receptId: string, verzija: number): Promise<ReceptVsebina | null>;

  // --- Surovine (šifrant) -----------------------------------------------------
  /** Vse surovine (tudi arhivirane), po imenu. */
  seznamSurovin(): Promise<Surovina[]>;
  /** Vrže napako, če surovina s tem imenom že obstaja. */
  dodajSurovino(v: PodatkiSurovine): Promise<Surovina>;
  posodobiSurovino(id: string, v: Partial<PodatkiSurovine> & { aktivna?: boolean }): Promise<Surovina>;

  // --- Izvedbe --------------------------------------------------------------
  ustvariIzvedbo(v: NovaIzvedba): Promise<string>;
  izvedbaPoId(id: string): Promise<IzvedbaPodatki | null>;
  dogodkiIzvedbe(izvedbaId: string): Promise<ShranjenDogodek[]>;
  /** Doda dogodke; že shranjene (isti id) preskoči. Vrne število novih. */
  dodajDogodke(izvedbaId: string, dogodki: ShranjenDogodek[]): Promise<number>;
  /** Zapiše izračunane podatke izvedbe (status, izplen, koraki, pavze). */
  shraniIzracunIzvedbe(izvedbaId: string, v: IzracunIzvedbe): Promise<void>;
  /** Zadnja končana izvedba recepta (za predlog količine). */
  zadnjaIzvedbaRecepta(receptId: string): Promise<IzvedbaPodatki | null>;
  /** Izvedbe uporabnika, ki še niso končane ali preklicane. */
  odprteIzvedbeUporabnika(uporabnikId: string): Promise<IzvedbaPodatki[]>;
  /** Končane izvedbe (po času konca, najnovejše prve) s koraki, pavzami in odpisi. */
  koncaneIzvedbe(f: FilterRezultatov): Promise<IzvedbaZaRezultate[]>;

  // --- Plan dela -----------------------------------------------------------
  /** Nearhivirane naloge od datuma do datuma (vključno), urejene po dnevu in vrstnem redu. */
  planNaloge(od: string, do_: string): Promise<PlanNaloga[]>;
  planNalogaPoId(id: string): Promise<PlanNaloga | null>;
  dodajPlanNalogo(v: NovaPlanNaloga): Promise<string>;
  /** »Odstrani« iz plana: naloga se samo arhivira (Dopolnilo 1 – nič se ne briše). */
  arhivirajPlanNalogo(id: string, uporabnikId: string): Promise<void>;
  /** Prevzem: uspe samo, če je naloga še odprta (dva hkrati -> samo eden). */
  prevzemiNalogo(id: string, uporabnikId: string): Promise<boolean>;
  posodobiNalogo(id: string, s: SpremembaNaloge): Promise<void>;
  /** Nastavi dan in vrstni red nalog (premikanje v tedenskem planu). */
  razporediDan(datum: string, ids: string[]): Promise<void>;

  // --- Fiksne naloge ----------------------------------------------------------
  seznamFiksnih(): Promise<FiksnaNaloga[]>;
  dodajFiksno(v: NovaFiksnaNaloga): Promise<string>;
  nastaviFiksnoAktivno(id: string, aktivna: boolean): Promise<void>;
  /** Doda nalogo iz fiksne na ta dan, če je tam še ni bilo (tudi arhivirane). Vrne true, če je dodana. */
  dodajIzFiksne(f: FiksnaNaloga, datum: string): Promise<boolean>;

  // --- Odpisi ---------------------------------------------------------------
  dodajOdpis(v: Omit<Odpis, "id" | "datum">): Promise<Odpis>;
  odpisiIzvedbe(izvedbaId: string): Promise<Odpis[]>;
  /** Odpisi med dvema časoma (ISO, [od, do)), po želji samo ene osebe; najnovejši prvi. */
  odpisiObdobja(od: string, do_: string, uporabnikId: string | null): Promise<OdpisPrikaz[]>;
}

export interface NovaIzvedba {
  uporabnikId: string;
  receptId: string;
  receptVerzija: number;
  planNalogaId: string | null;
  faktor: number;
  narocilo: NarociloKolicine;
  planiranoG: number;
  zacetek: number; // ms
}

export interface IzracunIzvedbe {
  uporabnikId: string;
  status: IzvedbaPodatki["status"];
  konec: number | null;
  izplenKosi: Record<string, number> | null;
  izplenG: number | null;
  izplenPct: number | null;
  komentar: string | null;
  koraki: { korakSt: number | null; faza: Faza; zacetek: number; konec: number | null; kkt: string[] | null }[];
  pavze: { vrsta: "malica" | "pavza" | "drugo" | "cakanje"; zacetek: number; konec: number | null; razlog?: string }[];
}

export const MAKS_NAPACNIH_PRIJAV = 5;
export const ZAKLEP_PRIJAVE_MS = 60_000;
