import type {
  Jezik,
  FilterRezultatov,
  IzvedbaZaRezultate,
  FiksnaNaloga,
  NovaFiksnaNaloga,
  CenaSurovine,
  CenikVnos,
  PotrditevTedna,
  Izdaja,
  NarociloKupca,
  StatusNarocila,
  Kupec,
  Nastavitve,
  PosnetekStroska,
  PodatkiSurovine,
  Surovina,
  NovaPlanNaloga,
  PlanNaloga,
  SpremembaNaloge,
  Faza,
  IzvedbaPodatki,
  NarociloKolicine,
  Odpis,
  PushNarocnina,
  OdpisPrikaz,
  Odstopanje,
  OdstopanjePrikaz,
  Stetje,
  ShranjenDogodek,
  Recept,
  ReceptPovzetek,
  ReceptVerzija,
  ReceptVsebina,
  Pravica,
  Uporabnik,
  Vloga,
  DelovnaVloga,
  Oprema,
  UvozenaMeritev,
  Osnutek,
  OsnutekNaloga,
  Urnik,
  Odsotnost,
  Zaprtje,
  NovaNapaka,
  NovaTezava,
  Napaka,
  Tezava,
  ZalogaVnos,
  CiljZaloge,
} from "./tipi";

/**
 * Ena podatkovna plast za celo aplikacijo (Postgres: na spletu Supabase, lokalno in v testih PGlite).
 * Vse funkcije tečejo samo na strežniku.
 */
export interface Podatki {
  /** Vpisi prek podane plasti uspejo vsi skupaj ali nobeden. V storitvah uporabi vTransakciji() iz index.ts. */
  transakcija<T>(fn: (p: Podatki) => Promise<T>): Promise<T>;

  // --- Uporabniki -----------------------------------------------------------
  seznamUporabnikov(): Promise<Uporabnik[]>;
  /** Za preverjanje seje: uporabnik in hash njegovega PIN-a (hash ne sme v `Uporabnik`). Samo za `seja.ts`. */
  uporabnikZaSejo(id: string): Promise<{ uporabnik: Uporabnik; pinHash: string } | null>;
  uporabnikPoId(id: string): Promise<Uporabnik | null>;
  /** Poišče aktivnega uporabnika s tem PIN-om (primerja s hashi). */
  uporabnikPoPinu(pin: string): Promise<Uporabnik | null>;
  /** Vrže napako, če PIN ni 4 števke ali ga že ima drug uporabnik. */
  ustvariUporabnika(v: { ime: string; vloga: Vloga; pin: string }): Promise<Uporabnik>;
  /** Spremeni ime, vlogo, pravice ali aktivnost (arhiv namesto brisanja). Neznane pravice se zavržejo. */
  posodobiUporabnika(
    id: string,
    v: { ime?: string; vloga?: Vloga; aktiven?: boolean; pravice?: Pravica[]; delovneVloge?: string[] },
  ): Promise<Uporabnik>;
  /** Nov PIN; vrže napako, če ni 4 števke ali ga ima že nekdo drug. */
  nastaviPin(id: string, pin: string): Promise<void>;
  nastaviJezik(id: string, jezik: Jezik): Promise<void>;

  // --- Oprema -------------------------------------------------------------
  /** Vsi stroji (tudi arhivirani), po vrstnem redu nastanka. */
  seznamOpreme(): Promise<Oprema[]>;

  // Uvoz iz tabele MERITVE
  uvozPovezave(): Promise<{ izdelekId: string; receptId: string }[]>;
  shraniUvozPovezavo(izdelekId: string, receptId: string): Promise<void>;
  uvozeneMeritve(receptId: string): Promise<UvozenaMeritev[]>;
  /** Ista meritev in korak: posodobi čas, verzija ostane od prvega uvoza. */
  shraniUvozeneMeritve(m: UvozenaMeritev[]): Promise<void>;
  /** Brez id doda nov stroj, z id ga spremeni. */
  shraniOpremo(v: Omit<Oprema, "id">, id?: string): Promise<string>;

