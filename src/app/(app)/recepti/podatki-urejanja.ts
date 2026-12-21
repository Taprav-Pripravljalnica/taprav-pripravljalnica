import "server-only";
import { podatki } from "@/lib/podatki";
import type { PodatkiUrejanja } from "./urejevalnik";

/** Šifranti za urejanje recepta; `lastnikVlogaId` ostane na izbiro, tudi če vloga ni več aktivna. */
export async function podatkiUrejanja(lastnikVlogaId?: string | null): Promise<PodatkiUrejanja> {
  const p = await podatki();
  const [surovine, vloge, oprema, recepti] = await Promise.all([p.seznamSurovin(), p.seznamVlog(), p.seznamOpreme(), p.seznamReceptov()]);
  const kategorije = [...new Set(recepti.map((r) => r.kategorija?.trim()).filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, "sl"));
  const skupine = [...new Set(recepti.map((r) => r.skupina?.trim()).filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, "sl"));
  return { surovine, vloge: vloge.filter((v) => v.aktivna || v.id === lastnikVlogaId), oprema, predlogi: { kategorije, skupine } };
}
