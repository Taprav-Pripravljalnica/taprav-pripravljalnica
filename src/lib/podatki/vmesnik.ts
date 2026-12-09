import type {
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
}

export const MAKS_NAPACNIH_PRIJAV = 5;
export const ZAKLEP_PRIJAVE_MS = 60_000;
