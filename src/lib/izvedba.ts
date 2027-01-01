// Logika izvedbe recepta. Vse, kar se zgodi (Naprej, pavza, zaključek …),
// je zapisano kot dogodek v dnevniku. Iz dnevnika se izračuna stanje in čas
// po fazah – enako na napravi (tudi brez povezave) in na strežniku.

import type { Faza, Korak } from "./podatki/tipi";

/** Nove pavze so vedno »pavza«; »malica« in »drugo« sta samo v starih zapisih. */
export type VrstaPavze = "malica" | "pavza" | "drugo";
/** »cakanje« = naloga na čakanju s timerjem (hlajenje, vzhajanje) – ni delo. */
export type VrstaPrekinitve = VrstaPavze | "cakanje";

export type DogodekVsebina =
  | { vrsta: "zacni_delo"; kljukice?: string[] } // obkljukane postavke priprave
  | { vrsta: "zacni_korak"; korakSt: number; faza: Faza }
  | { vrsta: "koncaj_korak"; korakSt: number; kkt: string[] }
  | {
      vrsta: "odstopanje"; // »Ni OK« pri KKT
      korakSt: number | null; // null = KKT pred začetkom
      kktSt: number;
      vrednost: number | null;
      narobe: string;
      ukrep: string;
    }
  | { vrsta: "pavza"; tip: VrstaPavze; zaNazaj?: true } // zaNazaj: začetek je zadnji zapisani dogodek (»Si ves čas delal?« – Ne)
  | { vrsta: "na_cakanje"; minut: number; razlog: string }
  | { vrsta: "nadaljuj" }
  | { vrsta: "zakljucek" }
  | {
      vrsta: "koncaj";
      izplenKosi: Record<string, number> | null;
      izplenG: number | null;
      komentar: string;
      /** Kdo je pomagal in koliko minut (null = ves čas). Polja ni v izvedbah pred 14. 12. 2026. */
      pomocniki?: Pomocnik[];
      /** Pozabljen premor: minute in korak, od katerega se odštejejo (null = priprava). */
      odsoten?: { min: number; korakSt: number | null };
      /** »Narejeno« brez aplikacije: časa ni, strošek dela po standardu. Zapiše samo strežnik. */
      brezAplikacije?: boolean;
      /** »Pozabil sem pritisniti«: izmerjeni čas ne šteje (brez korakov v Rezultatih in meritvah, strošek po standardu). */
      casNeStej?: boolean;
    }
  | { vrsta: "preklici" }
  | { vrsta: "razveljavi" } // zapiše samo strežnik, velja tudi po koncu
  | {
      vrsta: "popravi_izplen"; // popravek izplena po koncu; zapiše samo strežnik, velja samo za končano izvedbo
      izplenKosi: Record<string, number> | null;
      izplenG: number | null;
      kdo?: string;
    };

export interface Pomocnik {
  id: string;
  ime: string;
  min: number | null;
}

export type Dogodek = DogodekVsebina & {
  id: string; // določi naprava (za varno ponovno pošiljanje)
  zapSt: number; // vrstni red
  cas: number; // ms (čas strežnika ali popravljen čas naprave)
};

export type StatusIzvedbe = "priprava" | "delo" | "zakljucek" | "koncano" | "preklicano";

export interface Interval {
  zacetek: number;
  konec: number | null;
}

export interface KorakIzvedbe extends Interval {
  korakSt: number | null; // null = priprava (pred prvim korakom)
  faza: Faza;
  kkt: string[] | null;
}

export interface PavzaIzvedbe extends Interval {
  vrsta: VrstaPrekinitve;
  /** Pri čakanju: kdaj poteče timer (ms) in razlog (npr. hlajenje). */
  do?: number;
  razlog?: string;
}

export interface StanjeIzvedbe {
  status: StatusIzvedbe;
  koraki: KorakIzvedbe[];
  pavze: PavzaIzvedbe[];
  vPavzi: PavzaIzvedbe | null;
  trenutniKorakSt: number | null;
  konec: number | null;
  zakljucek: Extract<DogodekVsebina, { vrsta: "koncaj" }> | null;
  odstopanja: Extract<Dogodek, { vrsta: "odstopanje" }>[];
}

