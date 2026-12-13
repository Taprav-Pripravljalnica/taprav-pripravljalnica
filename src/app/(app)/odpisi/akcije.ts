"use server";

import { redirect } from "next/navigation";
import { trenutniUporabnik } from "@/lib/seja";
import { NapakaIzvedbe, dodajOdpisIzvenRecepta, razveljaviOdpis, type VnosOdpisa } from "@/lib/izvedbe-streznik";

/** Odpis izven recepta (datum in oseba se zapišeta samodejno). */
export async function shraniOdpis(v: VnosOdpisa) {
  const u = await trenutniUporabnik();
  if (!u) redirect("/prijava?nazaj=%2Fodpisi");
  try {
    return { ok: true as const, vrednost: await dodajOdpisIzvenRecepta(u, v) };
  } catch (e) {
    if (e instanceof NapakaIzvedbe) return { ok: false as const, napaka: e.message };
    throw e;
  }
}
export async function razveljaviOdpisAkcija(id: string) {
  const u = await trenutniUporabnik();
  if (!u) redirect("/prijava?nazaj=%2Fodpisi");
  try {
    await razveljaviOdpis(u, id);
    return { ok: true as const };
  } catch (e) {
    if (e instanceof NapakaIzvedbe) return { ok: false as const, napaka: e.message };
    throw e;
  }
}
