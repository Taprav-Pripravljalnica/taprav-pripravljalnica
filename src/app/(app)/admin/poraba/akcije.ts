"use server";

import { redirect } from "next/navigation";
import { trenutniUporabnik } from "@/lib/seja";
import { shraniPreslikavo } from "@/lib/poraba-streznik";

/** cilj: "s:<id>" (surovina), "r:<id>" (recept) ali "x" (ni del pripravljalnice) ali "" (izbriši). */
export async function preslikavaAkcija(ime: string, cilj: string): Promise<{ ok: boolean; napaka?: string }> {
  const u = await trenutniUporabnik();
  if (!u) redirect("/prijava?nazaj=%2Fadmin%2Fporaba");
  try {
    await shraniPreslikavo(u, ime, cilj);
    return { ok: true };
  } catch (e) {
    return { ok: false, napaka: e instanceof Error ? e.message : "Napaka." };
  }
}
