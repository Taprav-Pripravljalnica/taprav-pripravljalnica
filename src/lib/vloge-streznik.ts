import "server-only";
import { podatki, type Podatki } from "@/lib/podatki";
import { VRSTE_ODSOTNOSTI, type PlanNaloga, type Uporabnik, type VrstaOdsotnosti } from "@/lib/podatki/tipi";
import { danes, veljavenDatum } from "@/lib/datum";
import { lastnikiVloge, zLastnikom, type NalogaZLastnikom, type StanjeUrnika } from "@/lib/urnik";

// Delovne vloge, fiksni urnik in odsotnosti – ureja samo admin. Nič se ne briše.

export class NapakaUrnika extends Error {}

function samoAdmin(u: Uporabnik) {
  if (u.vloga !== "admin") throw new NapakaUrnika("To lahko naredi samo admin.");
}

/** Vse, kar rabimo za določitev lastnikov od današnjega dne naprej. */
export async function stanjeUrnika(p: Podatki): Promise<StanjeUrnika> {
  const [uporabniki, vloge, urniki, odsotnosti] = await Promise.all([
    p.seznamUporabnikov(),
    p.seznamVlog(),
    p.seznamUrnikov(),
    p.seznamOdsotnosti(danes()),
  ]);
  return { uporabniki, vloge, urniki, odsotnosti };
}

/** Nalogam doda lastnika po vlogi in urniku (za prikaz). */
export async function zLastniki(naloge: PlanNaloga[]): Promise<NalogaZLastnikom[]> {
  const s = await stanjeUrnika(await podatki());
  return naloge.map((n) => zLastnikom(n, danes(), s));
}

/** Ob prevzemu, začetku ali koncu si zapomni, kdo je bil takrat privzeti lastnik (zgodovina). */
export async function zabeleziPrivzetega(p: Podatki, n: PlanNaloga) {
  if (!n.vlogaId || n.privzetiLastnikId) return;
  const d = danes();
  const l = lastnikiVloge(n.vlogaId, n.datum < d ? d : n.datum, await stanjeUrnika(p));
  if (l.length === 1) await p.posodobiNalogo(n.id, { privzetiLastnikId: l[0].id });
}

async function zNapako<T>(fn: () => Promise<T>) {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof Error && /obvezno|že obstaja/.test(e.message)) throw new NapakaUrnika(e.message);
    throw e;
  }
}

const imeVloge = (x: unknown) => (typeof x === "string" ? x.trim().slice(0, 60) : "");

export async function dodajVlogo(u: Uporabnik, ime: unknown) {
  samoAdmin(u);
  await zNapako(async () => (await podatki()).dodajVlogo(imeVloge(ime)));
}

export async function urediVlogo(u: Uporabnik, id: string, v: { ime?: unknown; aktivna?: unknown }) {
  samoAdmin(u);
  const p = await podatki();
  if (!(await p.seznamVlog()).some((x) => x.id === id)) throw new NapakaUrnika("Vloga ne obstaja.");
  await zNapako(() =>
    p.posodobiVlogo(id, {
      ...(v.ime !== undefined ? { ime: imeVloge(v.ime) } : {}),
      ...(typeof v.aktivna === "boolean" ? { aktivna: v.aktivna } : {}),
    }),
  );
}

const URA = /^([01]\d|2[0-3]):[0-5]\d$/;

/** `kdo` je "u:<id osebe>" ali "v:<id vloge>". */
export async function dodajUrnik(u: Uporabnik, v: { kdo: unknown; dnevi: unknown; od: unknown; do_: unknown }) {
  samoAdmin(u);
  const p = await podatki();
  const [vrsta, id] = typeof v.kdo === "string" ? v.kdo.split(":") : [];
  const obstaja =
    vrsta === "u" ? (await p.uporabnikPoId(id))?.aktiven : vrsta === "v" && (await p.seznamVlog()).some((x) => x.id === id && x.aktivna);
  if (!obstaja) throw new NapakaUrnika("Izberi osebo ali vlogo.");
  const dnevi = [...new Set((Array.isArray(v.dnevi) ? v.dnevi : []).filter((d): d is number => Number.isInteger(d) && d >= 1 && d <= 7))].sort();
  if (!dnevi.length) throw new NapakaUrnika("Izberi vsaj en dan.");
  const ura = (x: unknown) => {
    if (x === "" || x === null || x === undefined) return null;
    if (typeof x !== "string" || !URA.test(x)) throw new NapakaUrnika("Ura mora biti v obliki 07:00.");
    return x;
  };
  await p.dodajUrnik({ uporabnikId: vrsta === "u" ? id : null, vlogaId: vrsta === "v" ? id : null, dnevi, od: ura(v.od), do_: ura(v.do_) });
}

export async function arhivirajUrnik(u: Uporabnik, id: string) {
  samoAdmin(u);
  await (await podatki()).arhivirajUrnik(id);
}

export async function dodajOdsotnost(u: Uporabnik, v: { uporabnikId: unknown; od: unknown; do_: unknown; vrsta: unknown }) {
  samoAdmin(u);
  const p = await podatki();
  const oseba = typeof v.uporabnikId === "string" && v.uporabnikId ? await p.uporabnikPoId(v.uporabnikId) : null;
  if (!oseba?.aktiven) throw new NapakaUrnika("Izberi osebo.");
  const do_ = v.do_ || v.od;
  if (!veljavenDatum(v.od) || !veljavenDatum(do_)) throw new NapakaUrnika("Izberi datum.");
  if (do_ < v.od) throw new NapakaUrnika("Datum »do« je pred datumom »od«.");
  if (!VRSTE_ODSOTNOSTI.includes(v.vrsta as VrstaOdsotnosti)) throw new NapakaUrnika("Izberi vrsto odsotnosti.");
  await p.dodajOdsotnost({ uporabnikId: oseba.id, od: v.od, do_, vrsta: v.vrsta as VrstaOdsotnosti, vneselId: u.id });
}

export async function prekliciOdsotnost(u: Uporabnik, id: string) {
  samoAdmin(u);
  await (await podatki()).prekliciOdsotnost(id);
}
