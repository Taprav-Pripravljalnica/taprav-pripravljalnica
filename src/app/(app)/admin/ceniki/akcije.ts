"use server";

import { redirect } from "next/navigation";
import { trenutniUporabnik } from "@/lib/seja";
import { NapakaCenikov, dodajKupca, nastaviAktivnostKupca, nastaviCeno, urediKupca } from "@/lib/ceniki-streznik";

export type RezultatCenikov = { ok: true } | { ok: false; napaka: string };

async function izvedi(fn: (u: NonNullable<Awaited<ReturnType<typeof trenutniUporabnik>>>) => Promise<unknown>): Promise<RezultatCenikov> {
  const u = await trenutniUporabnik();
  if (!u) redirect("/prijava?nazaj=%2Fadmin%2Fceniki");
  try {
    await fn(u);
    return { ok: true };
  } catch (e) {
    if (e instanceof NapakaCenikov) return { ok: false, napaka: e.message };
    throw e;
  }
}

export async function dodajKupcaAkcija(ime: string, opomba: string) {
  return izvedi((u) => dodajKupca(u, { ime, opomba }));
}
export async function urediKupcaAkcija(id: string, ime: string, opomba: string) {
  return izvedi((u) => urediKupca(u, id, { ime, opomba }));
}
export async function arhivirajKupcaAkcija(id: string, aktiven: boolean) {
  return izvedi((u) => nastaviAktivnostKupca(u, id, aktiven));
}
export async function nastaviCenoAkcija(v: { kupecId: string | null; receptId: string; embalazaKljuc: string; cena: string; veljaOd: string }) {
  return izvedi((u) => nastaviCeno(u, v));
}
