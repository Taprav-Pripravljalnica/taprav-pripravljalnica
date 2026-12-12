"use server";

import { redirect } from "next/navigation";
import { trenutniUporabnik } from "@/lib/seja";
import { NapakaUvoza, uvozi, type PovzetekUvoza } from "@/lib/uvoz-streznik";
import { preberiXlsx, type Listi } from "@/lib/xlsx";

export async function uvozAkcija(f: FormData, zapisi: boolean): Promise<{ ok: true; povzetek: PovzetekUvoza } | { ok: false; napaka: string }> {
  const u = await trenutniUporabnik();
  if (!u) redirect("/prijava?nazaj=%2Fadmin%2Fuvoz");
  const datoteka = f.get("datoteka");
  let listi: Listi;
  try {
    if (!(datoteka instanceof File)) throw new Error();
    listi = preberiXlsx(Buffer.from(await datoteka.arrayBuffer()));
  } catch {
    return { ok: false, napaka: "Datoteke ni mogoče prebrati. Potrebna je datoteka .xlsx." };
  }
  try {
    return { ok: true, povzetek: await uvozi(u, listi, zapisi === true) };
  } catch (e) {
    if (e instanceof NapakaUvoza) return { ok: false, napaka: e.message };
    throw e;
  }
}
