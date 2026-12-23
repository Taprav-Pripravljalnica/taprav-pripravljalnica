// Rezultati izvedb: čas po fazah proti standardu, izplen in odpis ter povprečja
// po receptu in osebi. Čista logika (testirana posebej).

import { casiPoFazah, type CasiPoFazah, type StanjeIzvedbe } from "./izvedba";
import { predolgCas, standardIzvedbe, type ManjkaZaStandard } from "./standard";
import type { IzvedbaZaRezultate, Oprema, ReceptVsebina } from "./podatki/tipi";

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
  casMs: number; // priprava + delo (brez čiščenja): to se primerja s standardom
  stdMs: number | null; // standard za to količino (priprava + delo)
  /** Čas čisto izven običajnega (oseba je potrdila, da je res toliko trajalo). */
  predolg: boolean;
  /** Zakaj je standard samo ocena; prazno = ni ocena. */
  ocena: ManjkaZaStandard[];
  odstopanjePct: number | null; // + = počasneje od standarda
  izplenG: number | null;
  izplenPct: number | null;
  odpisG: number;
  odpisKos: number;
  komentar: string | null;
}

export function vrsticaRezultata(
  r: IzvedbaZaRezultate,
  recept: ReceptVsebina | null,
  oprema: readonly Oprema[] = [],
): VrsticaRezultata {
  const i = r.izvedba;
  const casi = casiPoFazah(
    {
      koraki: r.koraki.map((k) => ({ ...k, korakSt: k.korakSt ?? null, kkt: null })),
      pavze: r.pavze.map((p) => ({ ...p, vrsta: p.vrsta as "malica" })),
    } as unknown as StanjeIzvedbe,
    i.konec ?? i.zacetek,
    recept?.koraki,
  );
  const std = recept && standardIzvedbe(recept, i.narocilo, oprema);
  const stdMs = std?.skupaj ? std.skupaj * 60_000 : null;
  const ocena = stdMs && std!.ocena.length ? std!.manjka : [];
  const casMs = casi.priprava + casi.delo;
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
    casMs,
    stdMs,
    predolg: predolgCas(casi.skupaj, stdMs && stdMs / 60_000),
    ocena,
    odstopanjePct: stdMs && !ocena.length ? Math.round(((casMs - stdMs) / stdMs) * 1000) / 10 : null,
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
  casMs: number; // povprečen čas dela (priprava + delo)
  stdMs: number | null; // povprečje brez ocen
  /** Koliko izvedb ima potrjen standard (ne ocene). */
  stdStevilo: number;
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
      const standardi = s.filter((x) => !x.ocena.length).map((x) => x.stdMs).filter((x): x is number => x !== null);
      const izpleni = s.map((x) => x.izplenPct).filter((x): x is number => x !== null);
      return {
        receptId: s[0].receptId,
        recept: s[0].recept,
        oseba: kljuc.endsWith("|*") ? vsi : s[0].oseba,
        stevilo: s.length,
        casMs: Math.round(povp(s.map((x) => x.casMs))!),
        stdMs: standardi.length ? Math.round(povp(standardi)!) : null,
        stdStevilo: standardi.length,
        izplenPct: izpleni.length ? Math.round(povp(izpleni)! * 10) / 10 : null,
        odpisG: s.reduce((a, x) => a + x.odpisG, 0),
      };
    })
    .sort((a, b) => a.recept.localeCompare(b.recept, "sl") || (a.oseba === vsi ? -1 : b.oseba === vsi ? 1 : a.oseba.localeCompare(b.oseba, "sl")));
}
