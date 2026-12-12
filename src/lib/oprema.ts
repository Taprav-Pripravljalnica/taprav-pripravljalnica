// Oprema (Dopolnilo 3 G): zasedenost strojev po dnevih. Čista logika brez baze.

import { pogojVelja, preracunaj } from "./preracun";
import type { NarociloKolicine, Oprema, ReceptVsebina } from "./podatki/tipi";

export interface NalogaZaOpremo {
  datum: string;
  receptId: string | null;
  narocilo: NarociloKolicine | null;
}

export interface Zasedenost {
  datum: string;
  opremaId: string;
  ime: string;
  minute: number;
  naVoljoMin: number;
  /** Ime nadomestnega stroja, če je ta prezaseden, nadomestni pa ima za presežek še prostor. */
  nadomestek: string | null;
}

/** Naloga, večja od največje šarže, šteje večkrat; brez količine ali največje šarže enkrat. */
export function steviloSarz(r: ReceptVsebina, narocilo: NarociloKolicine | null, skupajG: number): number {
  return r.sarzaMaxKg && narocilo ? Math.max(1, Math.ceil(skupajG / 1000 / r.sarzaMaxKg - 1e-9)) : 1;
}

/** Sešteje čas strojev po dnevih. Naloga, večja od največje šarže, šteje večkrat; brez količine enkrat. */
export function zasedenost(
  naloge: readonly NalogaZaOpremo[],
  recepti: ReadonlyMap<string, ReceptVsebina>,
  oprema: readonly Oprema[],
): Zasedenost[] {
  const stroji = new Map(oprema.map((o) => [o.id, o]));
  const minute = new Map<string, number>(); // "datum|oprema" -> min
  for (const n of naloge) {
    const r = n.receptId ? recepti.get(n.receptId) : undefined;
    if (!r) continue;
    const p = preracunaj(r, n.narocilo ?? { nacin: "sarze", sarze: 1, kosi: {} });
    const sarz = steviloSarz(r, n.narocilo, p.skupajG);
    for (const k of r.koraki) {
      if (!k.opremaId || !k.opremaMin || !stroji.has(k.opremaId) || !pogojVelja(k.pogoj, p)) continue;
      const kljuc = `${n.datum}|${k.opremaId}`;
      minute.set(kljuc, (minute.get(kljuc) ?? 0) + sarz * k.opremaMin);
    }
  }
  return [...minute]
    .map(([kljuc, min]) => {
      const [datum, id] = kljuc.split("|");
      const o = stroji.get(id)!;
      const naVoljoMin = o.ureNaDan * 60;
      const n = o.nadomestekId ? stroji.get(o.nadomestekId) : undefined;
      const prostoNadomestka = n?.aktivna ? n.ureNaDan * 60 - (minute.get(`${datum}|${n.id}`) ?? 0) : 0;
      const nadomestek = min > naVoljoMin && prostoNadomestka >= min - naVoljoMin ? n!.ime : null;
      return { datum, opremaId: id, ime: o.ime, minute: min, naVoljoMin, nadomestek };
    })
    .sort((a, b) => a.datum.localeCompare(b.datum) || a.ime.localeCompare(b.ime, "sl"));
}
