"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { trenutniUporabnik } from "@/lib/seja";
import {
  NapakaIzvedbe,
  aktivnaIzvedba,
  dodajOdpisIzvedbe,
  nadaljujCezNoc,
  type VnosOdpisa,
  zacniIzvedbo,
  zapisiDogodke,
} from "@/lib/izvedbe-streznik";
import { vJeziku } from "@/lib/prevod-streznik";
import type { Narocilo } from "@/lib/preracun";

type Rezultat<T = undefined> = { ok: true; vrednost: T; casStreznika: number } | { ok: false; napaka: string };

async function uporabnik() {
  const u = await trenutniUporabnik();
  if (!u) redirect("/prijava");
  return u;
}

async function varno<T>(fn: () => Promise<T>): Promise<Rezultat<T>> {
  try {
    return { ok: true, vrednost: await fn(), casStreznika: Date.now() };
  } catch (e) {
    if (e instanceof NapakaIzvedbe) return { ok: false, napaka: e.message };
    throw e;
  }
}

/** Zaslon 1 -> »Začni pripravo«: ustvari izvedbo, štoparica začne teči. */
export async function zacniPripravo(receptId: string, narocilo: Narocilo, planNalogaId: string | null = null) {
  const u = await uporabnik();
  const r = await varno(() => zacniIzvedbo(u, receptId, narocilo, planNalogaId));
  if (!r.ok) return r;
  // »Nazaj« na telefonu naj ne pokaže stare strani brez povezave na začeto delo.
  revalidatePath(`/izvedba/nova/${receptId}`);
  redirect(`/izvedba/${r.vrednost}`);
}

/** ▶ v planu pri večdnevnem receptu, ki čaka na naslednji dan. */
export async function nadaljujRecept(planNalogaId: string) {
  const u = await uporabnik();
  const r = await varno(() => nadaljujCezNoc(u, planNalogaId));
  if (!r.ok) return r;
  redirect(`/izvedba/${r.vrednost}`);
}

/** Pošlje dogodke iz naprave (Naprej, pavza …). Varno za ponovno pošiljanje. */
export async function posljiDogodke(izvedbaId: string, dogodki: unknown[]) {
  const u = await uporabnik();
  return varno(() => zapisiDogodke(u, izvedbaId, dogodki));
}

/** Pred »Nadaljuj to nalogo«: ali uporabniku že teče druga naloga? */
export async function drugaAktivnaIzvedba(izvedbaId: string) {
  const a = await aktivnaIzvedba(await uporabnik(), izvedbaId);
  return a && { id: a.id, ime: a.recept ? (await vJeziku(a.recept)).ime : "" };
}

export async function odpisMedReceptom(
  izvedbaId: string,
  v: VnosOdpisa,
) {
  const u = await uporabnik();
  return varno(() => dodajOdpisIzvedbe(u, izvedbaId, v));
}

/** Za uro naprave: vrne čas strežnika. */
export async function casStreznika() {
  return Date.now();
}
