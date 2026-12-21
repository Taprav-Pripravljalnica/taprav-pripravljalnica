"use server";

import { trenutniUporabnik } from "@/lib/seja";
import { javiTezavo, zapisiNapako } from "@/lib/tezave-streznik";

/** Brez preusmeritve: napisano besedilo mora ostati na zaslonu, tudi če je seja potekla. */
export async function javiTezavoAkcija(v: unknown): Promise<{ ok: boolean }> {
  const u = await trenutniUporabnik();
  return { ok: !!u && (await javiTezavo(u, v)) };
}

/** Brez prijave se ne zapiše nič: ogled brez prijave ne sme pisati v bazo. */
export async function javiNapakoAkcija(v: unknown): Promise<void> {
  const u = await trenutniUporabnik();
  if (u) await zapisiNapako(u, v);
}
