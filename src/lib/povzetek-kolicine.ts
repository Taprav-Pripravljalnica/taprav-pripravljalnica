import type { NarociloKolicine, ReceptVsebina } from "./podatki/tipi";
import type { Besedila } from "./besedila";
import { vOklepaju } from "./pakiranje";
import { fmt, preracunaj } from "./preracun";

/** Kaj nastane, npr. "5 × Vakuum vrečka 1 kg (KT) · 244 × Omačnica …"; teža le, če ni nobenega kosa. */
export function povzetekKolicine(r: ReceptVsebina, n: NarociloKolicine, S: Besedila["skatle"]): string {
  const p = preracunaj(r, n);
  const vSkatli = new Map(r.embalaza.map((e) => [e.kljuc, e.vSkatli]));
  const deli = p.embalaza.filter((e) => e.kosi > 0).map((e) => `${fmt(e.kosi)}${vOklepaju(e.kosi, vSkatli.get(e.kljuc), S)} × ${e.ime} (${e.kupec})`);
  return deli.join(" · ") || `${fmt(p.skupajG / 1000, 2)} kg`;
}