  // --- Delovne vloge in urnik ---------------------------------------------
  /** Vse vloge (tudi arhivirane), po vrstnem redu nastanka. */
  seznamVlog(): Promise<DelovnaVloga[]>;
  /** Vrže napako, če vloga s tem imenom že obstaja. */
  dodajVlogo(ime: string): Promise<DelovnaVloga>;
  posodobiVlogo(id: string, v: { ime?: string; aktivna?: boolean }): Promise<void>;
  /** Veljavni (nearhivirani) urniki. */
  seznamUrnikov(): Promise<Urnik[]>;
  dodajUrnik(v: Omit<Urnik, "id">): Promise<string>;
  arhivirajUrnik(id: string): Promise<void>;
  /** Nepreklicane odsotnosti, ki se končajo na dan `od` ali pozneje; po začetku. */
  seznamOdsotnosti(od: string): Promise<Odsotnost[]>;
  dodajOdsotnost(v: Omit<Odsotnost, "id"> & { vneselId: string }): Promise<string>;
  prekliciOdsotnost(id: string): Promise<void>;
  /** Nepreklicana zaprtja in posebni dnevi, ki se končajo na dan `od` ali pozneje; po začetku. */
  seznamZaprtij(od: string): Promise<Zaprtje[]>;
  dodajZaprtje(v: Omit<Zaprtje, "id"> & { vneselId: string }): Promise<string>;
  prekliciZaprtje(id: string): Promise<void>;

  // --- Težave (gumb »Javi težavo«) ------------------------------------------
  /** Vrne id; čas določi strežnik. */
  dodajTezavo(v: NovaTezava): Promise<string>;
  /** Nerešene, najstarejše prve. */
  odprteTezave(): Promise<Tezava[]>;

  // --- Samodejno zabeležene zrušitve zaslona --------------------------------
  /** Vrne id; čas določi strežnik. */
  dodajNapako(v: NovaNapaka): Promise<string>;
  /** Neobravnavane, najstarejše prve. */
  odprteNapake(): Promise<Napaka[]>;

  // --- Omejitev poskusov prijave -------------------------------------------
  /** Vrne čas (ISO), do kdaj je prijava zaklenjena, ali null. */
  prijavaZaklenjenaDo(kljuc: string, zdaj?: number): Promise<string | null>;
  /**
   * Rezervira poskus (z enim stavkom, PREDEN se PIN preveri): vrne null, če je zaklenjeno.
   * Peti zaporedni poskus zaklene za 1 minuto, vsak naslednji za dvakrat dlje (največ 15 minut);
   * `zaklenjenoDo` je nastavljen, če je zaklep nastal s tem poskusom.
   */
  rezervirajPoskusPrijave(kljuc: string, zdaj?: number): Promise<{ napacni: number; zaklenjenoDo: string | null } | null>;
  /** Število zaporednih poskusov od zadnje uspešne prijave. */
  steviloNapacnihPrijav(kljuc: string): Promise<number>;
  pocistiPoskusePrijave(kljuc: string): Promise<void>;

  // --- Recepti --------------------------------------------------------------
  seznamReceptov(): Promise<ReceptPovzetek[]>;
  receptPoId(id: string): Promise<Recept | null>;
  /** Več receptov naenkrat (na strežniku fiksno število poizvedb). Neobstoječi id manjka, podvojen šteje enkrat. */
  receptiPoIdih(ids: readonly string[]): Promise<Map<string, Recept>>;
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
  // --- Tedenski seznam surovin ---------------------------------------------
  /** Vsi vnosi zaloge (inventure in prejemi), po času naraščajoče. */
  zalogaVnosi(): Promise<ZalogaVnos[]>;
  /** Doda vnos zaloge; false, če je ta potrditevId že prejet (nič se ne shrani). */
  shraniZalogaVnos(v: ZalogaVnos, uporabnikId: string): Promise<boolean>;
  /** Ciljne zaloge: veljavni (zadnji) vnos po izdelku (recept + embalaža). */
  cilji(): Promise<CiljZaloge[]>;
  /** Doda nov vnos cilja; stari ostanejo. */
  shraniCilj(c: CiljZaloge, uporabnikId: string): Promise<void>;
  /** Doda potrditev plana za teden; stare ostanejo. */
  potrdiTeden(v: { teden: string; podpis: string; posnetek: unknown; potrdilId: string }): Promise<PotrditevTedna>;
  /** Potrditve tedna, najnovejša prva. */
  potrditveTedna(teden: string): Promise<PotrditevTedna[]>;
  /** Zadnji osnutek plana za teden. */
  osnutek(teden: string): Promise<Osnutek | null>;
  /** Nov osnutek tedna; starejši ostanejo. */
  dodajOsnutek(teden: string, naloge: OsnutekNaloga[], uporabnikId: string): Promise<void>;
  /** Spremeni naloge osnutka; false, če je že potrjen. */
  posodobiOsnutek(id: string, naloge: OsnutekNaloga[]): Promise<boolean>;
  /** Označi osnutek kot potrjen; false, če je že. */
  potrdiOsnutek(id: string, uporabnikId: string): Promise<boolean>;

