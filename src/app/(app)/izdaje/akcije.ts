"use server";

import { redirect } from "next/navigation";
import type { StatusNarocila } from "@/lib/podatki/tipi";
import { trenutniUporabnik } from "@/lib/seja";
import { NapakaIzdaj, dodajNarocilo, izdaj, nastaviStatusNarocila, stornirajIzdajo } from "@/lib/izdaje-streznik";

export type RezultatIzdaj = { ok: true } | { ok: false; napaka: string };

async function izvedi(fn: (u: NonNullable<Awaited<ReturnType<typeof trenutniUporabnik>>>) => Promise<unknown>): Promise<RezultatIzdaj> {
  const u = await trenutniUporabnik();
  if (!u) redirect("/prijava?nazaj=%2Fizdaje");
  try {
    await fn(u);
    return { ok: true };
  } catch (e) {
    if (e instanceof NapakaIzdaj) return { ok: false, napaka: e.message };
    throw e;
  }
}

export async function dodajNarociloAkcija(v: { kupecId: string; receptId: string; embalazaKljuc: string; kolicina: string; rok: string; opomba: string }) {
  return izvedi((u) => dodajNarocilo(u, v));
}
export async function nastaviStatusNarocilaAkcija(id: string, status: StatusNarocila) {
  return izvedi((u) => nastaviStatusNarocila(u, id, status));
}
export async function izdajAkcija(v: { kupecId: string; receptId: string; embalazaKljuc: string; kolicina: string; datum: string; narociloId: string | null; opomba: string }) {
  return izvedi((u) => izdaj(u, v));
}
export async function stornirajIzdajoAkcija(id: string) {
  return izvedi((u) => stornirajIzdajo(u, id));
}
