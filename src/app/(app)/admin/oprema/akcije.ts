"use server";

import { redirect } from "next/navigation";
import { trenutniUporabnik } from "@/lib/seja";
import { NapakaOpreme, shraniOpremo } from "@/lib/oprema-streznik";

export async function shraniOpremoAkcija(
  v: { ime: string; ureNaDan: string; nadomestekId: string; aktivna: boolean; vrsta: string; kapaciteta: string; enota: string },
  id?: string,
): Promise<{ ok: true } | { ok: false; napaka: string }> {
  const u = await trenutniUporabnik();
  if (!u) redirect("/prijava?nazaj=%2Fadmin%2Foprema");
  try {
    await shraniOpremo(u, v, id);
    return { ok: true };
  } catch (e) {
    if (e instanceof NapakaOpreme) return { ok: false, napaka: e.message };
    throw e;
  }
}
