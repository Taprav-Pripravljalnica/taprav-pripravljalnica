"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { trenutniUporabnik } from "@/lib/seja";
import type { Uporabnik } from "@/lib/podatki/tipi";
import { NapakaRecepta } from "@/lib/recept-urejanje";
import { nastaviAktivnostRecepta } from "@/lib/recepti-streznik";
import { NapakaZaloge, odgovoriNaPredlog, shraniCilj } from "@/lib/zaloga-streznik";

async function izvedi(dejanje: (u: Uporabnik) => Promise<void>) {
  const u = await trenutniUporabnik();
  if (!u) redirect("/prijava?nazaj=%2Fadmin%2Fcilji");
  try {
    await dejanje(u);
    // ciljna zaloga je na dveh zaslonih
    revalidatePath("/admin/cilji");
    revalidatePath("/recepti/[id]", "page");
    return { ok: true as const };
  } catch (e) {
    if (e instanceof NapakaZaloge || e instanceof NapakaRecepta) return { ok: false as const, napaka: e.message };
    throw e;
  }
}

export async function shraniCiljAkcija(kljuc: string, vpisano: { cilj: string; minimum: string; poraba: string }) {
  return izvedi((u) => shraniCilj(u, kljuc, vpisano));
}

export async function odstraniReceptAkcija(receptId: string) {
  return izvedi((u) => nastaviAktivnostRecepta(u, receptId, false));
}

export async function predlogAkcija(kljuc: string, sprejmi: boolean) {
  return izvedi((u) => odgovoriNaPredlog(u, kljuc, sprejmi));
}