  // --- Naročila strank in izdaje ------------------------------------------
  /** Vsa naročila (novejša najprej), z do zdaj izdano količino. */
  seznamNarocil(): Promise<NarociloKupca[]>;
  dodajNarocilo(v: {
    kupecId: string;
    receptId: string;
    embalazaKljuc: string;
    kolicina: number;
    rok: string | null;
    opomba: string | null;
    ustvarilId: string;
  }): Promise<NarociloKupca>;
  nastaviStatusNarocila(id: string, status: StatusNarocila): Promise<NarociloKupca>;
  /** Vse izdaje, najnovejše (po datumu, nato vnosu) najprej. */
  seznamIzdaj(): Promise<Izdaja[]>;
  dodajIzdajo(v: {
    kupecId: string;
    receptId: string;
    embalazaKljuc: string;
    kolicina: number;
    datum: string;
    narociloId: string | null;
    opomba: string | null;
    vneselId: string;
  }): Promise<Izdaja>;
  /** Doda storno vnos (negativna količina). Vrže napako, če je izdaja že stornirana ali je sama storno. */
  stornirajIzdajo(id: string, vneselId: string): Promise<Izdaja>;

  // --- Kupci in ceniki ----------------------------------------------------
  /** Vsi kupci (tudi arhivirani), po imenu. */
  seznamKupcev(): Promise<Kupec[]>;
  /** Vrže napako, če kupec s tem imenom že obstaja. */
  dodajKupca(v: { ime: string; opomba: string | null }): Promise<Kupec>;
  posodobiKupca(id: string, v: { ime?: string; opomba?: string | null; aktiven?: boolean }): Promise<Kupec>;
  /** Vsi vnosi cenikov, najnovejši (po datumu velja od, nato vnosu) najprej. */
  cenikVnosi(): Promise<CenikVnos[]>;
  dodajCenikVnos(v: {
    kupecId: string | null;
    receptId: string;
    embalazaKljuc: string;
    cenaEur: number;
    veljaOd: string;
    kajCe: boolean;
    vneselId: string;
  }): Promise<CenikVnos>;
  /** Doda nov posnetek stroška izvedbe (stari ostanejo). */
  shraniPosnetekStroska(izvedbaId: string, strosek: unknown, izracunalId: string | null): Promise<void>;
  /** Najnovejši posnetek stroška za vsako od izvedb (izvedbe brez posnetka ni v rezultatu). */
  posnetkiStroskov(izvedbaIds: string[]): Promise<Record<string, PosnetekStroska>>;
  nastavitve(): Promise<Nastavitve>;
  shraniNastavitve(v: Nastavitve, uporabnikId: string): Promise<Nastavitve>;
  /** Ročno nastavljena privzeta količina recepta; null = ni nastavljena (velja zadnja narejena). */
  privzetaKolicina(receptId: string): Promise<NarociloKolicine | null>;
  shraniPrivzetoKolicino(receptId: string, narocilo: NarociloKolicine | null, uporabnikId: string): Promise<void>;
  /** Vse cene vseh surovin, najnovejše (po datumu veljavnosti, nato vnosu) najprej. */
  ceneSurovin(): Promise<CenaSurovine[]>;
  /** Doda novo ceno (stare ostanejo). cenaNaEnoto = € na g ali € na kos. */
  dodajCenoSurovine(v: {
    surovinaId: string;
    cenaNaEnoto: number;
    veljaOd: string;
    dobavitelj: string | null;
    vneselId: string;
  }): Promise<CenaSurovine>;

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
  /** Končana izvedba naloge v planu (najnovejša; razveljavljena ne šteje). */
  koncanaIzvedbaNaloge(nalogaId: string): Promise<IzvedbaPodatki | null>;
  /** Izvedba naloge v planu, ki še teče (ni končana ali preklicana). */
  odprtaIzvedbaNaloge(nalogaId: string): Promise<IzvedbaPodatki | null>;
  /** Večdnevni recept nadaljuje druga oseba. */
  predajIzvedbo(izvedbaId: string, uporabnikId: string): Promise<void>;
  /** Izvedbe uporabnika, ki še niso končane ali preklicane. */
  odprteIzvedbeUporabnika(uporabnikId: string): Promise<IzvedbaPodatki[]>;
  /** Končane izvedbe (po času konca, najnovejše prve) s koraki, pavzami in odpisi. */
  koncaneIzvedbe(f: FilterRezultatov): Promise<IzvedbaZaRezultate[]>;
  /** Samo to, kar rabi zaloga izdelkov: vse končane izvedbe (najnovejše prve), brez korakov, pavz in odpisov. */
  izvedbeZaZalogo(): Promise<{ id: string; konec: number; receptId: string; izplenKosi: Record<string, number> | null }[]>;
  /** Kratek podpis stanja, ki ga plan dela prikaže (en niz): če se ne spremeni, osveževanje ni potrebno. `od` = datum v prikazanem tednu. */
  podpisPlana(od: string): Promise<string>;

