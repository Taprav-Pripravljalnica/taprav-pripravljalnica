// Vrste nalog (Dopolnilo 3 F): količina in dnevi predlaganih šarž. Čista logika brez baze.

import { danVTednu, dodajDni, zacetekTedna } from "./datum";
import { preracunaj } from "./preracun";
import type { Cikel, NarociloKolicine, ReceptVsebina } from "./podatki/tipi";

export interface SerijaPredloga {
  datum: string;
  kg: number;
  narocilo: NarociloKolicine;
}

/** Potrebo v kg razdeli na šarže med najmanjšo in največjo; zaokroži navzgor na 0,1 kg. */
export function sarzeZaPotrebo(potrebaKg: number, min: number | null, max: number | null): number[] {
  if (!(potrebaKg > 0)) return [];
  const n = max ? Math.ceil(potrebaKg / max) : 1;
  let kg = Math.ceil((potrebaKg / n) * 10 - 1e-9) / 10;
  if (max) kg = Math.min(kg, max);
  return Array<number>(n).fill(Math.max(kg, min ?? 0));
}

const VSI_DNEVI = [1, 2, 3, 4, 5, 6, 7];

/** Zaporedni delovni dnevi od jutri; dnevi v tednu pred »najzgodneje na dan« se preskočijo. */
export function dnevnoZaporedje(
  dan: string,
  najzgodnejeDan: number | null,
  n: number,
  delovni: readonly number[] = VSI_DNEVI,
  zaprti: ReadonlySet<string> = new Set(),
): string[] {
  const primerni = delovni.filter((x) => x >= (najzgodnejeDan ?? 1));
  const veljavni = primerni.length ? primerni : delovni.length ? delovni : VSI_DNEVI;
  const dnevi: string[] = [];
  for (let d = dodajDni(dan, 1); dnevi.length < n; d = dodajDni(d, 1)) {
    if (veljavni.includes(danVTednu(d)) && !zaprti.has(d)) dnevi.push(d);
  }
  return dnevi;
}

/** Predlog šarž za manjkajoče kose po embalaži (ključ embalaže → kosi do cilja). */
export function predlogSarz(r: ReceptVsebina, manjka: Record<string, number>, dan: string, delovni?: readonly number[], zaprti?: ReadonlySet<string>): SerijaPredloga[] {
  const potrebaKg = preracunaj(r, { nacin: "embalaza", kosi: manjka }).skupajG / 1000;
  const sarze = sarzeZaPotrebo(potrebaKg, r.sarzaMinKg ?? null, r.sarzaMaxKg ?? null);
  const dnevi = dnevnoZaporedje(dan, r.najzgodnejeDan ?? null, sarze.length, delovni, zaprti);
  return sarze.map((kg, i) => {
    // Ena šarža brez zaokroževanja: točno po embalaži. Sicer kg, embalaža razdeljena med šarže.
    const tocno = sarze.length === 1 && kg - potrebaKg < 0.1;
    const kosi = Object.fromEntries(
      Object.entries(manjka).map(([k, m]) => [k, Math.floor(m / sarze.length) + (i < m % sarze.length ? 1 : 0)]),
    );
    return { datum: dnevi[i], kg, narocilo: tocno ? { nacin: "embalaza", kosi } : { nacin: "kg", kg, kosi } };
  });
}

// --- Ciklične naloge ----------------------------------------------------------

/** Kateri teden cikla (1…N) je na dan »datum«. */
export function tedenCikla(datum: string, c: Pick<Cikel, "tednov" | "zacetek">): number {
  const tedni = Math.round((Date.parse(zacetekTedna(datum)) - Date.parse(c.zacetek)) / (7 * 86_400_000));
  return (((tedni % c.tednov) + c.tednov) % c.tednov) + 1;
}

/** Datumi od jutri, ki ustrezajo terminom (teden, dan), dva cikla naprej. */
export function datumiTerminov(termini: readonly { teden: number; dan: number }[], c: Cikel, dan: string): string[] {
  const datumi: string[] = [];
  for (let i = 1; i <= c.tednov * 14; i++) {
    const d = dodajDni(dan, i);
    if (termini.some((t) => t.teden === tedenCikla(d, c) && t.dan === danVTednu(d))) datumi.push(d);
  }
  return datumi;
}

