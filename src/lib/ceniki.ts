// Ceniki in marže (Dopolnilo 2): čista logika brez baze.

import type { CenikVnos, Nastavitve, Oprema, ReceptVsebina } from "./podatki/tipi";
import { preracunaj } from "./preracun";
import { standardIzvedbe } from "./standard";
import { izracunajStrosek, type CeneMapa } from "./strosek";

export interface Marza {
  eur: number;
  /** Marža glede na prodajno ceno (cena − strošek) / cena × 100. Pri ceni 0 je null. */
  pct: number | null;
}

export function izracunajMarzo(cena: number, strosek: number): Marza {
  const eur = Math.round((cena - strosek) * 10000) / 10000;
  return { eur, pct: cena > 0 ? Math.round((eur / cena) * 1000) / 10 : null };
}

/**
 * Cena, ki velja na dan: najnovejši vnos (po datumu »velja od«, nato po vnosu)
 * za kupca (ali »kaj če« pri kupecId = null) in izdelek. Vnosi so urejeni najnovejši najprej.
 */
export function veljavnaCena(
  vnosi: readonly CenikVnos[],
  kupecId: string | null,
  receptId: string,
  embalazaKljuc: string,
  dan: string,
): CenikVnos | null {
  return (
    vnosi.find(
      (v) =>
        v.receptId === receptId &&
        v.embalazaKljuc === embalazaKljuc &&
        (kupecId === null ? v.kajCe : !v.kajCe && v.kupecId === kupecId) &&
        v.veljaOd <= dan,
    ) ?? null
  );
}

export interface StrosekEnote {
  kljuc: string;
  naKos: number;
  nepopoln: boolean;
  manjka: string[];
}

/**
 * Planirani strošek na enoto vsake embalaže recepta, za 1 osnovno šaržo.
 * (Na enoto embalaže je neodvisen od izbrane količine, zato je 1 šarža dovolj za primerjavo z ceno.)
 */
export function stroskiNaEnoto(
  recept: ReceptVsebina,
  cene: CeneMapa,
  nastavitve: Nastavitve,
  imenaSurovin: ReadonlyMap<string, { ime: string; enota: "g" | "kos" }>,
  oprema: readonly Oprema[] = [],
): StrosekEnote[] {
  const p = preracunaj(recept, { nacin: "sarze", sarze: 1, kosi: {} });
  const std = standardIzvedbe(recept, null, oprema, nastavitve.ciscenjeMin ?? 5);
  const s = izracunajStrosek({ recept, preracun: p, cene, nastavitve, imenaSurovin, delovniMin: std.osebaMin, brezCasa: std.brezCasa });
  return s.naEnoto.map((e) => ({ kljuc: e.kljuc, naKos: e.naKos, nepopoln: s.nepopoln, manjka: s.manjka }));
}
