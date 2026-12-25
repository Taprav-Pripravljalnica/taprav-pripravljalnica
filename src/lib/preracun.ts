// Preračun recepta za izbrano količino: sestavine, embalaža, nalepke in
// besedila korakov s spremenljivkami. Čista logika brez baze – deluje
// enako na strežniku in v brskalniku.

import type { Korak, ReceptVsebina } from "./podatki/tipi";

/**
 * Kako je vpisana količina:
 *  - "sarze": število šarž (1 = osnovna šarža), npr. 1 ali 0,5
 *  - "kg": skupna teža v kg
 *  - "embalaza": koliko kosov vsake embalaže (teža se izračuna, + izgube %)
 * `kosi`: pri "sarze"/"kg" fiksno število kosov za embalaže z naročilom
 * (npr. KT 5 vrečk); ostanek gre v zadnjo embalažo po vrstnem redu polnjenja.
 */
export interface Narocilo {
  nacin: "sarze" | "kg" | "embalaza";
  sarze?: number;
  kg?: number;
  kosi: Record<string, number>;
}

export interface EmbalazaIzracun {
  kljuc: string;
  ime: string;
  kupec: string;
  vsebinaG: number;
  kosi: number;
  g: number;
  ostanek: boolean; // ali se ta embalaža polni z ostankom
  nalepka: boolean;
}

export interface Preracun {
  faktor: number;
  skupajG: number;
  sestavine: { kljuc: string; ime: string; g: number; enota?: "g" | "kos"; skupina?: string | null; manjka?: boolean }[];
  embalaza: EmbalazaIzracun[];
  nalepke: number;
  /** Ostanek v gramih, ki ne napolni cele embalaže. */
  neporabljenoG: number;
  /** Naročilo po embalaži je večje od skupne količine. */
  premalo: boolean;
  spremenljivke: Record<string, number>;
}

export const fmt = (n: number, decimalk = 0) =>
  new Intl.NumberFormat("sl-SI", { useGrouping: "always", maximumFractionDigits: decimalk }).format(n);

/** Embalaže po vrstnem redu polnjenja. */
export function poPrioriteti<T extends { prioriteta: number }>(e: T[]): T[] {
  return [...e].sort((a, b) => a.prioriteta - b.prioriteta);
}

/** Ključ embalaže, ki se polni z ostankom (zadnja po vrstnem redu). */
export function ostanekKljuc(r: Pick<ReceptVsebina, "embalaza">): string | null {
  const e = poPrioriteti(r.embalaza);
  return e.length ? e[e.length - 1].kljuc : null;
}

const pozitivno = (n: number | undefined) => (Number.isFinite(n) && n! > 0 ? n! : 0);
const celo = (n: number | undefined) => Math.floor(pozitivno(n));

export function preracunaj(r: ReceptVsebina, n: Narocilo): Preracun {
  const embalaze = poPrioriteti(r.embalaza);
  const ostanek = ostanekKljuc(r);
  let skupajG: number;
  let premalo = false;
  let neporabljenoG = 0;
  const kosi: Record<string, number> = {};

  if (n.nacin === "embalaza") {
    let g = 0;
    for (const e of embalaze) {
      kosi[e.kljuc] = celo(n.kosi[e.kljuc]);
      g += kosi[e.kljuc] * e.vsebinaG;
    }
    skupajG = Math.round(g * (1 + pozitivno(r.izgubePct) / 100));
  } else {
    skupajG = Math.round(
      n.nacin === "kg" ? pozitivno(n.kg) * 1000 : pozitivno(n.sarze) * r.osnovnaSarzaG,
    );
    // Najprej embalaže z naročilom (fiksno št. kosov), ostanek v zadnjo.
    let preostanek = skupajG;
    for (const e of embalaze) {
      if (e.kljuc === ostanek) continue;
      const zelenih = celo(n.kosi[e.kljuc]);
      const moznih = Math.floor(preostanek / e.vsebinaG);
      if (zelenih > moznih) premalo = true;
      kosi[e.kljuc] = Math.min(zelenih, moznih);
      preostanek -= kosi[e.kljuc] * e.vsebinaG;
    }
    if (ostanek) {
      const e = embalaze[embalaze.length - 1];
      kosi[e.kljuc] = Math.floor(preostanek / e.vsebinaG);
      preostanek -= kosi[e.kljuc] * e.vsebinaG;
    }
    neporabljenoG = Math.round(preostanek);
  }

  const faktor = skupajG / r.osnovnaSarzaG;
  const sestavine = r.sestavine.map((s) => ({
    kljuc: s.kljuc,
    ime: s.ime,
    g: Math.round(s.kolicinaG * faktor),
    enota: s.enota ?? ("g" as "g" | "kos"),
    // količina v receptu ni vpisana: zasloni ne smejo pokazati »0 g«
    ...(s.kolicinaG > 0 ? {} : { manjka: true }),
    ...(s.skupina ? { skupina: s.skupina } : {}),
  }));
  const embalaza = embalaze.map((e) => ({
    kljuc: e.kljuc,
    ime: e.ime,
    kupec: e.kupec,
    vsebinaG: e.vsebinaG,
    kosi: kosi[e.kljuc] ?? 0,
    g: (kosi[e.kljuc] ?? 0) * e.vsebinaG,
    ostanek: n.nacin !== "embalaza" && e.kljuc === ostanek,
    nalepka: e.nalepka,
  }));
  const nalepke = embalaza.reduce((s, e) => s + (e.nalepka ? e.kosi : 0), 0);

  const spremenljivke: Record<string, number> = {
    skupaj_kg: skupajG / 1000,
    skupaj_g: skupajG,
    st_nalepk: nalepke,
    faktor,
  };
  for (const s of sestavine) spremenljivke[s.kljuc] = s.g;
  for (const e of embalaza) spremenljivke[`st_${e.kljuc}`] = e.kosi;

  return { faktor, skupajG, sestavine, embalaza, nalepke, neporabljenoG, premalo, spremenljivke };
}

