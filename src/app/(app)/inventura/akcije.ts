"use server";

import { redirect } from "next/navigation";
import { trenutniUporabnik } from "@/lib/seja";
import { NapakaZaloge, shraniInventuro } from "@/lib/zaloga-streznik";

export async function shraniInventuroAkcija(surovine: Record<string, string>, izdelki: Record<string, string>) {
  const u = await trenutniUporabnik();
  if (!u) redirect("/prijava?nazaj=%2Finventura");
  try {
    await shraniInventuro(u, surovine, izdelki);
    return { ok: true as const };
  } catch (e) {
    if (e instanceof NapakaZaloge) return { ok: false as const, napaka: e.message };
    throw e;
  }
}
