// Standardni čas izvedbe za izbrano količino – ena funkcija za zaključek, Rezultate, planer in strošek dela.

import { ponovitve, steviloSarz } from "./oprema";
import { pogojVelja, preracunaj } from "./preracun";
import { type Faza, type NarociloKolicine, type Oprema, type ReceptVsebina } from "./podatki/tipi";

// Pospravljanje se ne računa iz recepta: namesto njega velja pavšal za čiščenje (nastavitev ciscenjeMin).
const FAZE: readonly Faza[] = ["priprava", "delo"];

export type ManjkaZaStandard = "cas" | "kapaciteta";

export interface Standard {
  /** Po fazah v minutah po uri; pospravljanje = pavšal za čiščenje (ni za primerjavo); null = ni podatka. */
  faze: Record<Faza, number | null>;
  /** Priprava in delo, brez čiščenja (primerjava z izmerjenim časom brez pospravljanja). */
  skupaj: number | null;
  /** Osebo-minute s pavšalom za čiščenje (planer in strošek dela). */
  osebaMin: number;
  /** Faze, ki so samo ocena (podatek manjka in količina ni 1 šarža). */
  ocena: Faza[];
  manjka: ManjkaZaStandard[];
  /** Vsaj ena faza nima časa ne v korakih ne v receptu: strošek dela je nepopoln. */
  brezCasa: boolean;
}

/**
 * Faza, ki ima pri vseh aktivnih korakih čas, se sešteje po korakih glede na skaliranje. Sicer velja čas faze
 * iz recepta × količina. Čakanje ne šteje (tudi izmerjeni čas ga izpusti, glej casiPoFazah).
 * Čiščenje je pavšal na nalogo (`ciscenjeMin`) namesto pospravljanja v receptu.
 */
export function standardIzvedbe(r: ReceptVsebina, narocilo: NarociloKolicine | null, oprema: readonly Oprema[] = [], ciscenjeMin = 0): Standard {
  const p = preracunaj(r, narocilo ?? { nacin: "sarze", sarze: 1, kosi: {} });
  const sarz = steviloSarz(r, narocilo, p.skupajG);
  const faktor = r.osnovnaSarzaG ? p.skupajG / r.osnovnaSarzaG : 1;
  const kapaciteta = new Map(oprema.map((o) => [o.id, o.kapaciteta]));
  const izRecepta = { priprava: r.stdCasPripravaMin, delo: r.stdCasDeloMin, pospravljanje: r.stdCasPospravljanjeMin };
  const faze: Standard["faze"] = { priprava: 0, delo: 0, pospravljanje: ciscenjeMin };
  const manjka = new Set<ManjkaZaStandard>();
  const ocena: Faza[] = [];
  let osebaMin = 0;
  let brezCasa = false;
  for (const f of FAZE) {
    const koraki = r.koraki.filter((k) => k.faza === f && k.tip !== "cakanje" && pogojVelja(k.pogoj, p));
    const razlogi: ManjkaZaStandard[] = [];
    let ura = 0;
    let osebe = 0;
    for (const k of koraki) {
      const kap = kapaciteta.get(k.opremaId ?? "");
      if (!k.stdCasMin) razlogi.push("cas");
      else if (k.skaliranje === "po_turah" && !(k.opremaKolicina && kap)) razlogi.push("kapaciteta");
      const min = (k.stdCasMin ?? 0) * ponovitve(k, sarz, faktor, kap);
      ura += min;
      osebe += min * Math.max(1, k.minOseb ?? 1);
    }
    if (!koraki.length && izRecepta[f] > 0) razlogi.push("cas");
    if (razlogi.length) {
      razlogi.forEach((x) => manjka.add(x));
      if (izRecepta[f] > 0) {
        ura = osebe = izRecepta[f] * faktor;
        if (Math.abs(faktor - 1) > 1e-9) ocena.push(f);
      } else brezCasa = true;
    }
    faze[f] = razlogi.length && !(izRecepta[f] > 0) ? null : ura;
    osebaMin += osebe;
  }
  const vrednosti = FAZE.map((f) => faze[f]);
  const skupaj = vrednosti.includes(null) ? null : vrednosti.reduce<number>((a, x) => a + x!, 0) || null;
  // recept brez korakov in brez časov (pavšal za čiščenje ga ne naredi popolnega)
  if (skupaj === null && osebaMin === 0) brezCasa = true;
  osebaMin += ciscenjeMin;
  return { faze, skupaj, osebaMin, ocena, manjka: [...manjka], brezCasa };
}

/** Standard koraka v minutah za to količino (null = korak ga nima, npr. priprava). */
export function standardKoraka(r: ReceptVsebina, narocilo: NarociloKolicine | null, korakSt: number | null, oprema: readonly Oprema[] = []): number | null {
  const k = korakSt === null ? undefined : r.koraki[korakSt];
  if (!k?.stdCasMin) return null;
  const p = preracunaj(r, narocilo ?? { nacin: "sarze", sarze: 1, kosi: {} });
  const faktor = r.osnovnaSarzaG ? p.skupajG / r.osnovnaSarzaG : 1;
  return k.stdCasMin * ponovitve(k, steviloSarz(r, narocilo, p.skupajG), faktor, oprema.find((o) => o.id === k.opremaId)?.kapaciteta);
}

/** Predolgo brez pritiska (»Si ves čas delal na tem?«): dlje kot standard koraka in vsaj 30 min. */
export function predolgoBrezPritiska(zadnjiPritisk: number, zdaj: number, stdKorakaMin: number | null): boolean {
  return zdaj - zadnjiPritisk > Math.max(stdKorakaMin ?? 0, 30) * 60_000;
}

/** Čas dela čisto izven običajnega (verjetno pozabljen »Končaj«): več kot 2× standard in vsaj 30 min čez; brez standarda 4 ure. */
export function predolgCas(aktivnoMs: number, stdMin: number | null): boolean {
  const min = aktivnoMs / 60_000;
  return stdMin ? min > Math.max(2 * stdMin, stdMin + 30) : min > 240;
}
