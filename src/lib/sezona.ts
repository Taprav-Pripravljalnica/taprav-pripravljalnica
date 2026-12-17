import type { ProdajaPovezava, ProdajaVrstica } from "@/lib/podatki/tipi";

// Sezonski faktorji iz mesečne prodaje (Mikrogram). Faktor meseca = povprečna prodaja tega meseca /
// povprečje vseh mesecev. Uporabljamo samo razmerje med meseci, zato enote (porcije, kosi) niso pomembne.

/** Do tu so faktorji »okvirni« (en letni cikel ne loči sezone od naključja). */
export const MESECEV_ZA_SIGURNOST = 24;
const NAJMANJ_MESECEV_RECEPTA = 6;
export const MEJA_RAZMERJA = { min: 0.6, max: 1.5 } as const;
const OPAZNO = 0.15;

export interface Faktorji {
  skupni: number[] | null; // 12 faktorjev (januar = 0)
  poReceptu: Map<string, number[]>;
  mesecev: number; // koliko različnih mesecev prodaje
  okvirno: boolean;
}

function faktorji(poMesecih: Map<string, number>): number[] | null {
  const poKoledarskem: number[][] = Array.from({ length: 12 }, () => []);
  for (const [m, v] of poMesecih) poKoledarskem[Number(m.slice(5)) - 1].push(v);
  if (poKoledarskem.some((x) => x.length === 0)) return null;
  const povp = poKoledarskem.map((x) => x.reduce((a, b) => a + b, 0) / x.length);
  const vsa = povp.reduce((a, b) => a + b, 0) / 12;
  return vsa > 0 ? povp.map((x) => x / vsa) : null;
}

export function izracunajFaktorje(vrstice: readonly ProdajaVrstica[], povezave: readonly ProdajaPovezava[]): Faktorji {
  const skupni = new Map<string, number>();
  const poReceptu = new Map<string, Map<string, number>>();
  const recept = new Map(povezave.filter((p) => p.receptId && !p.izloci).map((p) => [p.kljuc, p.receptId!]));
  for (const v of vrstice) {
    skupni.set(v.mesec, (skupni.get(v.mesec) ?? 0) + v.vrednost);
    const r = recept.get(v.kljuc);
    if (!r) continue;
    const m = poReceptu.get(r) ?? new Map<string, number>();
    m.set(v.mesec, (m.get(v.mesec) ?? 0) + v.kolicina);
    poReceptu.set(r, m);
  }
  const f = new Map<string, number[]>();
  for (const [r, m] of poReceptu) {
    const x = m.size >= NAJMANJ_MESECEV_RECEPTA ? faktorji(m) : null;
    if (x) f.set(r, x);
  }
  return { skupni: faktorji(skupni), poReceptu: f, mesecev: skupni.size, okvirno: skupni.size < MESECEV_ZA_SIGURNOST };
}

/** Razmerje porabe v `mesecPorabe` proti `mesecZdaj` (1–12); null brez podatkov. Recept brez lastnih podatkov dobi skupni faktor. */
export function razmerjeSezone(f: Faktorji, receptId: string, mesecZdaj: number, mesecPorabe: number): number | null {
  const x = f.poReceptu.get(receptId) ?? f.skupni;
  if (!x) return null;
  const r = x[mesecPorabe - 1] / x[mesecZdaj - 1];
  return Number.isFinite(r) ? Math.min(MEJA_RAZMERJA.max, Math.max(MEJA_RAZMERJA.min, r)) : null;
}

/**
 * Za koliko se cilj spremeni zaradi sezone (lahko negativno): samo če se razmerje od 1 razlikuje za več kot 15 %.
 * Cilj ne pade pod minimum in pri povečanju ne preseže porabe v roku uporabe (`najvec`).
 */
export function spremembaZaSezono(cilj: number, minimum: number, razmerje: number | null, najvec: number | null): number {
  if (razmerje === null || Math.abs(razmerje - 1) <= OPAZNO) return 0;
  let novi = Math.max(minimum, Math.round(cilj * razmerje));
  if (novi > cilj && najvec !== null) novi = Math.max(cilj, Math.min(novi, najvec));
  return novi - cilj;
}
