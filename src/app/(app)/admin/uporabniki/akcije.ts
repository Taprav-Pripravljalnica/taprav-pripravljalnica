"use server";

import { redirect } from "next/navigation";
import { nastaviSejo, trenutniUporabnik } from "@/lib/seja";
import * as s from "@/lib/uporabniki-streznik";

export type Rezultat = { ok: true } | { ok: false; napaka: string };

async function izvedi(fn: (u: NonNullable<Awaited<ReturnType<typeof trenutniUporabnik>>>) => Promise<unknown>): Promise<Rezultat> {
  const u = await trenutniUporabnik();
  if (!u) redirect("/prijava?nazaj=%2Fadmin%2Fuporabniki");
  try {
    await fn(u);
    return { ok: true };
  } catch (e) {
    if (e instanceof s.NapakaUporabnikov) return { ok: false, napaka: e.message };
    throw e;
  }
}

export async function dodajUporabnikaAkcija(v: { ime: string; vloga: string; pin: string; delovneVloge: string[] }) {
  return izvedi((u) => s.dodajUporabnika(u, v));
}
export async function urediUporabnikaAkcija(id: string, v: { ime: string; vloga: string; delovneVloge: string[] }) {
  return izvedi((u) => s.urediUporabnika(u, id, v));
}
export async function aktivnostUporabnikaAkcija(id: string, aktiven: boolean) {
  return izvedi((u) => s.nastaviAktivnost(u, id, aktiven));
}
export async function nastaviPraviceAkcija(id: string, pravice: string[]) {
  return izvedi((u) => s.nastaviPravice(u, id, pravice));
}
export async function zamenjajPinAkcija(id: string, pin: string) {
  return izvedi(async (u) => {
    await s.zamenjajPin(u, id, pin);
    if (id === u.id) await nastaviSejo(u.id); // lastni PIN: ta naprava ostane prijavljena
  });
}
