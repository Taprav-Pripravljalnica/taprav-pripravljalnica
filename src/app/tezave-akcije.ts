"use server";

import { trenutniUporabnik } from "@/lib/seja";
import { javiTezavo } from "@/lib/tezave-streznik";

/** Brez preusmeritve: napisano besedilo mora ostati na zaslonu, tudi če je seja potekla. */
export async function javiTezavoAkcija(v: unknown): Promise<{ ok: boolean }> {
  const u = await trenutniUporabnik();
  return { ok: !!u && (await javiTezavo(u, v)) };
}
