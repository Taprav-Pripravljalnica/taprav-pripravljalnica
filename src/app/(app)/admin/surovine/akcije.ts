"use server";

import { redirect } from "next/navigation";
import { trenutniUporabnik } from "@/lib/seja";
import { dodajCenoSurovine, NapakaCen } from "@/lib/cene-streznik";
import type { CenaSurovine } from "@/lib/podatki/tipi";

export type RezultatCene = { ok: true; vrednost: CenaSurovine } | { ok: false; napake: string[] };

export async function dodajCenoAkcija(
  surovinaId: string,
  v: { cena: string; veljaOd: string; dobavitelj: string },
): Promise<RezultatCene> {
  const u = await trenutniUporabnik();
  if (!u) redirect("/prijava?nazaj=%2Fadmin%2Fsurovine");
  try {
    return { ok: true, vrednost: await dodajCenoSurovine(u, surovinaId, v) };
  } catch (e) {
    if (e instanceof NapakaCen) return { ok: false, napake: [e.message] };
    throw e;
  }
}
