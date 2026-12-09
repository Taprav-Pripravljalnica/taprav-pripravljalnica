import "server-only";
import { podatki } from "@/lib/podatki";
import type { ReceptVsebina } from "@/lib/podatki/tipi";
import { trenutniJezik } from "@/lib/jezik";
import { prevediRecept, type ImenaSurovin } from "@/lib/prevod-recepta";

/** Imena surovin v vseh jezikih (za prikaz sestavin). */
export async function imenaSurovin(): Promise<ImenaSurovin> {
  return new Map((await (await podatki()).seznamSurovin()).map((s) => [s.id, s.prevodi]));
}

/** Recept v jeziku prijavljene osebe (oz. naprave). */
export async function vJeziku<T extends ReceptVsebina>(r: T): Promise<T> {
  const jezik = await trenutniJezik();
  return jezik === "sl" ? r : prevediRecept(r, jezik, await imenaSurovin());
}
