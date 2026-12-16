// Meritve časov po korakih (Dopolnilo 3 G2). Čista logika: vsaka končana izvedba je meritev.

import { ponovitve, steviloSarz } from "./oprema";
import { pogojVelja, preracunaj } from "./preracun";
import type { IzvedbaZaRezultate, Korak, Oprema, ReceptVerzija, ReceptVsebina, UvozenaMeritev } from "./podatki/tipi";

export const MIN_MERITEV = 3;

/** Isti korak v dveh verzijah recepta: po ključu; stare verzije ga nimajo, zato po besedilu. */
const isti = (a: Korak, b: Korak) => (a.kljuc && b.kljuc ? a.kljuc === b.kljuc : a.besedilo === b.besedilo);

/** Kar spremeni delo v koraku. Standardni čas sam ni sprememba koraka. */
const opis = (k: Korak) =>
  JSON.stringify([
    k.besedilo, k.tip ?? "aktivno", k.minOseb ?? 1, k.skaliranje ?? "fiksno",
    k.opremaId ?? null, k.opremaMin ?? null, k.opremaKolicina ?? null,
  ]);

export function mediana(a: readonly number[]): number | null {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y);
  const i = s.length >> 1;
  return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2;
}

export interface Meritev {
  verzija: number;
  min: number; // preračunano na 1 šaržo
}

/** Meritve enega koraka: čas brez pavz (pri čakanju se čakanje šteje). */
export function meritveKoraka(
  korak: Korak,
  izvedbe: readonly IzvedbaZaRezultate[],
  verzije: ReadonlyMap<number, ReceptVsebina>,
  oprema: readonly Oprema[],
): Meritev[] {
  const rezultat: Meritev[] = [];
  for (const { izvedba, koraki, pavze, pomocnikov } of izvedbe) {
    // Normativ velja za toliko oseb, kot jih pričakuje korak (pomočnik lahko naredi korak vnaprej).
    if (pomocnikov != null && pomocnikov > 0 !== (korak.minOseb ?? 1) > 1) continue;
    const r = verzije.get(izvedba.receptVerzija);
    if (!r) continue;
    const p = preracunaj(r, izvedba.narocilo);
    const sarz = steviloSarz(r, izvedba.narocilo, p.skupajG);
    const faktor = r.osnovnaSarzaG ? p.skupajG / r.osnovnaSarzaG : 1;
    // Korak, na katerega se oseba vrne, je ena meritev: vsi njegovi intervali skupaj.
    const vsote = new Map<number, number>();
    for (const m of koraki) {
      const k = m.korakSt === null || m.korakSt === undefined ? undefined : r.koraki[m.korakSt];
      if (!k || m.konec === null || !isti(k, korak) || !pogojVelja(k.pogoj, p)) continue;
      const odmor = pavze
        .filter((x) => !(k.tip === "cakanje" && x.vrsta === "cakanje"))
        .reduce((a, x) => a + Math.max(0, Math.min(m.konec!, x.konec ?? m.konec!) - Math.max(m.zacetek, x.zacetek)), 0);
      vsote.set(m.korakSt!, (vsote.get(m.korakSt!) ?? 0) + m.konec - m.zacetek - odmor);
    }
    for (const [korakSt, ms] of vsote) {
      const k = r.koraki[korakSt];
      const krat = ponovitve(k, sarz, faktor, oprema.find((o) => o.id === k.opremaId)?.kapaciteta);
      const min = ms / 60_000 / krat;
      if (min > 0) rezultat.push({ verzija: izvedba.receptVerzija, min });
    }
  }
  return rezultat;
}

/** Zadnja verzija, v kateri se je korak spremenil (null = nikoli, odkar obstaja). */
export function zadnjaSprememba(korak: Korak, verzije: readonly ReceptVerzija[]): ReceptVerzija | null {
  const padajoce = [...verzije].sort((a, b) => b.verzija - a.verzija);
  for (let i = 0; i + 1 < padajoce.length; i++) {
    const prej = padajoce[i + 1].vsebina.koraki.find((k) => isti(k, korak));
    if (!prej) return null;
    if (opis(prej) !== opis(korak)) return padajoce[i];
  }
  return null;
}

export interface PovzetekKoraka {
  n: number; // meritve od zadnje spremembe
  mediana: number | null;
  sprememba: { cas: string; prej: number | null; odstopanjePct: number | null } | null;
}

export function povzetekKoraka(
  korak: Korak,
  verzije: readonly ReceptVerzija[],
  izvedbe: readonly IzvedbaZaRezultate[],
  oprema: readonly Oprema[],
  uvozene: readonly UvozenaMeritev[] = [],
): PovzetekKoraka {
  const vse = meritveKoraka(korak, izvedbe, new Map(verzije.map((v) => [v.verzija, v.vsebina])), oprema);
  const kapaciteta = oprema.find((o) => o.id === korak.opremaId)?.kapaciteta;
  for (const m of uvozene) {
    if (m.korakKljuc !== korak.kljuc) continue;
    const sarz = Math.max(1, Math.ceil(m.faktor - 1e-9));
    vse.push({ verzija: m.verzija, min: m.minute / ponovitve(korak, sarz, m.faktor, kapaciteta) });
  }
  const s = zadnjaSprememba(korak, verzije);
  const od = s?.verzija ?? 0;
  const po = vse.filter((m) => m.verzija >= od).map((m) => m.min);
  const prej = mediana(vse.filter((m) => m.verzija < od).map((m) => m.min));
  const zdaj = mediana(po);
  return {
    n: po.length,
    mediana: zdaj,
    sprememba: s ? { cas: s.cas, prej, odstopanjePct: prej && zdaj ? (zdaj / prej - 1) * 100 : null } : null,
  };
}

/** Poznejši koraki, ki lahko tečejo vzporedno s trenutnim in imajo vse »pred tem« že končano. */
export function lahkoZacne<T extends Korak>(koraki: readonly T[], i: number): T[] {
  const k = koraki[i];
  const odprti = new Set(koraki.slice(i).map((x) => x.kljuc));
  return koraki
    .slice(i + 1)
    .filter((n) => (k.vzporedno?.includes(n.kljuc ?? "") || n.vzporedno?.includes(k.kljuc ?? "")) && !n.predTem?.some((x) => odprti.has(x)));
}
