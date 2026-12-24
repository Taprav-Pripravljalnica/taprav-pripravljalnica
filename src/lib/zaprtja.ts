// Koledar zaprtij: kateri dnevi so zaprti in koliko več zaloge rabimo pred zaprtjem. Čista logika brez baze.

import { danVTednu, dodajDni } from "./datum";
import type { VrstaZaprtja, Zaprtje } from "./podatki/tipi";

/** Samo ti vrsti zapreta pripravljalnico; dogodek in drugo sta opombi. */
export const ZAPIRA: readonly VrstaZaprtja[] = ["zaprto", "praznik"];

/** Zaprti dnevi (YYYY-MM-DD) od `od` do `do_` vključno. */
export function zaprtiDnevi(zaprtja: readonly Zaprtje[], od: string, do_: string): Set<string> {
  const dnevi = new Set<string>();
  for (const z of zaprtja) {
    if (!ZAPIRA.includes(z.vrsta)) continue;
    for (let d = z.od < od ? od : z.od; d <= z.do_ && d <= do_; d = dodajDni(d, 1)) dnevi.add(d);
  }
  return dnevi;
}

/** Zaprtja in posebni dnevi, ki so ta dan. */
export const zaprtjaNaDan = (zaprtja: readonly Zaprtje[], datum: string) => zaprtja.filter((z) => z.od <= datum && datum <= z.do_);

/** Zadnji delovni, odprt dan pred `od`, ne prej kot `danes`; null, če ga ni. */
export function delovniDanPred(od: string, danes: string, zaprti: ReadonlySet<string>, delovniDnevi: readonly number[]): string | null {
  for (let d = dodajDni(od, -1); d >= danes; d = dodajDni(d, -1)) if (!zaprti.has(d) && delovniDnevi.includes(danVTednu(d))) return d;
  return null;
}

const NAPREJ_DNI = 7;
const NAJVEC_DNI = 14;

/**
 * Koliko delovnih dni bo pripravljalnica zaprta, če se zaprtje začne v naslednjih `NAPREJ_DNI` dneh
 * (od danes). Šteje samo prvo tako zaprtje, največ `NAJVEC_DNI` zaporednih dni; dnevi, ki so že
 * nedelovni po tednu, ne štejejo (zanje zaloga že zadošča).
 */
export function delovniDniZaprtja(zaprti: ReadonlySet<string>, danes: string, delovniDnevi: readonly number[]): number {
  // shortcut: samo prvo zaprtje v naslednjem tednu; ko jih bo več, seštevaj vsa do konca obzorja.
  let zacetek: string | null = null;
  for (let i = 0; i <= NAPREJ_DNI; i++) {
    const d = dodajDni(danes, i);
    if (zaprti.has(d)) {
      zacetek = d;
      break;
    }
  }
  if (!zacetek) return 0;
  let dni = 0;
  for (let i = 0; i < NAJVEC_DNI; i++) {
    const d = dodajDni(zacetek, i);
    if (zaprti.has(d) && delovniDnevi.includes(danVTednu(d))) dni++;
    else if (!zaprti.has(d) && delovniDnevi.includes(danVTednu(d))) break; // prvi delovni dan po zaprtju
  }
  return dni;
}

/**
 * Dodatni kosi zaloge za `dni` zaprtih delovnih dni: tedenska poraba / 7 na dan, zaokroženo navzgor.
 * Skupni cilj ne presega »največ« (poraba v roku uporabe); če je cilj že nad tem, se ne spremeni.
 */
export function dodatnaZaloga(tedenskaPoraba: number | null, dni: number, cilj: number, najvec: number | null): number {
  if (!tedenskaPoraba || tedenskaPoraba <= 0 || dni <= 0) return 0;
  const dodatno = Math.ceil((tedenskaPoraba * dni) / 7);
  return Math.max(0, najvec === null ? dodatno : Math.min(dodatno, najvec - cilj));
}
