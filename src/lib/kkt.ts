// KKT v izvedbi: številčne meje in besedilo, ki se zapiše v evidenco (HACCP).

import type { MejaKkt } from "./podatki/tipi";
import { fmt } from "./preracun";

/** Vpisano besedilo v število (»3,5«, »-18«); null, če ni veljavno. */
export function vrednostIzVnosa(t: string): number | null {
  const x = t.trim().replace("−", "-").replace(",", ".");
  return /^-?\d+(\.\d+)?$/.test(x) ? Number(x) : null;
}

export function jeVMejah(v: number, m: MejaKkt): boolean {
  return (m.min === null || v >= m.min) && (m.max === null || v <= m.max);
}

/** »2–4 °C«, »≤ 4 °C«, »≥ 75 °C« */
export function opisMeje(m: MejaKkt): string {
  const meje =
    m.min !== null && m.max !== null
      ? `${fmt(m.min, 3)} do ${fmt(m.max, 3)}`
      : m.max !== null
        ? `≤ ${fmt(m.max, 3)}`
        : `≥ ${fmt(m.min ?? 0, 3)}`;
  return `${meje} ${m.enota}`.trim();
}

/** Besedilo KKT za zapis v izvedbo, npr. »Temperatura: 3,5 °C« ali »NI OK – Temperatura: 8 °C«. */
export function zapisKkt(besedilo: string, vrednost: number | null, meja: MejaKkt | null | undefined, niOk: boolean): string {
  const v = vrednost === null ? "" : `: ${fmt(vrednost, 3)} ${meja?.enota ?? ""}`.trimEnd();
  return `${niOk ? "NI OK – " : ""}${besedilo}${v}`;
}

/** Meje iz vrstic baze; polje se doda samo, če ima korak kakšno številčno KKT. */
export function mejeIzVrstic(vrstice: Record<string, unknown>[]): { kktMeje?: (MejaKkt | null)[] } {
  const st = (x: unknown) => (x === null || x === undefined ? null : Number(x));
  const kktMeje = vrstice.map((x) => {
    const min = st(x.meja_min);
    const max = st(x.meja_max);
    return min === null && max === null ? null : { enota: (x.enota as string | null) ?? "", min, max };
  });
  return kktMeje.some(Boolean) ? { kktMeje } : {};
}
