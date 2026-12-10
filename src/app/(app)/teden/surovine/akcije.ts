"use server";

import { redirect } from "next/navigation";
import { trenutniUporabnik } from "@/lib/seja";
import { NapakaSeznama, nastaviZalogo, potrdiTeden } from "@/lib/seznam-streznik";

export type RezultatSeznama = { ok: true } | { ok: false; napaka: string };

async function izvedi(fn: (u: NonNullable<Awaited<ReturnType<typeof trenutniUporabnik>>>) => Promise<unknown>): Promise<RezultatSeznama> {
  const u = await trenutniUporabnik();
  if (!u) redirect("/prijava?nazaj=%2Fteden%2Fsurovine");
  try {
    await fn(u);
    return { ok: true };
  } catch (e) {
    if (e instanceof NapakaSeznama) return { ok: false, napaka: e.message };
    throw e;
  }
}

export async function nastaviZalogoAkcija(teden: string, surovinaId: string, vnos: string) {
  return izvedi((u) => nastaviZalogo(u, teden, surovinaId, vnos));
}

export async function potrdiTedenAkcija(teden: string) {
  return izvedi((u) => potrdiTeden(u, teden));
}
