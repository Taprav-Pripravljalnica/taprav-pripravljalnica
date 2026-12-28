"use server";

import { redirect } from "next/navigation";
import { trenutniUporabnik } from "@/lib/seja";
import { NapakaRecepta } from "@/lib/recept-urejanje";
import * as r from "@/lib/recepti-streznik";
import type { NarociloKolicine, Surovina } from "@/lib/podatki/tipi";

export type Rezultat<T> = { ok: true; vrednost: T } | { ok: false; napake: string[] };

async function izvedi<T>(fn: (u: NonNullable<Awaited<ReturnType<typeof trenutniUporabnik>>>) => Promise<T>) {
  const u = await trenutniUporabnik();
  if (!u) redirect("/prijava");
  try {
    return { ok: true, vrednost: await fn(u) } as Rezultat<T>;
  } catch (e) {
    if (e instanceof NapakaRecepta) return { ok: false, napake: e.napake } as Rezultat<T>;
    throw e;
  }
}

export async function shraniReceptAkcija(id: string | null, vsebina: unknown) {
  return izvedi((u) => r.shraniRecept(u, id, vsebina));
}

export async function aktivnostReceptaAkcija(id: string, aktiven: boolean): Promise<Rezultat<null>> {
  return izvedi(async (u) => {
    await r.nastaviAktivnostRecepta(u, id, aktiven);
    return null;
  });
}

export async function privzetaKolicinaAkcija(id: string, narocilo: NarociloKolicine | null): Promise<Rezultat<null>> {
  return izvedi(async (u) => {
    await r.nastaviPrivzetoKolicino(u, id, narocilo);
    return null;
  });
}

export async function podvojiReceptAkcija(id: string, ime: string): Promise<Rezultat<string>> {
  return izvedi((u) => r.podvojiRecept(u, id, ime));
}

export async function besediloKorakaAkcija(id: string, korakSt: number, prejsnje: string, besedilo: string): Promise<Rezultat<null>> {
  return izvedi(async (u) => {
    await r.shraniBesediloKoraka(u, id, korakSt, prejsnje, besedilo);
    return null;
  });
}

export async function stdCasKorakaAkcija(id: string, korakId: string, min: number): Promise<Rezultat<null>> {
  return izvedi(async (u) => {
    await r.shraniStdCasKoraka(u, id, korakId, min);
    return null;
  });
}

export async function dodajSurovinoAkcija(v: unknown): Promise<Rezultat<Surovina>> {
  return izvedi((u) => r.dodajSurovino(u, v));
}

export async function posodobiSurovinoAkcija(id: string, v: unknown): Promise<Rezultat<Surovina>> {
  return izvedi((u) => r.posodobiSurovino(u, id, v));
}

export async function aktivnostSurovineAkcija(id: string, aktivna: boolean): Promise<Rezultat<Surovina>> {
  return izvedi((u) => r.nastaviAktivnostSurovine(u, id, aktivna));
}

export async function shraniPrevodeAkcija(id: string, jezik: "en", prevod: unknown): Promise<Rezultat<null>> {
  return izvedi(async (u) => {
    await r.shraniPrevode(u, id, jezik, prevod);
    return null;
  });
}

export async function manjkajociPrevodiAkcija() {
  return izvedi((u) => r.manjkajociPrevodi(u));
}

export async function dopolniPrevodReceptaAkcija(id: string, verzija: number, slovar: Record<string, string>): Promise<Rezultat<number>> {
  return izvedi((u) => r.dopolniPrevodRecepta(u, id, verzija, slovar));
}

export async function dopolniPrevodeSurovinAkcija(prevodi: Record<string, string>): Promise<Rezultat<number>> {
  return izvedi((u) => r.dopolniPrevodeSurovin(u, prevodi));
}