/** Privzeta izbira količine: 1 batch po embalaži; brez embalaže (ali če ne napolni niti enega kosa) po batchih. */
export function privzetoNarocilo(r?: ReceptVsebina): Narocilo {
  const enBatch: Narocilo = { nacin: "sarze", sarze: 1, kosi: {} };
  if (!r) return enBatch;
  // Po embalaži se izgube prištejejo, zato jih tu odštejemo, da skupaj ostane 1 batch.
  const p = preracunaj(r, { ...enBatch, sarze: 100 / (100 + pozitivno(r.izgubePct)) });
  if (!p.embalaza.some((e) => e.kosi > 0)) return enBatch;
  return { nacin: "embalaza", kosi: Object.fromEntries(p.embalaza.map((e) => [e.kljuc, e.kosi])) };
}

/**
 * Sestavine (s količino po preračunu), ki jih zaposleni vzame pri koraku z danim ključem;
 * null = »pred začetkom« (tudi sestavine, ki kažejo na odstranjen korak).
 */
export function sestavineKoraka(r: ReceptVsebina, p: Preracun, korakKljuc: string | null): Preracun["sestavine"] {
  const kljuci = new Set(r.koraki.map((k) => k.kljuc));
  const korak = new Map(r.sestavine.map((s) => [s.kljuc, s.korakKljuc && kljuci.has(s.korakKljuc) ? s.korakKljuc : null]));
  return p.sestavine.filter((x) => (korak.get(x.kljuc) ?? null) === korakKljuc);
}

/** Embalaža (s kosi po preračunu), ki jo zaposleni vzame pri koraku; null = pri pripravi (tudi neznan korak). */
export function embalazaKoraka(r: ReceptVsebina, p: Preracun, korakKljuc: string | null): Preracun["embalaza"] {
  const kljuci = new Set(r.koraki.map((k) => k.kljuc));
  const korak = new Map(r.embalaza.map((e) => [e.kljuc, e.korakKljuc && kljuci.has(e.korakKljuc) ? e.korakKljuc : null]));
  return p.embalaza.filter((x) => (korak.get(x.kljuc) ?? null) === korakKljuc);
}

/** Seznam spremenljivk, ki jih lahko uporabi besedilo koraka (za urejevalnik). */
export function razpolozljiveSpremenljivke(r: ReceptVsebina): string[] {
  return [
    ...r.sestavine.map((s) => s.kljuc),
    ...r.embalaza.map((e) => `st_${e.kljuc}`),
    "st_nalepk",
    "skupaj_kg",
  ];
}

export type DelBesedila = { tip: "besedilo"; vsebina: string } | { tip: "vrednost"; vsebina: string };

/**
 * Besedilo koraka razbije na dele: navadno besedilo in izračunane vrednosti
 * (da jih lahko zaslon poudari). {kisla_smetana} -> "10.000 g kisla smetana".
 */
export function besediloKoraka(besedilo: string, r: ReceptVsebina, p: Preracun, zamenjaj?: (kljuc: string) => string | undefined): DelBesedila[] {
  const imena = new Map(r.sestavine.map((s) => [s.kljuc, s.ime]));
  const deli: DelBesedila[] = [];
  let zadnji = 0;
  for (const m of besedilo.matchAll(/\{([a-z0-9_]+)\}/gi)) {
    if (m.index! > zadnji) deli.push({ tip: "besedilo", vsebina: besedilo.slice(zadnji, m.index) });
    deli.push({ tip: "vrednost", vsebina: zamenjaj?.(m[1]) ?? vrednostSpremenljivke(m[1], imena, p) ?? m[0] });
    zadnji = m.index! + m[0].length;
  }
  if (zadnji < besedilo.length) deli.push({ tip: "besedilo", vsebina: besedilo.slice(zadnji) });
  return deli;
}

