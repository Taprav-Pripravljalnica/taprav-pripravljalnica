import { enostavno } from "@/lib/iskanje";
import type { ProdajaVrstica, Recept, RvcPredlog, Surovina } from "@/lib/podatki/tipi";

// Poraba iz prodaje: prodaja jedi (Mikrogram) → potrjeni normativ jedi (RVC) → izdelek iz Pripravljalnice (kg)
// → surovine recepta. Normativ je vedno na 1 enoto izdelka (kg ali kos), kot v listih RVC.

export interface VhodPorabe {
  prodaja: readonly ProdajaVrstica[];
  izlociKljuci: ReadonlySet<string>;
  normativi: readonly RvcPredlog[]; // samo potrjeni normativi
  recepti: readonly Recept[];
  surovine: readonly Surovina[];
  /** Ročna preslikava imen sestavin (ključ = enostavno ime) na surovino ali recept; prednost pred istim imenom. */
  /** Sestavine, ki niso del pripravljalnice (ključ = enostavno ime): preskočijo se. */
  prezri?: ReadonlySet<string>;
  preslikava?: ReadonlyMap<string, { surovinaId: string | null; receptId: string | null }>;
}

export type PoMesecih = Record<string, number>;

export interface RezultatPorabe {
  meseci: string[];
  izdelki: { receptId: string; ime: string; kg: PoMesecih }[];
  surovine: { surovinaId: string; ime: string; enota: "g" | "kos"; kolicina: PoMesecih }[];
  /** Delež vrednosti prodaje, za katerega je znan normativ jedi (0–1). */
  pokritje: number;
  nepokriteJedi: { ime: string; vrednost: number }[];
  nepoznaneSestavine: { ime: string; vrednost: number }[];
}

const NAJVEC_GLOBINA = 4;

export function izracunajPorabo(v: VhodPorabe): RezultatPorabe {
  const norm = new Map<string, { ime: string; sestavine: { ime: string; kolicina: number; enota: string }[] }>();
  for (const n of v.normativi) {
    const k = enostavno(n.ime);
    const z = norm.get(k) ?? { ime: n.ime, sestavine: [] };
    z.sestavine.push({ ime: n.sestavina ?? "", kolicina: n.vrednost, enota: n.enota });
    // isti izdelek v več listih: obdrži tistega z več sestavinami
    const prej = norm.get(k);
    if (!prej || prej.sestavine.length <= z.sestavine.length) norm.set(k, z);
  }
  const surovinaPoImenu = new Map(v.surovine.filter((s) => s.aktivna).map((s) => [enostavno(s.ime), s]));
  const surovinaPoId = new Map(v.surovine.map((s) => [s.id, s]));
  const receptPoId = new Map(v.recepti.map((r) => [r.id, r]));
  const receptPoImenu = new Map(v.recepti.filter((r) => r.aktiven).map((r) => [enostavno(r.ime), r]));

  const izdelki = new Map<string, { ime: string; kg: PoMesecih }>();
  const surovine = new Map<string, { ime: string; enota: "g" | "kos"; kolicina: PoMesecih }>();
  const nepoznane = new Map<string, number>();
  const dodaj = <T extends { [k: string]: unknown }>(m: Map<string, T>, id: string, ime: string, polje: string, mesec: string, n: number, extra: Partial<T> = {}) => {
    const z = m.get(id) ?? ({ ime, [polje]: {}, ...extra } as unknown as T);
    const po = z[polje] as PoMesecih;
    po[mesec] = (po[mesec] ?? 0) + n;
    m.set(id, z);
  };

  /** Razvije `kolicina` (v enotah izdelka) sestavine z imenom `ime` v izdelke in surovine; vrne false, če je ni mogoče. */
  function razvij(ime: string, enota: string, kolicina: number, mesec: string, vrednost: number, globina: number): boolean {
    const k = enostavno(ime);
    if (v.prezri?.has(k)) return true;
    const m = v.preslikava?.get(k);
    const s = (m?.surovinaId ? surovinaPoId.get(m.surovinaId) : undefined) ?? surovinaPoImenu.get(k);
    if (s) {
      if ((s.enota === "g" && enota === "kg") || (s.enota === "kos" && enota === "kos")) {
        dodaj(surovine, s.id, s.ime, "kolicina", mesec, s.enota === "g" ? kolicina * 1000 : kolicina, { enota: s.enota });
        return true;
      }
    }
    const r = (m?.receptId ? receptPoId.get(m.receptId) : undefined) ?? receptPoImenu.get(k);
    if (r && enota === "kg" && r.osnovnaSarzaG > 0) {
      dodaj(izdelki, r.id, r.ime, "kg", mesec, kolicina);
      const faktor = (kolicina * 1000) / r.osnovnaSarzaG;
      for (const x of r.sestavine) {
        const surovina = x.surovinaId ? v.surovine.find((q) => q.id === x.surovinaId) : undefined;
        if (!surovina) nepoznane.set(x.ime, (nepoznane.get(x.ime) ?? 0) + vrednost);
        else dodaj(surovine, surovina.id, surovina.ime, "kolicina", mesec, x.kolicinaG * faktor, { enota: surovina.enota });
      }
      return true;
    }
    const n = norm.get(k);
    if (n && globina < NAJVEC_GLOBINA) {
      for (const x of n.sestavine) if (!razvij(x.ime, x.enota, x.kolicina * kolicina, mesec, vrednost, globina + 1)) nepoznane.set(x.ime, (nepoznane.get(x.ime) ?? 0) + vrednost);
      return true;
    }
    return false;
  }

  let skupaj = 0;
  let pokrito = 0;
  const nepokrite = new Map<string, number>();
  const meseci = new Set<string>();
  for (const p of v.prodaja) {
    if (v.izlociKljuci.has(p.kljuc)) continue;
    meseci.add(p.mesec);
    skupaj += p.vrednost;
    const n = norm.get(p.kljuc);
    if (!n) {
      nepokrite.set(p.artikel, (nepokrite.get(p.artikel) ?? 0) + p.vrednost);
      continue;
    }
    pokrito += p.vrednost;
    for (const x of n.sestavine) if (!razvij(x.ime, x.enota, x.kolicina * p.kolicina, p.mesec, Math.abs(p.vrednost), 1)) nepoznane.set(x.ime, (nepoznane.get(x.ime) ?? 0) + Math.abs(p.vrednost));
  }
  const najvecje = (m: Map<string, number>) =>
    [...m.entries()].map(([ime, vrednost]) => ({ ime, vrednost: Math.round(vrednost) })).sort((a, b) => b.vrednost - a.vrednost).slice(0, 25);
  return {
    meseci: [...meseci].sort(),
    izdelki: [...izdelki.entries()].map(([receptId, x]) => ({ receptId, ...x })),
    surovine: [...surovine.entries()].map(([surovinaId, x]) => ({ surovinaId, ...x })),
    pokritje: skupaj > 0 ? pokrito / skupaj : 0,
    nepokriteJedi: najvecje(nepokrite),
    nepoznaneSestavine: najvecje(nepoznane),
  };
}

/** Povprečna poraba na teden iz mesečnih vsot (en mesec = 52,18/12 tedna). */
export function naTeden(po: PoMesecih, mesecev: number): number {
  const vsota = Object.values(po).reduce((a, b) => a + b, 0);
  return mesecev > 0 ? vsota / ((mesecev * 52.18) / 12) : 0;
}
