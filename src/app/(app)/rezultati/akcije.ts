"use server";

import { redirect } from "next/navigation";
import { trenutniUporabnik } from "@/lib/seja";
import { preracunajStrosek } from "@/lib/stroski-izvedb-streznik";

export async function preracunajStrosekAkcija(izvedbaId: string): Promise<{ ok: true } | { ok: false; napaka: string }> {
  const u = await trenutniUporabnik();
  if (!u) redirect("/prijava?nazaj=%2Frezultati");
  try {
    await preracunajStrosek(u, izvedbaId);
    return { ok: true };
  } catch (e) {
    if (e instanceof Error) return { ok: false, napaka: e.message };
    throw e;
  }
}
