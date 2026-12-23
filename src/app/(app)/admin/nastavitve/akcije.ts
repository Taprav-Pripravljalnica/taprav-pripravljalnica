"use server";

import { redirect } from "next/navigation";
import type { MailNabave } from "@/lib/podatki/tipi";
import { trenutniUporabnik } from "@/lib/seja";
import { NapakaNastavitev, shraniNastavitve } from "@/lib/nastavitve-streznik";

export type RezultatNastavitev = { ok: true } | { ok: false; napaka: string };

export async function shraniNastavitveAkcija(v: { urnaPostavkaEur: string; rezijaPct: string; embalazaPavsalEur: string; ciscenjeMin: string; opozoriloRokDni: string; maxUrNaDan: string; mejaSkupineDni: string; delovniDnevi: number[]; javiTezavo: boolean; nabava: MailNabave }): Promise<RezultatNastavitev> {
  const u = await trenutniUporabnik();
  if (!u) redirect("/prijava?nazaj=%2Fadmin%2Fnastavitve");
  try {
    await shraniNastavitve(u, v);
    return { ok: true };
  } catch (e) {
    if (e instanceof NapakaNastavitev) return { ok: false, napaka: e.message };
    throw e;
  }
}
