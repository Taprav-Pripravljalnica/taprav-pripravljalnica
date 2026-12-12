// Vrste nalog (Dopolnilo 3 F): količina in dnevi predlaganih šarž. Čista logika brez baze.

import { danVTednu, dodajDni } from "./datum";
import { preracunaj } from "./preracun";
import type { NarociloKolicine, ReceptVsebina } from "./podatki/tipi";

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

/** Zaporedni dnevi od jutri; dnevi v tednu pred »najzgodneje na dan« se preskočijo. */
export function dnevnoZaporedje(dan: string, najzgodnejeDan: number | null, n: number): string[] {
  const dnevi: string[] = [];
  for (let d = dodajDni(dan, 1); dnevi.length < n; d = dodajDni(d, 1)) {
    if (!najzgodnejeDan || danVTednu(d) >= najzgodnejeDan) dnevi.push(d);
  }
  return dnevi;
}

/** Predlog šarž za manjkajoče kose po embalaži (ključ embalaže → kosi do cilja). */
export function predlogSarz(r: ReceptVsebina, manjka: Record<string, number>, dan: string): SerijaPredloga[] {
  const potrebaKg = preracunaj(r, { nacin: "embalaza", kosi: manjka }).skupajG / 1000;
  const sarze = sarzeZaPotrebo(potrebaKg, r.sarzaMinKg ?? null, r.sarzaMaxKg ?? null);
  const dnevi = dnevnoZaporedje(dan, r.najzgodnejeDan ?? null, sarze.length);
  return sarze.map((kg, i) => {
    // Ena šarža brez zaokroževanja: točno po embalaži. Sicer kg, embalaža razdeljena med šarže.
    const tocno = sarze.length === 1 && kg - potrebaKg < 0.1;
    const kosi = Object.fromEntries(
      Object.entries(manjka).map(([k, m]) => [k, Math.floor(m / sarze.length) + (i < m % sarze.length ? 1 : 0)]),
    );
    return { datum: dnevi[i], kg, narocilo: tocno ? { nacin: "embalaza", kosi } : { nacin: "kg", kg, kosi } };
  });
}
