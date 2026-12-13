import "server-only";
import { podatki } from "@/lib/podatki";
import type { MoznostiOdpisa, ReceptVsebina } from "@/lib/podatki/tipi";
import { trenutniJezik } from "@/lib/jezik";
import { prevediRecept, type ImenaSurovin } from "@/lib/prevod-recepta";

/** Imena surovin v vseh jezikih (za prikaz sestavin). */
export async function imenaSurovin(): Promise<ImenaSurovin> {
  return new Map((await (await podatki()).seznamSurovin()).map((s) => [s.id, s.prevodi]));
}

/** Seznam za »Kaj odpisuješ?«: šifrant (tudi embalaža in nalepke) in izdelki, v jeziku osebe. */
export async function moznostiOdpisa(): Promise<MoznostiOdpisa> {
  const p = await podatki();
  const jezik = await trenutniJezik();
  const [surovine, povzetki] = await Promise.all([p.seznamSurovin(), p.seznamReceptov()]);
  const recepti = await Promise.all(povzetki.filter((r) => r.aktiven).map((r) => p.receptPoId(r.id)));
  return {
    surovine: surovine
      .filter((s) => s.aktivna)
      .map((s) => ({ id: s.id, ime: (jezik !== "sl" && s.prevodi[jezik]) || s.ime, enota: s.enota })),
    izdelki: recepti.flatMap((r) => (r ? [{ id: r.id, ime: (jezik !== "sl" && r.prevodi?.[jezik]?.ime) || r.ime }] : [])),
  };
}

/** Recept v jeziku prijavljene osebe (oz. naprave). */
export async function vJeziku<T extends ReceptVsebina>(r: T): Promise<T> {
  const jezik = await trenutniJezik();
  return jezik === "sl" ? r : prevediRecept(r, jezik, await imenaSurovin());
}
