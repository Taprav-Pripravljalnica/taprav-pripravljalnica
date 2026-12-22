"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { trenutniUporabnik } from "@/lib/seja";
import { NapakaOsnutka, potrdiOsnutek, sestaviOsnutek, urediOsnutek, type UkazOsnutka } from "@/lib/osnutek-streznik";

export type RezultatOsnutka = { ok: true } | { ok: false; napaka: string };

async function izvedi(dejanje: (u: NonNullable<Awaited<ReturnType<typeof trenutniUporabnik>>>) => Promise<unknown>): Promise<RezultatOsnutka> {
  const u = await trenutniUporabnik();
  if (!u) redirect("/prijava?nazaj=%2Fteden%2Fosnutek");
  try {
    await dejanje(u);
    revalidatePath("/teden/osnutek");
    revalidatePath("/teden/naslednji");
    return { ok: true };
  } catch (e) {
    if (e instanceof NapakaOsnutka) return { ok: false, napaka: e.message };
    throw e;
  }
}

export async function sestaviAkcija(teden: string) {
  return izvedi((u) => sestaviOsnutek(u, teden));
}

export async function urediAkcija(teden: string, ukaz: UkazOsnutka) {
  return izvedi((u) => urediOsnutek(u, teden, ukaz));
}

export async function potrdiAkcija(teden: string) {
  return izvedi((u) => potrdiOsnutek(u, teden));
}
