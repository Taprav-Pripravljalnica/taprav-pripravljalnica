// Osnutek plana (Dopolnilo 3 H): razporeditev nalog po dnevih in osebah. Čista logika brez baze.

import { danVTednu } from "./datum";
import { ponovitve, steviloSarz, zasedenost, type NalogaZaOpremo } from "./oprema";
import { pogojVelja, preracunaj } from "./preracun";
import type { NarociloKolicine, Oprema, ReceptVsebina } from "./podatki/tipi";

/**
 * Minute dela oseb. Če imajo vsi aktivni koraki vpisan čas, se seštejejo koraki (skaliranje, število oseb),
 * sicer veljajo standardni časi recepta.
 */
export function minuteNaloge(r: ReceptVsebina, narocilo: NarociloKolicine | null, oprema: readonly Oprema[] = []): number {
  const p = preracunaj(r, narocilo ?? { nacin: "sarze", sarze: 1, kosi: {} });
  const sarz = steviloSarz(r, narocilo, p.skupajG);
  const aktivni = r.koraki.filter((k) => k.tip !== "cakanje" && pogojVelja(k.pogoj, p));
  if (!aktivni.length || aktivni.some((k) => !k.stdCasMin))
    return (r.stdCasPripravaMin + r.stdCasDeloMin + r.stdCasPospravljanjeMin) * sarz;
  const faktor = r.osnovnaSarzaG ? p.skupajG / r.osnovnaSarzaG : 1;
  const kapaciteta = new Map(oprema.map((o) => [o.id, o.kapaciteta]));
  return aktivni.reduce(
    (a, k) => a + k.stdCasMin! * ponovitve(k, sarz, faktor, kapaciteta.get(k.opremaId ?? "")) * Math.max(1, k.minOseb ?? 1),
    0,
  );
}

export interface Opravilo {
  datum: string;
  min: number;
  osebe: string[]; // več = delo se v pregledu razdeli; prazno = brez osebe
}

/** Minute po ključu "datum|oseba"; brez osebe je "datum|". */
export function obremenitev(opravila: readonly Opravilo[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const o of opravila) {
    const osebe = o.osebe.length ? o.osebe : [""];
    for (const id of osebe) m.set(`${o.datum}|${id}`, (m.get(`${o.datum}|${id}`) ?? 0) + o.min / osebe.length);
  }
  return m;
}

export interface ZaRazporeditev {
  receptId: string;
  narocilo: NarociloKolicine | null;
  datum?: string; // vnaprej določen dan (rezervni termin cikla)
  nujno: boolean;
  rok: string | null; // najzgodnejši rok serije na zalogi
}

export interface Okolje {
  dnevi: readonly string[];
  recepti: ReadonlyMap<string, ReceptVsebina>;
  oprema: readonly Oprema[];
  obstojece: readonly Opravilo[];
  obstojeceNaloge: readonly NalogaZaOpremo[];
  maxMin: number;
  /** Kdo lahko ta dan dela nalogo tega recepta. */
  kandidati: (receptId: string, datum: string) => string[];
}

/**
 * Nujne in tiste s prejšnjim rokom najprej. Vsaka gre na prvi dan, ko ima kdo prostor in stroji niso
 * prezasedeni (najmanj zasedena oseba); če takega dne ni, na najmanj zasedenega (v pregledu rdeče).
 */
export function razporedi<T extends ZaRazporeditev>(novi: readonly T[], o: Okolje): (T & { datum: string; osebaId: string | null })[] {
  const opravila = [...o.obstojece];
  const naloge = [...o.obstojeceNaloge];
  const vrsta = [...novi].sort((a, b) => Number(b.nujno) - Number(a.nujno) || (a.rok ?? "9999").localeCompare(b.rok ?? "9999"));
  return vrsta.map((n) => {
    const r = o.recepti.get(n.receptId)!;
    const min = minuteNaloge(r, n.narocilo, o.oprema);
    const od = r.najzgodnejeDan ?? 1;
    const primerni = o.dnevi.filter((d) => danVTednu(d) >= od);
    const dnevi = n.datum ? [n.datum] : primerni.length ? primerni : o.dnevi;
    const stroji = new Set(r.koraki.map((k) => k.opremaId).filter(Boolean));
    const strojiProsti = (datum: string) =>
      !zasedenost([...naloge.filter((x) => x.datum === datum), { datum, receptId: n.receptId, narocilo: n.narocilo }], o.recepti, o.oprema)
        .some((z) => stroji.has(z.opremaId) && z.minute > z.naVoljoMin);
    const zdaj = obremenitev(opravila);
    const moznosti = dnevi.flatMap((datum) => {
      const prosti = strojiProsti(datum);
      return o.kandidati(n.receptId, datum)
        .map((id) => ({ datum, id, ze: zdaj.get(`${datum}|${id}`) ?? 0, prosti }))
        .sort((a, b) => a.ze - b.ze);
    });
    const izbira =
      moznosti.find((m) => m.prosti && m.ze + min <= o.maxMin) ??
      [...moznosti].sort((a, b) => Number(b.prosti) - Number(a.prosti) || a.ze - b.ze)[0];
    const datum = izbira?.datum ?? dnevi[0];
    const osebaId = izbira?.id ?? null;
    opravila.push({ datum, min, osebe: osebaId ? [osebaId] : [] });
    naloge.push({ datum, receptId: n.receptId, narocilo: n.narocilo });
    return { ...n, datum, osebaId };
  });
}