export interface ZalogaEmbalaze {
  kljuc: string;
  stanje: number;
  poraba: number; // na teden, v kosih
  najvec?: number; // največja zaloga v kosih; 0 ali brez = brez omejitve
  vSkatli?: number | null;
}

export type CiklicniPredlog =
  | { vrsta: "zgodaj"; datum: string; zmanjka: string }
  | { vrsta: "manj"; datum: string; kg: number; narocilo: NarociloKolicine }
  | { vrsta: "izpust"; datum: string };

/**
 * Zaloga kot varovalka: če ne zdrži do naslednjega termina, zgodnejši (rezervni) dan;
 * če zdrži tudi do termina za njim, izpust; če za to potrebujemo precej manj, manjša šarža.
 */
export function ciklicniPredlog(
  r: ReceptVsebina,
  zaloga: readonly ZalogaEmbalaze[],
  termini: readonly string[], // prihodnji termini recepta
  prosti: readonly string[], // prosti (rezervni) dnevi
  planirano: NarociloKolicine | null, // količina naslednjega termina
  dan: string,
): CiklicniPredlog | null {
  const porabljane = zaloga.filter((z) => z.poraba > 0);
  const [naslednji, zaNjim] = termini;
  if (!porabljane.length || !naslednji) return null;
  const zmanjka = dodajDni(dan, Math.floor(Math.min(...porabljane.map((z) => (z.stanje * 7) / z.poraba))));
  if (zmanjka < naslednji) {
    const jutri = dodajDni(dan, 1);
    if (naslednji <= jutri) return null;
    const vmes = prosti.filter((d) => d > dan && d < naslednji);
    const datum = vmes.filter((d) => d <= zmanjka).pop() ?? vmes[0] ?? jutri;
    return { vrsta: "zgodaj", datum, zmanjka };
  }
  const dni = zaNjim ? (Date.parse(zaNjim) - Date.parse(dan)) / 86_400_000 : 0;
  const manjka = Object.fromEntries(porabljane.map((z) => [z.kljuc, Math.max(0, Math.ceil((z.poraba * dni) / 7) - z.stanje)]));
  if (zaNjim && Object.values(manjka).every((n) => n === 0)) return { vrsta: "izpust", datum: naslednji };
  if (!planirano) return null;
  // planirana količina bi zalogo ob terminu dvignila čez največjo: toliko, da pride ravno do največje
  const planKosi = Object.fromEntries(preracunaj(r, planirano).embalaza.map((e) => [e.kljuc, e.kosi]));
  const doTermina = (Date.parse(naslednji) - Date.parse(dan)) / 86_400_000;
  const kosi = { ...planKosi };
  let prevec = false;
  for (const z of zaloga) {
    if (!(z.najvec && z.najvec > 0) || !planKosi[z.kljuc]) continue;
    const obTerminu = Math.max(0, z.stanje - (z.poraba * doTermina) / 7);
    if (obTerminu + planKosi[z.kljuc] <= z.najvec + 1e-9) continue;
    prevec = true;
    const prostor = Math.max(0, Math.floor(z.najvec - obTerminu + 1e-9));
    kosi[z.kljuc] = z.vSkatli && z.vSkatli > 0 ? Math.floor(prostor / z.vSkatli) * z.vSkatli : prostor;
  }
  if (prevec) {
    if (Object.values(kosi).every((n) => n === 0)) return { vrsta: "izpust", datum: naslednji };
    const narocilo: NarociloKolicine = { nacin: "embalaza", kosi };
    return { vrsta: "manj", datum: naslednji, kg: preracunaj(r, narocilo).skupajG / 1000, narocilo };
  }
  if (!zaNjim) return null;
  const potrebaKg = preracunaj(r, { nacin: "embalaza", kosi: manjka }).skupajG / 1000;
  const sarze = sarzeZaPotrebo(potrebaKg, r.sarzaMinKg ?? null, r.sarzaMaxKg ?? null);
  const planKg = preracunaj(r, planirano).skupajG / 1000;
  if (sarze.length !== 1 || sarze[0] >= planKg * 0.8) return null;
  return { vrsta: "manj", datum: naslednji, kg: sarze[0], narocilo: { nacin: "kg", kg: sarze[0], kosi: manjka } };
}
