"use server";

import { redirect } from "next/navigation";
import { trenutniUporabnik } from "@/lib/seja";
import { NapakaRvc, odlociRvc, potrdiCenoRvc, uvoziRvc, type PovzetekRvc } from "@/lib/rvc-streznik";

export type RezultatRvc<T = undefined> = ({ ok: true } & (T extends undefined ? object : { povzetek: T })) | { ok: false; napaka: string };

async function izvedi<T>(fn: (u: NonNullable<Awaited<ReturnType<typeof trenutniUporabnik>>>) => Promise<T>): Promise<{ ok: true; v: T } | { ok: false; napaka: string }> {
  const u = await trenutniUporabnik();
  if (!u) redirect("/prijava?nazaj=%2Fadmin%2Frvc");
  try {
    return { ok: true, v: await fn(u) };
  } catch (e) {
    if (e instanceof NapakaRvc) return { ok: false, napaka: e.message };
    throw e;
  }
}

export async function uvozRvcAkcija(f: FormData, zapisi: boolean): Promise<RezultatRvc<PovzetekRvc>> {
  const d = f.get("datoteka");
  if (!(d instanceof File) || d.size > 900_000) return { ok: false, napaka: "Datoteka ni CSV ali je prevelika (največ 900 kB)." };
  const besedilo = await d.text();
  const r = await izvedi((u) => uvoziRvc(u, besedilo, zapisi === true));
  return r.ok ? { ok: true, povzetek: r.v } : r;
}

export async function potrdiCenoRvcAkcija(kljuc: string, surovinaId: string): Promise<RezultatRvc> {
  const r = await izvedi((u) => potrdiCenoRvc(u, kljuc, surovinaId));
  return r.ok ? { ok: true } : r;
}

export async function odlociRvcAkcija(kljuci: string[], stanje: "potrjeno" | "zavrnjeno"): Promise<RezultatRvc> {
  const r = await izvedi((u) => odlociRvc(u, kljuci, stanje));
  return r.ok ? { ok: true } : r;
}
