// Rezultati izvedb: čas po fazah proti standardu, izplen in odpis ter povprečja
// po receptu in osebi. Čista logika (testirana posebej).

import { casiPoFazah, type CasiPoFazah, type StanjeIzvedbe } from "./izvedba";
import type { IzvedbaZaRezultate } from "./podatki/tipi";

export interface Standard {
  priprava: number; // min
  delo: number;
  pospravljanje: number;
}

export interface VrsticaRezultata {
  id: string;
  konec: number;
  uporabnikId: string;
  oseba: string;
  receptId: string;
  recept: string;
  faktor: number;
  planiranoKg: number;
  casi: CasiPoFazah; // ms
  stdMs: number | null; // standard za 1 šaržo (skupaj)
  odstopanjePct: number | null; // + = počasneje od standarda
  izplenG: number | null;
  izplenPct: number | null;
  odpisG: number;
  odpisKos: number;
  komentar: string | null;
}

export function vrsticaRezultata(r: IzvedbaZaRezultate, std: Standard | null): VrsticaRezultata {
  const i = r.izvedba;
  const casi = casiPoFazah(
    {
      koraki: r.koraki.map((k) => ({ ...k, korakSt: null, kkt: null })),
      pavze: r.pavze.map((p) => ({ ...p, vrsta: p.vrsta as "malica" })),
    } as unknown as StanjeIzvedbe,
    i.konec ?? i.zacetek,
  );
  const stdMs = std ? (std.priprava + std.delo + std.pospravljanje) * 60_000 : null;
  return {
    id: i.id,
    konec: i.konec ?? i.zacetek,
    uporabnikId: i.uporabnikId,
    oseba: r.uporabnikIme,
    receptId: i.receptId,
    recept: r.receptIme,
    faktor: i.faktor,
    planiranoKg: i.planiranoG / 1000,
    casi,
    stdMs,
    odstopanjePct: stdMs ? Math.round(((casi.skupaj - stdMs) / stdMs) * 1000) / 10 : null,
    izplenG: i.izplenG,
    izplenPct: i.izplenPct,
    odpisG: r.odpisG,
    odpisKos: r.odpisKos,
    komentar: i.komentar,
  };
}

export interface Povprecje {
  receptId: string;
  recept: string;
  oseba: string; // ime ali »Vsi«
  stevilo: number;
  casMs: number; // povprečen čas dela
  stdMs: number | null;
  izplenPct: number | null;
  odpisG: number; // skupaj
}

const povp = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);

/** Povprečja po receptu in osebi ter za recept skupaj (»Vsi«). */
export function povprecja(vrstice: VrsticaRezultata[], vsi = "Vsi"): Povprecje[] {
  const skupine = new Map<string, VrsticaRezultata[]>();
  for (const v of vrstice) {
    for (const kljuc of [`${v.receptId}|${v.uporabnikId}`, `${v.receptId}|*`]) {
      skupine.set(kljuc, [...(skupine.get(kljuc) ?? []), v]);
    }
  }
  return [...skupine.entries()]
    .map(([kljuc, s]) => {
      const izpleni = s.map((x) => x.izplenPct).filter((x): x is number => x !== null);
      return {
        receptId: s[0].receptId,
        recept: s[0].recept,
        oseba: kljuc.endsWith("|*") ? vsi : s[0].oseba,
        stevilo: s.length,
        casMs: Math.round(povp(s.map((x) => x.casi.skupaj))!),
        stdMs: s[0].stdMs,
        izplenPct: izpleni.length ? Math.round(povp(izpleni)! * 10) / 10 : null,
        odpisG: s.reduce((a, x) => a + x.odpisG, 0),
      };
    })
    .sort((a, b) => a.recept.localeCompare(b.recept, "sl") || (a.oseba === vsi ? -1 : b.oseba === vsi ? 1 : a.oseba.localeCompare(b.oseba, "sl")));
}
