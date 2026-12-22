"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { trenutniUporabnik } from "@/lib/seja";
import * as plan from "@/lib/plan-streznik";
import { koncajIzdajo, NapakaIzdaj } from "@/lib/izdaje-streznik";
import { narejenoBrezAplikacije, NapakaIzvedbe, popraviIzplen } from "@/lib/izvedbe-streznik";

export type RezultatPlana = { ok: true } | { ok: false; napaka: string };

async function izvedi(fn: (u: NonNullable<Awaited<ReturnType<typeof trenutniUporabnik>>>) => Promise<unknown>) {
  const u = await trenutniUporabnik();
  if (!u) redirect("/prijava");
  try {
    await fn(u);
    return { ok: true } as RezultatPlana;
  } catch (e) {
    if (e instanceof plan.NapakaPlana || e instanceof NapakaIzdaj || e instanceof NapakaIzvedbe) return { ok: false, napaka: e.message } as RezultatPlana;
    throw e;
  }
}

export async function prevzemiNalogo(id: string) {
  return izvedi((u) => plan.prevzemi(u, id));
}
export async function sprostiNalogo(id: string) {
  return izvedi((u) => plan.sprosti(u, id));
}
export async function koncajNalogo(id: string) {
  return izvedi((u) => plan.koncaj(u, id));
}
export async function narejenoNalogo(id: string, vnos: unknown) {
  return izvedi((u) => narejenoBrezAplikacije(u, id, vnos));
}
export async function popraviIzplenAkcija(id: string, vnos: unknown) {
  return izvedi((u) => popraviIzplen(u, id, vnos));
}
export async function dodeliNalogo(id: string, komu: string) {
  return izvedi((u) => plan.dodeli(u, id, komu));
}
export async function izdanoAkcija(id: string, kolicina: string) {
  return izvedi((u) => koncajIzdajo(u, id, kolicina));
}
export async function odstraniNalogo(id: string) {
  return izvedi((u) => plan.odstrani(u, id));
}
export async function vrniKoncanoAkcija(id: string, prejsnje: "odprto" | "prevzeto") {
  return izvedi((u) => plan.vrniKoncano(u, id, prejsnje));
}
export async function razveljaviNalogo(id: string) {
  return izvedi((u) => plan.razveljavi(u, id));
}
export async function dodajNalogo(v: {
  datum: string;
  receptId: string | null;
  besedilo: string;
  narocilo: unknown;
  opomba: string;
  vrsta?: "obhod";
}) {
  return izvedi((u) => plan.dodaj(u, v));
}
export async function spremeniKolicinoAkcija(id: string, narocilo: unknown) {
  return izvedi((u) => plan.spremeniKolicino(u, id, narocilo));
}
export async function razporediNaloge(spremembe: { datum: string; ids: string[] }[]) {
  return izvedi((u) => plan.razporedi(u, spremembe));
}
type VnosFiksne = {
  danVTednu: number;
  receptId: string | null;
  besedilo: string;
  narocilo: unknown;
  opomba: string;
  vrsta?: "obhod";
  tedenCikla?: number | null;
  poPotrebi?: boolean;
};
export async function dodajFiksnoAkcija(v: VnosFiksne) {
  return izvedi((u) => plan.dodajFiksno(u, v));
}
export async function urediFiksnoAkcija(id: string, v: VnosFiksne) {
  return izvedi((u) => plan.urediFiksno(u, id, v));
}
export async function shraniCikelAkcija(v: { tednov: string; trenutni: string; prosti: { teden: number; dan: number }[] }) {
  return izvedi((u) => plan.shraniCikel(u, v));
}
export async function nastaviFiksnoAkcija(id: string, aktivna: boolean) {
  return izvedi((u) => plan.nastaviFiksno(u, id, aktivna));
}
export async function uvoziPlanAkcija(besedilo: string) {
  const u = await trenutniUporabnik();
  if (!u) redirect("/prijava?nazaj=%2Fadmin%2Ffiksne");
  try {
    const r = await plan.uvoziPlan(u, besedilo);
    revalidatePath("/admin/fiksne");
    return { ok: true as const, ...r };
  } catch (e) {
    if (e instanceof plan.NapakaPlana) return { ok: false as const, napaka: e.message };
    throw e;
  }
}