/** Iz dnevnika izračuna stanje. `zacetek` = začetek izvedbe (štoparica priprave). */
export function stanjeIzDnevnika(zacetek: number, dnevnik: Dogodek[]): StanjeIzvedbe {
  const s: StanjeIzvedbe = {
    status: "priprava",
    koraki: [{ korakSt: null, faza: "priprava", zacetek, konec: null, kkt: null }],
    pavze: [],
    vPavzi: null,
    trenutniKorakSt: null,
    konec: null,
    zakljucek: null,
    odstopanja: [],
  };
  const odprt = () => s.koraki.find((k) => k.konec === null);

  for (const d of [...dnevnik].sort((a, b) => a.zapSt - b.zapSt)) {
    if (d.vrsta === "razveljavi") s.status = "preklicano";
    // popravek izplena po koncu: velja zadnji (dnevnik je trajen, stari vnos ostane viden)
    if (d.vrsta === "popravi_izplen" && s.status === "koncano" && s.zakljucek)
      s.zakljucek = { ...s.zakljucek, izplenKosi: d.izplenKosi, izplenG: d.izplenG };
    if (s.status === "koncano" || s.status === "preklicano") continue;
    switch (d.vrsta) {
      case "zacni_delo": {
        const k = odprt();
        if (k && k.korakSt === null) {
          k.konec = d.cas;
          k.kkt = d.kljukice ?? null;
        }
        s.status = "delo";
        // Delo brez korakov: od začetka dela do zaključka (ali preklica) teče en sam interval dela.
        s.koraki.push({ korakSt: null, faza: "delo", zacetek: d.cas, konec: null, kkt: null });
        break;
      }
      case "zacni_korak": {
        const k = odprt();
        // Stari zapisi: prvi korak se začne hkrati z delom; vmesni interval dela je dolg 0 in odpade.
        if (k && k.korakSt === null && k.faza === "delo" && k.zacetek === d.cas) s.koraki.pop();
        else if (k) k.konec = d.cas;
        s.koraki.push({ korakSt: d.korakSt, faza: d.faza, zacetek: d.cas, konec: null, kkt: null });
        s.trenutniKorakSt = d.korakSt;
        s.status = "delo";
        break;
      }
      case "koncaj_korak": {
        const k = odprt();
        if (k && k.korakSt === d.korakSt) {
          k.konec = d.cas;
          k.kkt = d.kkt;
        }
        break;
      }
      case "odstopanje":
        s.odstopanja.push(d);
        break;
      case "pavza":
        if (!s.vPavzi) {
          s.vPavzi = { vrsta: d.tip, zacetek: d.cas, konec: null };
          s.pavze.push(s.vPavzi);
        }
        break;
      case "na_cakanje":
        if (!s.vPavzi && (s.status === "priprava" || s.status === "delo" || s.status === "zakljucek")) {
          s.vPavzi = {
            vrsta: "cakanje",
            zacetek: d.cas,
            konec: null,
            do: d.cas + Math.max(1, d.minut) * 60_000,
            razlog: d.razlog,
          };
          s.pavze.push(s.vPavzi);
        }
        break;
      case "nadaljuj":
        if (s.vPavzi) {
          s.vPavzi.konec = d.cas;
          s.vPavzi = null;
        }
        break;
      case "zakljucek": {
        const k = odprt();
        if (k) k.konec = d.cas;
        s.trenutniKorakSt = null;
        s.status = "zakljucek";
        break;
      }
      case "koncaj":
      case "preklici": {
        const k = odprt();
        if (k) k.konec = d.cas;
        if (s.vPavzi) {
          s.vPavzi.konec = d.cas;
          s.vPavzi = null;
        }
        s.konec = d.cas;
        s.status = d.vrsta === "koncaj" ? "koncano" : "preklicano";
        if (d.vrsta === "koncaj") {
          s.zakljucek = { vrsta: "koncaj", izplenKosi: d.izplenKosi, izplenG: d.izplenG, komentar: d.komentar, pomocniki: d.pomocniki, brezAplikacije: d.brezAplikacije, casNeStej: d.casNeStej };
          if (d.odsoten) odstejOdsotnost(s, d.odsoten.korakSt, d.odsoten.min * 60_000);
        }
        break;
      }
    }
  }
  return s;
}

/**
 * Pozabljen premor zapiše kot premor na koncu koraka (mimo že zabeleženih), da ga vsi izračuni
 * (rezultati, strošek, meritve) upoštevajo brez posebnosti.
 */
function odstejOdsotnost(s: StanjeIzvedbe, korakSt: number | null, ms: number) {
  for (const k of s.koraki.filter((x) => x.korakSt === korakSt && x.konec !== null).reverse()) {
    let konec = k.konec!;
    const prejsnje = s.pavze
      .filter((x) => x.konec !== null && x.konec > k.zacetek && x.zacetek < k.konec!)
      .sort((a, b) => b.zacetek - a.zacetek);
    for (const meja of [...prejsnje, { zacetek: k.zacetek, konec: k.zacetek }]) {
      const del = Math.min(ms, konec - Math.max(meja.konec!, k.zacetek));
      if (del > 0) {
        s.pavze.push({ vrsta: "pavza", zacetek: konec - del, konec });
        ms -= del;
      }
      konec = Math.min(konec, meja.zacetek);
    }
  }
}

/** Dolžina intervala brez časa pavz, ki se z njim prekrivajo. */
function trajanjeBrezPavz(i: Interval, pavze: Interval[], zdaj: number): number {
  const z = i.zacetek;
  const k = i.konec ?? zdaj;
  let ms = Math.max(0, k - z);
  for (const p of pavze) {
    const pz = Math.max(z, p.zacetek);
    const pk = Math.min(k, p.konec ?? zdaj);
    if (pk > pz) ms -= pk - pz;
  }
  return Math.max(0, ms);
}

