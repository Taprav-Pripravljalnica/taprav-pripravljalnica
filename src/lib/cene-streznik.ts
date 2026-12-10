import "server-only";
import { podatki } from "@/lib/podatki";
import type { CenaSurovine, Uporabnik } from "@/lib/podatki/tipi";
import { danes, veljavenDatum } from "@/lib/datum";
import { imaPravico } from "@/lib/pravice";

// Cene surovin (Dopolnilo 2). Vidi jih, kdor ima pravico »vidi_cene« (admin vedno).
// Ročni vnos ureja samo admin. Vsak vnos je nov zapis, stare cene ostanejo (zgodovina).

export class NapakaCen extends Error {}

/** Pretvori vpis (tudi z vejico) v število ≥ 0 ali vrne null. */
export function preberiCeno(vhod: unknown): number | null {
  const n = typeof vhod === "number" ? vhod : Number(String(vhod ?? "").trim().replace(",", "."));
  return Number.isFinite(n) && n >= 0 && n <= 100000 ? n : null;
}

export async function ceneSurovin(u: Uporabnik): Promise<CenaSurovine[]> {
  if (!imaPravico(u, "vidi_cene")) return [];
  return (await podatki()).ceneSurovin();
}

/**
 * Vnos cene. `cena` je na kg (za surovine v g) ali na kos – tako cene vpisujemo in beremo;
 * v bazo gre na g oziroma na kos.
 */
export async function dodajCenoSurovine(
  u: Uporabnik,
  surovinaId: string,
  vhod: { cena: unknown; veljaOd?: unknown; dobavitelj?: unknown },
) {
  if (u.vloga !== "admin") throw new NapakaCen("To lahko naredi samo admin.");
  const p = await podatki();
  const s = (await p.seznamSurovin()).find((x) => x.id === surovinaId);
  if (!s) throw new NapakaCen("Surovina ne obstaja.");
  const cena = preberiCeno(vhod.cena);
  if (cena === null) throw new NapakaCen("Vpiši ceno (število, npr. 12,50).");
  const veljaOd = vhod.veljaOd === undefined || vhod.veljaOd === "" ? danes() : vhod.veljaOd;
  if (!veljavenDatum(veljaOd)) throw new NapakaCen("Datum cene ni veljaven.");
  const dobavitelj =
    typeof vhod.dobavitelj === "string" && vhod.dobavitelj.trim() ? vhod.dobavitelj.trim().slice(0, 80) : null;
  return p.dodajCenoSurovine({
    surovinaId,
    cenaNaEnoto: s.enota === "g" ? cena / 1000 : cena,
    veljaOd,
    dobavitelj,
    vneselId: u.id,
  });
}