  // --- Plan dela -----------------------------------------------------------
  /** Nearhivirane naloge od datuma do datuma (vključno), urejene po dnevu in vrstnem redu. */
  planNaloge(od: string, do_: string): Promise<PlanNaloga[]>;
  planNalogaPoId(id: string): Promise<PlanNaloga | null>;
  dodajPlanNalogo(v: NovaPlanNaloga): Promise<string>;
  /** »Odstrani« iz plana: naloga se samo arhivira (Dopolnilo 1 – nič se ne briše). */
  arhivirajPlanNalogo(id: string, uporabnikId: string): Promise<void>;
  /** Vse izvedbe naloge prekliče (tudi končane): ostanejo zapisane, a nikjer ne štejejo. */
  razveljaviIzvedbeNaloge(nalogaId: string, uporabnikId: string): Promise<void>;
  /** Prevzem: uspe samo, če je naloga še odprta (dva hkrati -> samo eden). */
  prevzemiNalogo(id: string, uporabnikId: string): Promise<boolean>;
  /**
   * Zaklene vrstico do konca transakcije (select … for update); drug hkraten klic počaka in nato vidi novo stanje.
   * Vrstni red zaklepanja povsod: najprej naloga, nato izvedba. Vrne false, če vrstice ni.
   */
  zakleniVrstico(tabela: "plan_naloge" | "izvedbe", id: string): Promise<boolean>;
  posodobiNalogo(id: string, s: SpremembaNaloge): Promise<void>;
  /** Nastavi dan in vrstni red nalog (premikanje v tedenskem planu). */
  razporediDan(datum: string, ids: string[]): Promise<void>;

  /** Vsa štetja (tudi iz arhiviranih nalog – štetje je dejstvo). */
  stetja(): Promise<Stetje[]>;
  /** Shrani štetje pri nalogi obhoda; false, če je že shranjeno. */
  shraniStetje(nalogaId: string, stetje: Stetje): Promise<boolean>;
  /** Nearhivirana naloga »Pripravi izdajo« za naročilo. */
  nalogaNarocila(narociloId: string): Promise<PlanNaloga | null>;

  // --- Fiksne naloge ----------------------------------------------------------
  seznamFiksnih(): Promise<FiksnaNaloga[]>;
  dodajFiksno(v: NovaFiksnaNaloga): Promise<string>;
  /** Spremeni predlogo naprej; že ustvarjene naloge v planu ostanejo, kot so. */
  urediFiksno(id: string, v: NovaFiksnaNaloga): Promise<void>;
  nastaviFiksnoAktivno(id: string, aktivna: boolean): Promise<void>;
  /** Doda nalogo iz fiksne na ta dan, če je tam še ni bilo (tudi arhivirane). Vrne true, če je dodana. */
  dodajIzFiksne(f: FiksnaNaloga, datum: string): Promise<boolean>;
  /** Ključi `fiksnaId|datum` (po fiksna_datum, tudi arhivirane in prestavljene) za dneve od..do_ (YYYY-MM-DD, vključno). */
  fiksneNaDneh(od: string, do_: string): Promise<Set<string>>;

  /** Odstopanja pri KKT med dvema časoma (ISO, [od, do)); najnovejša prva. */
  odstopanjaObdobja(od: string, do_: string): Promise<OdstopanjePrikaz[]>;

  // --- Odpisi ---------------------------------------------------------------
  dodajOdpis(v: Omit<Odpis, "id" | "datum">): Promise<Odpis>;
  odpisiIzvedbe(izvedbaId: string): Promise<Odpis[]>;
  /** Ista naprava (endpoint) se prepiše na zadnjega prijavljenega in spet aktivira. */
  shraniPushNarocnino(n: PushNarocnina): Promise<void>;
  izklopiPushNarocnino(endpoint: string): Promise<void>;
  /** Samo aktivne naprave. */
  pushNarocnine(): Promise<PushNarocnina[]>;
  /** true, če tega obvestila še ni bilo (in ga zabeleži). */
  oznaciPushPoslano(kljuc: string): Promise<boolean>;
  /** Razveljavljen odpis ostane v bazi, a ga nobeno branje ne vrne. null, če ga ni ali je že razveljavljen. */
  razveljaviOdpis(id: string, uporabnikId: string): Promise<{ izvedbaId: string | null } | null>;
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
  /** Samo doda nova; že zapisana (isti id) ostanejo nespremenjena. */
  odstopanja: Odstopanje[];
}

export const MAKS_NAPACNIH_PRIJAV = 5;
export const NAJDALJSI_ZAKLEP_PRIJAVE_MIN = 15;
export const POZABI_ZAKLEP_PRIJAVE_UR = 12;
