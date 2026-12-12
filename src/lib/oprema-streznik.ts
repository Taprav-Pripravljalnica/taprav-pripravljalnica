import "server-only";
import { podatki } from "@/lib/podatki";
import type { Uporabnik } from "@/lib/podatki/tipi";

// Oprema ureja samo admin. Nič se ne briše, samo arhivira.

export class NapakaOpreme extends Error {}

export async function shraniOpremo(
  u: Uporabnik,
  v: { ime?: unknown; ureNaDan?: unknown; nadomestekId?: unknown; aktivna?: unknown; vrsta?: unknown; kapaciteta?: unknown; enota?: unknown },
  id?: string,
) {
  if (u.vloga !== "admin") throw new NapakaOpreme("To lahko naredi samo admin.");
  const p = await podatki();
  const vsa = await p.seznamOpreme();
  if (id && !vsa.some((o) => o.id === id)) throw new NapakaOpreme("Stroj ne obstaja.");
  const ime = typeof v.ime === "string" ? v.ime.trim().slice(0, 60) : "";
  if (!ime) throw new NapakaOpreme("Ime stroja je obvezno.");
  if (vsa.some((o) => o.id !== id && o.ime.toLocaleLowerCase("sl") === ime.toLocaleLowerCase("sl")))
    throw new NapakaOpreme(`Stroj »${ime}« že obstaja.`);
  const vrsta = v.vrsta === "pribor" ? "pribor" : "ozko_grlo";
  const stevilo = (x: unknown) => Number(String(x ?? "").replace(",", "."));
  const kapaciteta = String(v.kapaciteta ?? "").trim() ? stevilo(v.kapaciteta) : null;
  if (kapaciteta !== null && !(kapaciteta > 0)) throw new NapakaOpreme("Kapaciteta mora biti večja od 0.");
  const enota = typeof v.enota === "string" ? v.enota.trim().slice(0, 20) || null : null;
  const ureNaDan = stevilo(v.ureNaDan);
  if (!(ureNaDan > 0 && ureNaDan <= 1000)) throw new NapakaOpreme("Vpiši, koliko ur na dan je stroj na voljo.");
  const nadomestekId = typeof v.nadomestekId === "string" && v.nadomestekId ? v.nadomestekId : null;
  if (nadomestekId && (nadomestekId === id || !vsa.some((o) => o.id === nadomestekId)))
    throw new NapakaOpreme("Izberi drug nadomestni stroj.");
  await p.shraniOpremo({ ime, ureNaDan, nadomestekId, aktivna: v.aktivna !== false, vrsta, kapaciteta, enota }, id);
}
