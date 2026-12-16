import "server-only";
import { podatki } from "@/lib/podatki";
import type { Uporabnik } from "@/lib/podatki/tipi";
import { danes, dodajDni, polnocLjubljana, veljavenDatum } from "@/lib/datum";
import { povprecja, vrsticaRezultata } from "@/lib/rezultati";
import type { ReceptVsebina } from "@/lib/podatki/tipi";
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
  const vse = await p.koncaneIzvedbe({
    od: polnocLjubljana(f.od),
    do_: polnocLjubljana(dodajDni(f.do, 1)),
    uporabnikId,
    receptId: f.recept,
  });
  // brez korakov = »Narejeno« brez aplikacije ali čas ne šteje: ni časa za primerjavo
  const surovi = vse.filter((r) => r.koraki.length > 0);

  // Standard iz verzije recepta, po kateri je bila izvedba narejena, za količino te izvedbe
  const verzije = new Map<string, ReceptVsebina | null>();
  for (const r of surovi) {
    const k = `${r.izvedba.receptId}:${r.izvedba.receptVerzija}`;
    if (!verzije.has(k)) verzije.set(k, await p.receptVerzija(r.izvedba.receptId, r.izvedba.receptVerzija));
  }
  const oprema = await p.seznamOpreme();
  const vrstice = surovi.map((r) => vrsticaRezultata(r, verzije.get(`${r.izvedba.receptId}:${r.izvedba.receptVerzija}`) ?? null, oprema));
  // Strošek (planiran in dejanski) samo za tiste, ki smejo videti cene
  const stroski = await posnetkiStroskov(u, vrstice.map((v) => v.id));
  // Pozabljen »Končaj«: koliko je recept v resnici tekel (»Narejeno« ima začetek = konec).
  const casNeSteje = vse
    .filter((r) => !r.koraki.length && (r.izvedba.konec ?? r.izvedba.zacetek) > r.izvedba.zacetek)
    .map((r) => ({
      id: r.izvedba.id,
      oseba: r.uporabnikIme,
      recept: r.receptIme,
      konec: r.izvedba.konec!,
      tekelMs: r.izvedba.konec! - r.izvedba.zacetek,
    }));
  return { vrstice, povprecja: povprecja(vrstice), uporabnikId, stroski, casNeSteje };
}