export type CasiPoFazah = Record<Faza, number> & { skupaj: number; pavze: number; cakanje: number };

/**
 * Čas dela po fazah v ms (pavze in čakanje niso všteti; čakanje se šteje posebej). `recept` so koraki recepta:
 * korak tipa čakanje šteje med čakanje, kot ga ne šteje standard. `poOsebah` = osebo-čas (strošek dela).
 */
export function casiPoFazah(
  s: StanjeIzvedbe,
  zdaj: number,
  recept: readonly Pick<Korak, "tip" | "minOseb">[] = [],
  poOsebah = false,
): CasiPoFazah {
  const c: CasiPoFazah = { priprava: 0, delo: 0, pospravljanje: 0, skupaj: 0, pavze: 0, cakanje: 0 };
  for (const k of s.koraki) {
    const korak = k.korakSt === null ? undefined : recept[k.korakSt];
    const ms = trajanjeBrezPavz(k, s.pavze, zdaj);
    if (korak?.tip === "cakanje") c.cakanje += ms;
    else c[k.faza] += ms * (poOsebah ? Math.max(1, korak?.minOseb ?? 1) : 1);
  }
  c.skupaj = c.priprava + c.delo + c.pospravljanje;
  for (const p of s.pavze) {
    const t = Math.max(0, (p.konec ?? zdaj) - p.zacetek);
    if (p.vrsta === "cakanje") c.cakanje += t;
    else c.pavze += t;
  }
  return c;
}

/**
 * Izvedba je med delom na premoru (npr. večdnevni recept): v planu dobi ▶ »Nadaljuj« in jo
 * lahko nadaljuje kdorkoli.
 */
export function cakaNadaljevanje(s: StanjeIzvedbe): boolean {
  return s.status === "delo" && s.vPavzi !== null;
}

/** Ali je izvedba zdaj na čakanju (in kdaj poteče timer). */
export function naCakanju(s: StanjeIzvedbe): PavzaIzvedbe | null {
  return s.vPavzi?.vrsta === "cakanje" ? s.vPavzi : null;
}

/**
 * Čakanje, med katerim se je šlo delat naslednji korak (»Delaj naslednji korak«): odšteva naprej,
 * dokler se po koncu ne vrne na korak, ki čaka.
 */
export function cakanjeVOzadju(s: StanjeIzvedbe, zdaj: number): { korakSt: number; do: number } | null {
  if (s.status !== "delo" && s.status !== "zakljucek") return null;
  const p = s.pavze.findLast((x) => x.vrsta === "cakanje");
  if (!p || p.konec === null) return null;
  const korakSt = s.koraki.findLast((k) => k.zacetek <= p.zacetek)?.korakSt;
  // Oba dogodka imata isti čas: konec čakanja in začetek drugega koraka.
  if (korakSt == null || !s.koraki.some((k) => k.zacetek === p.konec && k.korakSt !== korakSt)) return null;
  const vrnjen = s.koraki.some((k) => k.korakSt === korakSt && k.zacetek > p.konec!);
  return vrnjen && p.do! <= zdaj ? null : { korakSt, do: p.do! };
}

/** Čas posameznega koraka v ms (brez pavz). */
export function casKoraka(s: StanjeIzvedbe, korakSt: number, zdaj: number): number {
  return s.koraki
    .filter((k) => k.korakSt === korakSt)
    .reduce((v, k) => v + trajanjeBrezPavz(k, s.pavze, zdaj), 0);
}

/** 754000 -> "12:34", 3_723_000 -> "1:02:03" */
export function formatCas(ms: number): string {
  const sek = Math.floor(Math.max(0, ms) / 1000);
  const h = Math.floor(sek / 3600);
  const m = Math.floor((sek % 3600) / 60);
  const s = sek % 60;
  const dd = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${dd(m)}:${dd(s)}` : `${m}:${dd(s)}`;
}

/**
 * Čas dogodka, ki ga zapiše strežnik. Če je dogodek prišel takoj, velja ura
 * strežnika. Če je čakal (naprava brez povezave), velja popravljen čas naprave,
 * a ne v prihodnosti in ne pred začetkom izvedbe.
 */
export function casDogodkaNaStrezniku(
  casNaprave: number,
  zdajStreznik: number,
  zacetekIzvedbe: number,
): number {
  if (!Number.isFinite(casNaprave)) return zdajStreznik;
  if (Math.abs(zdajStreznik - casNaprave) < 10_000) return zdajStreznik;
  return Math.min(zdajStreznik, Math.max(zacetekIzvedbe, casNaprave));
}

/** Dogodek, kot je shranjen v bazi, v obliko dnevnika izvedbe. */
export function vDogodek(d: { id: string; zapSt: number; vrsta: string; podatki: Record<string, unknown>; cas: number }) {
  return { ...d.podatki, vrsta: d.vrsta, id: d.id, zapSt: d.zapSt, cas: d.cas } as Dogodek;
}
