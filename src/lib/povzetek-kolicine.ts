import type { NarociloKolicine, ReceptVsebina } from "./podatki/tipi";
import { fmt, preracunaj } from "./preracun";

/** Kratek opis količine za plan, npr. "17,22 kg · 5 × Vakuum vrečka 1 kg (KT) · 244 × Omačnica …". */
export function povzetekKolicine(r: ReceptVsebina, n: NarociloKolicine): string {
  const p = preracunaj(r, n);
  const deli = [`${fmt(p.skupajG / 1000, 2)} kg`];
  for (const e of p.embalaza) if (e.kosi > 0) deli.push(`${fmt(e.kosi)} × ${e.ime} (${e.kupec})`);
  return deli.join(" · ");
}
