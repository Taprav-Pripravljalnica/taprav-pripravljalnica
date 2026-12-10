import "server-only";
import { podatki } from "@/lib/podatki";
import type { Uporabnik } from "@/lib/podatki/tipi";
import { danes, dodajDni, polnocLjubljana, veljavenDatum } from "@/lib/datum";
import { povprecja, vrsticaRezultata, type Standard } from "@/lib/rezultati";
import { posnetkiStroskov } from "@/lib/stroski-izvedb-streznik";

export interface FilterVnos {
  od?: unknown; // YYYY-MM-DD
  do?: unknown; // YYYY-MM-DD (vključno)
  oseba?: unknown;
  recept?: unknown;
}

/** Iz parametrov naredi veljaven filter. Privzeto zadnjih 30 dni. */
export function preberiFilter(v: FilterVnos) {
  const do_ = veljavenDatum(v.do) ? v.do : danes();
  const od = veljavenDatum(v.od) && v.od <= do_ ? v.od : dodajDni(do_, -29);
  return {
    od,
    do: do_,
    oseba: typeof v.oseba === "string" && v.oseba ? v.oseba : null,
    recept: typeof v.recept === "string" && v.recept ? v.recept : null,
  };
}

/** Rezultati: uporabnik vidi samo svoje, admin vse (s filtri). */
export async function rezultati(u: Uporabnik, f: ReturnType<typeof preberiFilter>) {
  const p = await podatki();
  const uporabnikId = u.vloga === "admin" ? f.oseba : u.id;
  const surovi = await p.koncaneIzvedbe({
    od: polnocLjubljana(f.od),
    do_: polnocLjubljana(dodajDni(f.do, 1)),
    uporabnikId,
    receptId: f.recept,
  });

  // Standard iz verzije recepta, po kateri je bila izvedba narejena
  const standardi = new Map<string, Standard | null>();
  for (const r of surovi) {
    const k = `${r.izvedba.receptId}:${r.izvedba.receptVerzija}`;
    if (standardi.has(k)) continue;
    const v = await p.receptVerzija(r.izvedba.receptId, r.izvedba.receptVerzija);
    const s = v ? { priprava: v.stdCasPripravaMin, delo: v.stdCasDeloMin, pospravljanje: v.stdCasPospravljanjeMin } : null;
    standardi.set(k, s && s.priprava + s.delo + s.pospravljanje > 0 ? s : null);
  }
  const vrstice = surovi.map((r) => vrsticaRezultata(r, standardi.get(`${r.izvedba.receptId}:${r.izvedba.receptVerzija}`) ?? null));
  // Strošek (planiran in dejanski) samo za tiste, ki smejo videti cene
  const stroski = await posnetkiStroskov(u, vrstice.map((v) => v.id));
  return { vrstice, povprecja: povprecja(vrstice), uporabnikId, stroski };
}
