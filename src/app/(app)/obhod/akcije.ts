"use server";

import { redirect } from "next/navigation";
import { trenutniUporabnik } from "@/lib/seja";
import { dodajPredlog, izpustiNalogo, NapakaZaloge, potrdiCiklicniPredlog, shraniObhod } from "@/lib/zaloga-streznik";

export async function shraniObhodAkcija(nalogaId: string, vpisano: Record<string, string>) {
  const u = await trenutniUporabnik();
  if (!u) redirect("/prijava");
  try {
    await shraniObhod(u, nalogaId, vpisano);
    return { ok: true as const };
  } catch (e) {
    if (e instanceof NapakaZaloge) return { ok: false as const, napaka: e.message };
    throw e;
  }
}

export async function dodajPredlogAkcija(receptId: string, ciklicni = false) {
  const u = await trenutniUporabnik();
  if (!u) redirect("/prijava");
  try {
    await (ciklicni ? potrdiCiklicniPredlog : dodajPredlog)(u, receptId);
    return { ok: true as const };
  } catch (e) {
    if (e instanceof NapakaZaloge) return { ok: false as const, napaka: e.message };
    throw e;
  }
}

export async function izpustiNalogoAkcija(nalogaId: string) {
  const u = await trenutniUporabnik();
  if (!u) redirect("/prijava");
  try {
    await izpustiNalogo(u, nalogaId);
    return { ok: true as const };
  } catch (e) {
    if (e instanceof NapakaZaloge) return { ok: false as const, napaka: e.message };
    throw e;
  }
}
