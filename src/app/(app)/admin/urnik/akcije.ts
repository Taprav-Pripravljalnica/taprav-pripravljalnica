"use server";

import { redirect } from "next/navigation";
import { trenutniUporabnik } from "@/lib/seja";
import * as s from "@/lib/vloge-streznik";

export type Rezultat = { ok: true } | { ok: false; napaka: string };

async function izvedi(fn: (u: NonNullable<Awaited<ReturnType<typeof trenutniUporabnik>>>) => Promise<unknown>): Promise<Rezultat> {
  const u = await trenutniUporabnik();
  if (!u) redirect("/prijava?nazaj=%2Fadmin%2Furnik");
  try {
    await fn(u);
    return { ok: true };
  } catch (e) {
    if (e instanceof s.NapakaUrnika) return { ok: false, napaka: e.message };
    throw e;
  }
}

export async function dodajVlogoAkcija(ime: string) {
  return izvedi((u) => s.dodajVlogo(u, ime));
}
export async function urediVlogoAkcija(id: string, v: { ime?: string; aktivna?: boolean }) {
  return izvedi((u) => s.urediVlogo(u, id, v));
}
export async function dodajUrnikAkcija(v: { kdo: string; dnevi: number[]; od: string; do_: string }) {
  return izvedi((u) => s.dodajUrnik(u, v));
}
export async function arhivirajUrnikAkcija(id: string) {
  return izvedi((u) => s.arhivirajUrnik(u, id));
}
export async function dodajOdsotnostAkcija(v: { uporabnikId: string; od: string; do_: string; vrsta: string }) {
  return izvedi((u) => s.dodajOdsotnost(u, v));
}
export async function prekliciOdsotnostAkcija(id: string) {
  return izvedi((u) => s.prekliciOdsotnost(u, id));
}
