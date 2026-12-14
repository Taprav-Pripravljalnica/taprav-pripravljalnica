// Kdo je na dan naloge prisoten in čigava je naloga (Dopolnilo 3, del C).
// Čista logika brez baze.

import { danVTednu } from "./datum";
import type { DelovnaVloga, Odsotnost, PlanNaloga, Uporabnik, Urnik } from "./podatki/tipi";

export interface StanjeUrnika {
  uporabniki: Uporabnik[];
  vloge: DelovnaVloga[];
  urniki: Urnik[];
  odsotnosti: Odsotnost[];
}

/**
 * Odsotnost vedno velja. Sicer odloča urnik osebe; če ga nima, urnik vloge;
 * če tudi tega ni, velja oseba za prisotno.
 */
export function jePrisoten(uporabnikId: string, vlogaId: string, datum: string, s: Pick<StanjeUrnika, "urniki" | "odsotnosti">): boolean {
  if (s.odsotnosti.some((o) => o.uporabnikId === uporabnikId && o.od <= datum && datum <= o.do_)) return false;
  const osebni = s.urniki.filter((u) => u.uporabnikId === uporabnikId);
  const veljavni = osebni.length ? osebni : s.urniki.filter((u) => u.vlogaId === vlogaId);
  return !veljavni.length || veljavni.some((u) => u.dnevi.includes(danVTednu(datum)));
}

/** Prisotne osebe s to vlogo na ta dan. Arhivirana vloga nima lastnikov. */
export function lastnikiVloge(vlogaId: string, datum: string, s: StanjeUrnika): Uporabnik[] {
  if (!s.vloge.some((v) => v.id === vlogaId && v.aktivna)) return [];
  return s.uporabniki.filter((u) => u.aktiven && u.delovneVloge.includes(vlogaId) && jePrisoten(u.id, vlogaId, datum, s));
}

export type NalogaZLastnikom = PlanNaloga & {
  /** Naloga je lastnikova brez »Prevzemi«; v bazi je še odprta. */
  samodejni?: boolean;
  /** Ime vloge, ko si nalogo deli več prisotnih oseb. */
  zaVlogo?: string | null;
  kandidati?: string[];
};

/**
 * Odprti nalogi z vlogo doda lastnika: en prisoten → naloga je njegova, več → naloga vloge,
 * nihče → ostane odprta. Za zamujene naloge šteje današnji dan.
 */
export function zLastnikom(n: PlanNaloga, danes: string, s: StanjeUrnika): NalogaZLastnikom {
  if (n.status !== "odprto" || !n.vlogaId) return n;
  const l = lastnikiVloge(n.vlogaId, n.datum < danes ? danes : n.datum, s);
  if (l.length === 1) return { ...n, status: "prevzeto", prevzelId: l[0].id, prevzelIme: l[0].ime, samodejni: true };
  return l.length ? { ...n, zaVlogo: n.vlogaIme, kandidati: l.map((u) => u.id) } : n;
}

/** Plan za zaposlenega: najprej njegove naloge, nato proste, tuje in končane. */
export function razvrstiNaloge<T extends NalogaZLastnikom>(naloge: T[], uporabnikId: string) {
  const r = { moje: [] as T[], prosto: [] as T[], drugi: [] as T[], koncano: [] as T[] };
  for (const n of naloge) {
    if (n.status === "koncano") r.koncano.push(n);
    else if (n.prevzelId === uporabnikId || n.kandidati?.includes(uporabnikId)) r.moje.push(n);
    else if (n.status === "odprto") r.prosto.push(n);
    else r.drugi.push(n);
  }
  return r;
}
