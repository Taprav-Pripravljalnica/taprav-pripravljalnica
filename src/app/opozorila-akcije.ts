"use server";

import { cakajoceIzvedbe } from "@/lib/izvedbe-streznik";
import { trenutniUporabnik } from "@/lib/seja";

/** Trenutno stanje čakajočih izvedb, da pasica z opozorilom ne obvisi. */
export async function svezaOpozorila() {
  const u = await trenutniUporabnik();
  return u ? cakajoceIzvedbe(u) : [];
}
