// Vnos izplena: besedilo iz polja (število ali majhen račun, npr. 17*5) → število. Brez eval.

/** `17*5`, `17x5`, `17×5`, `100+20-5`, `2,5*4` → število; prazno ali neveljavno → null. Množenje pred seštevanjem; brez oklepajev. */
export function izracunaj(besedilo: string): number | null {
  const s = besedilo.replace(/\s/g, "").replace(/,/g, ".").replace(/[x×X]/g, "*");
  const stevilo = "(?:\\d+(?:\\.\\d+)?|\\.\\d+)";
  if (!new RegExp(`^${stevilo}(?:[*+-]${stevilo})*$`).test(s)) return null;
  const vsota = (s.match(/[+-]?[^+-]+/g) ?? []).reduce((v, clen) => {
    const [znak, brez] = clen[0] === "-" || clen[0] === "+" ? [clen[0], clen.slice(1)] : ["+", clen];
    const zmnozek = brez.split("*").reduce((a, f) => a * Number(f), 1);
    return v + (znak === "-" ? -zmnozek : zmnozek);
  }, 0);
  return Number.isFinite(vsota) && vsota >= 0 ? Math.round(vsota * 1000) / 1000 : null;
}

/** Ali besedilo vsebuje račun (ne samo število): takrat se pod poljem pokaže rezultat. */
export const jeRacun = (besedilo: string) => /[*+\-x×X]/.test(besedilo);

export const KLJUC_TEZE = "teza";

export type IzplenVnos = Record<string, string>;
export type Izplen = { kosi: Record<string, number> | null; teza: number | null };

/**
 * Vnos → izplen. Vsaka embalaža s planom nad 0 mora biti vpisana (vpisan 0 velja, prazno ne);
 * pri embalaži s planom 0 prazno velja 0. Brez embalaže mora biti vpisana teža. Nepopolno ali neveljavno → null.
 */
export function izplenIzVnosa(embalaza: { kljuc: string; kosi: number }[], vnos: IzplenVnos): Izplen | null {
  if (!embalaza.length) {
    const t = izracunaj(vnos[KLJUC_TEZE] ?? "");
    return t === null ? null : { kosi: null, teza: t };
  }
  const kosi: Record<string, number> = {};
  for (const e of embalaza) {
    const b = (vnos[e.kljuc] ?? "").trim();
    const n = b === "" && e.kosi <= 0 ? 0 : izracunaj(b);
    if (n === null) return null;
    kosi[e.kljuc] = Math.floor(n);
  }
  return { kosi, teza: null };
}
