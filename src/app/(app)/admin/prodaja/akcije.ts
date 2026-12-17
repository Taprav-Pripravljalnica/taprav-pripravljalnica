"use server";

import { redirect } from "next/navigation";
import { trenutniUporabnik } from "@/lib/seja";
import { NapakaProdaje, shraniPovezavo, uvoziProdajo, type PovzetekProdaje } from "@/lib/prodaja-streznik";

export type RezultatProdaje<T = undefined> = ({ ok: true } & (T extends undefined ? object : { povzetek: T })) | { ok: false; napaka: string };

async function uporabnik() {
  const u = await trenutniUporabnik();
  if (!u) redirect("/prijava?nazaj=%2Fadmin%2Fprodaja");
  return u;
}

export async function uvozProdajeAkcija(f: FormData, zapisi: boolean): Promise<RezultatProdaje<PovzetekProdaje>> {
  const u = await uporabnik();
  const d = f.get("datoteka");
  if (!(d instanceof File) || d.size > 900_000) return { ok: false, napaka: "Datoteka ni CSV ali je prevelika (največ 900 kB)." };
  try {
    return { ok: true, povzetek: await uvoziProdajo(u, await d.text(), zapisi === true) };
  } catch (e) {
    if (e instanceof NapakaProdaje) return { ok: false, napaka: e.message };
    throw e;
  }
}

export async function povezavaProdajeAkcija(v: { kljuc: string; ime: string; receptId: string | null; izloci: boolean }): Promise<RezultatProdaje> {
  const u = await uporabnik();
  try {
    await shraniPovezavo(u, v);
    return { ok: true };
  } catch (e) {
    if (e instanceof NapakaProdaje) return { ok: false, napaka: e.message };
    throw e;
  }
}