/** Besedilo koraka za hiter pregled: naslov (»Pakiranje:«, največ 3 besede) in vsak stavek posebej. */
export function vrsticeKoraka(t: string): { naslov: string | null; vrstice: string[] } {
  const m = t.match(/^([^:.!?\n{]{1,40}):\s+/);
  const naslov = m && m[1].trim().split(/\s+/).length <= 3 ? m[1].trim() : null;
  const ostalo = naslov ? t.slice(m![0].length) : t;
  return { naslov, vrstice: ostalo.split(/\n+|(?<=[.!?])\s+(?=[\p{Lu}{])/u).map((v) => v.trim()).filter(Boolean) };
}

/**
 * Korak za zaslon med delom: grami so v seznamu, v navodilu ostane samo ime sestavine.
 * Seznam = sestavine iz oznak v besedilu + sestavine, vezane na korak (vsaka enkrat), zato se nobena količina ne izgubi.
 * Tri ali več sestavin zapored nadomesti `sSeznama` (»sestavine«). Količine, vpisane na roko, ostanejo.
 */
export function korakZaDelo(k: { besedilo: string; kljuc?: string | null }, r: ReceptVsebina, p: Preracun, sSeznama: string) {
  const poKljucu = new Map(p.sestavine.map((x) => [x.kljuc, x]));
  const vBesedilu = [...k.besedilo.matchAll(/\{([a-z0-9_]+)\}/gi)].map((m) => poKljucu.get(m[1])).filter((x) => x !== undefined);
  const sestavine = [...new Set([...vBesedilu, ...(k.kljuc ? sestavineKoraka(r, p, k.kljuc) : [])])];

  const skrajsano = k.besedilo.replace(/\{\w+\}(?:(?:,\s*(?:and\s+)?|\s+(?:in|ter|and)\s+)\{\w+\}){2,}/gi, (niz) =>
    [...niz.matchAll(/\{(\w+)\}/g)].every((m) => poKljucu.has(m[1])) ? "{__seznam}" : niz,
  );
  // Neprevedeno (slovensko) besedilo dobi slovensko besedo tudi v angleškem vmesniku.
  const seznam = /\}\s+(?:in|ter)\s+\{/i.test(k.besedilo) ? "sestavine" : sSeznama;
  const { naslov, vrstice } = vrsticeKoraka(skrajsano);
  return {
    naslov,
    vrstice: vrstice.map((v) => {
      const deli = besediloKoraka(v, r, p, (kljuc) => (kljuc === "__seznam" ? seznam : poKljucu.get(kljuc)?.ime.toLowerCase()));
      return deli.map((d, i) => (i === 0 ? { ...d, vsebina: d.vsebina.charAt(0).toUpperCase() + d.vsebina.slice(1) } : d));
    }),
    sestavine,
  };
}

/**
 * Razlog čakanja za prikaz. Starejša čakanja imajo shranjeno surovo besedilo koraka,
 * odrezano na 40 znakov (tudi sredi {oznake}): poiščemo cel korak in vstavimo količine.
 */
export function razlogCakanja(razlog: string, r: ReceptVsebina, p: Preracun): string {
  if (!razlog.includes("{")) return razlog;
  const celo = r.koraki.find((k) => k.besedilo.startsWith(razlog))?.besedilo ?? razlog;
  return besediloKoraka(celo, r, p).map((d) => d.vsebina).join("").slice(0, 40);
}

function vrednostSpremenljivke(ime: string, imena: Map<string, string>, p: Preracun): string | null {
  const v = p.spremenljivke[ime];
  if (v === undefined) return null;
  if (imena.has(ime)) {
    const manjka = p.sestavine?.some((s) => s.kljuc === ime && s.manjka);
    return `${manjka ? "?" : fmt(v)} g ${imena.get(ime)!.toLowerCase()}`;
  }
  if (ime === "skupaj_kg") return `${fmt(v, 2)} kg`;
  if (ime === "skupaj_g") return `${fmt(v)} g`;
  return fmt(v);
}

/**
 * Pogoj koraka, npr. "st_vrecka_kt > 0". Podprto: <spremenljivka> <op> <število>,
 * op je eden od > >= < <= == !=. Neveljaven pogoj -> korak se prikaže (varneje).
 */
export function pogojVelja(pogoj: string | null, p: Preracun): boolean {
  if (!pogoj?.trim()) return true;
  const m = pogoj.trim().match(/^([a-z0-9_]+)\s*(>=|<=|==|!=|>|<)\s*(-?\d+(?:[.,]\d+)?)$/i);
  if (!m) return true;
  const levo = p.spremenljivke[m[1]];
  if (levo === undefined) return true;
  const desno = Number(m[3].replace(",", "."));
  switch (m[2]) {
    case ">": return levo > desno;
    case ">=": return levo >= desno;
    case "<": return levo < desno;
    case "<=": return levo <= desno;
    case "==": return levo === desno;
    default: return levo !== desno;
  }
}

export function aktivniKoraki(r: ReceptVsebina, p: Preracun): (Korak & { velja: boolean })[] {
  return r.koraki.map((k) => ({ ...k, velja: pogojVelja(k.pogoj, p) }));
}

/** Seznam brez dvojnikov, ki se razlikujejo samo v velikih začetnicah ali piki (iz uvoza receptov). */
export function brezDvojnikov(seznam: readonly string[]): string[] {
  const kljuc = (x: string) => x.toLowerCase().replace(/[\s.]+$/, "").trim();
  return seznam.filter((x, i) => seznam.findIndex((y) => kljuc(y) === kljuc(x)) === i);
}
