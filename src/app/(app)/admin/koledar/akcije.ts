"use server";

import { redirect } from "next/navigation";
import { trenutniUporabnik } from "@/lib/seja";
import * as s from "@/lib/zaprtja-streznik";

export type Rezultat = { ok: true; prestavljene?: { st: number; na: string } | null } | { ok: false; napaka: string };

async function izvedi(fn: (u: NonNullable<Awaited<ReturnType<typeof trenutniUporabnik>>>) => Promise<unknown>): Promise<Rezultat> {
  const u = await trenutniUporabnik();
  if (!u) redirect("/prijava?nazaj=%2Fadmin%2Fkoledar");
  try {
    const r = await fn(u);
    return { ok: true, prestavljene: (r ?? null) as { st: number; na: string } | null };
  } catch (e) {
    if (e instanceof s.NapakaKoledarja) return { ok: false, napaka: e.message };
    throw e;
  }
}

export async function dodajZaprtjeAkcija(v: { od: string; do_: string; vrsta: string; opis: string }) {
  return izvedi((u) => s.dodajZaprtje(u, v));
}
export async function prekliciZaprtjeAkcija(id: string) {
  return izvedi((u) => s.prekliciZaprtje(u, id));
}
