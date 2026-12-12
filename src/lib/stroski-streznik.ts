import "server-only";
import { podatki } from "@/lib/podatki";
import type { Nastavitve, Oprema, Uporabnik } from "@/lib/podatki/tipi";
import { imaPravico } from "@/lib/pravice";

/** Podatki za izračun stroška, primerni za prenos v brskalnik (brez Map). */
export interface PodatkiStroska {
  cene: [string, number][]; // id surovine -> € na g ali kos (zadnja cena)
  imena: [string, { ime: string; enota: "g" | "kos" }][];
  nastavitve: Nastavitve;
  oprema: Oprema[];
}

/** Samo za tiste, ki smejo videti cene (admin ali pravica »vidi_cene«); sicer null. */
export async function podatkiStroska(u: Uporabnik): Promise<PodatkiStroska | null> {
  if (!imaPravico(u, "vidi_cene")) return null;
  const p = await podatki();
  const [vse, surovine, nastavitve, oprema] = await Promise.all([p.ceneSurovin(), p.seznamSurovin(), p.nastavitve(), p.seznamOpreme()]);
  const zadnja = new Map<string, number>();
  for (const c of vse) if (!zadnja.has(c.surovinaId)) zadnja.set(c.surovinaId, c.cenaNaEnoto); // najnovejše najprej
  return {
    cene: [...zadnja],
    imena: surovine.map((s) => [s.id, { ime: s.ime, enota: s.enota }]),
    nastavitve,
    oprema,
  };
}
