import "server-only";
import { podatki, type Podatki } from "@/lib/podatki";
import { VRSTE_ZAPRTIJ, type Uporabnik, type VrstaZaprtja } from "@/lib/podatki/tipi";
import { danes, dodajDni, veljavenDatum } from "@/lib/datum";
import { ZAPIRA, delovniDanPred, zaprtiDnevi } from "@/lib/zaprtja";

// Koledar zaprtij in posebnih dni – ureja samo admin. Nič se ne briše, samo prekliče.

export class NapakaKoledarja extends Error {}

/** Zaprti dnevi od `od` do `do_` vključno (za plan, osnutek, predloge). */
export async function zaprtiNaOknu(p: Podatki, od: string, do_: string): Promise<Set<string>> {
  return zaprtiDnevi(await p.seznamZaprtij(od), od, do_);
}

/** Zaprtja od danes naprej za zaslon koledarja. */
export async function seznamZaprtij() {
  return (await podatki()).seznamZaprtij(dodajDni(danes(), -366));
}

export async function dodajZaprtje(u: Uporabnik, v: { od: unknown; do_: unknown; vrsta: unknown; opis: unknown }) {
  if (u.vloga !== "admin") throw new NapakaKoledarja("To lahko naredi samo admin.");
  const do_ = v.do_ || v.od;
  if (!veljavenDatum(v.od) || !veljavenDatum(do_)) throw new NapakaKoledarja("Izberi datum.");
  if (do_ < v.od) throw new NapakaKoledarja("Datum »do« je pred datumom »od«.");
  if (!VRSTE_ZAPRTIJ.includes(v.vrsta as VrstaZaprtja)) throw new NapakaKoledarja("Izberi vrsto.");
  const opis = typeof v.opis === "string" ? v.opis.trim().slice(0, 120) : "";
  const p = await podatki();
  await p.dodajZaprtje({ od: v.od, do_, vrsta: v.vrsta as VrstaZaprtja, opis, vneselId: u.id });
  return ZAPIRA.includes(v.vrsta as VrstaZaprtja) ? prestaviPredZaprtje(p, v.od, do_) : null;
}

/** Odprte naloge z zaprtih dni gredo na zadnji delovni dan pred zaprtjem, da zaloga vseeno je. */
async function prestaviPredZaprtje(p: Podatki, od: string, do_: string) {
  const dan = danes();
  const naloge = (await p.planNaloge(od < dan ? dan : od, do_)).filter((n) => n.status === "odprto" || n.status === "prevzeto");
  if (!naloge.length) return null;
  const { delovniDnevi = [1, 2, 3, 4, 5] } = await p.nastavitve();
  const na = delovniDanPred(od, dan, await zaprtiNaOknu(p, dan, do_), delovniDnevi);
  if (!na) return null;
  const ze = await p.planNaloge(na, na);
  await p.razporediDan(na, [...ze, ...naloge].map((n) => n.id));
  return { st: naloge.length, na };
}

export async function prekliciZaprtje(u: Uporabnik, id: string) {
  if (u.vloga !== "admin") throw new NapakaKoledarja("To lahko naredi samo admin.");
  await (await podatki()).prekliciZaprtje(id);
}
