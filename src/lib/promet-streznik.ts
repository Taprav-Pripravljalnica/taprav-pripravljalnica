import "server-only";
import { podatki } from "@/lib/podatki";
import type { Uporabnik } from "@/lib/podatki/tipi";
import { danes, dodajDni, polnocLjubljana, veljavenDatum } from "@/lib/datum";
import { podatkiCenikov } from "@/lib/ceniki-streznik";
import { OBDOBJA, RAZVRSTITVE, izracunajPromet, type Narejeno, type Obdobje, type Razvrstitev } from "@/lib/promet";

export interface FilterPrometa {
  od: string;
  do: string;
  obdobje: Obdobje;
  razvrsti: Razvrstitev;
}

/** Iz parametrov naredi veljaven filter. Privzeto zadnjih 90 dni, po tednih, po prometu. */
export function preberiFilterPrometa(v: { od?: unknown; do?: unknown; obdobje?: unknown; razvrsti?: unknown }): FilterPrometa {
  const do_ = veljavenDatum(v.do) ? v.do : danes();
  const od = veljavenDatum(v.od) && v.od <= do_ ? v.od : dodajDni(do_, -89);
  return {
    od,
    do: do_,
    obdobje: OBDOBJA.find((o) => o === v.obdobje) ?? "teden",
    razvrsti: RAZVRSTITVE.find((r) => r === v.razvrsti) ?? "promet",
  };
}

/** Pregled prometa (narejeno in izdano) samo za admina; vsebuje cene in marže. */
export async function pregledPrometa(u: Uporabnik, f: FilterPrometa) {
  if (u.vloga !== "admin") throw new Error("To lahko vidi samo admin.");
  const p = await podatki();

  // Narejeno: zaključene izvedbe v obdobju (po datumu zaključka)
  const koncane = await p.koncaneIzvedbe({
    od: polnocLjubljana(f.od),
    do_: polnocLjubljana(dodajDni(f.do, 1)),
    uporabnikId: null,
    receptId: null,
  });
  const narejeno: Narejeno[] = koncane.map((k) => ({
    datum: danes(new Date(k.izvedba.konec ?? k.izvedba.zacetek)),
    receptId: k.izvedba.receptId,
    kosi: k.izvedba.izplenKosi ?? {},
    g: k.izvedba.izplenG ?? null,
  }));

  const izdaje = (await p.seznamIzdaj()).filter((i) => i.datum >= f.od && i.datum <= f.do);
  const c = (await podatkiCenikov(u))!;
  const stroski = new Map(c.vrstice.map((v) => [`${v.receptId}|${v.embalazaKljuc}`, { naKos: v.strosekNaKos, nepopoln: v.strosekNepopoln }]));

  // Imena izdelkov (tudi arhiviranih receptov, ki so bili izdani)
  const imena = new Map<string, string>();
  for (const v of c.vrstice) imena.set(`${v.receptId}|${v.embalazaKljuc}`, `${v.recept} · ${v.embalaza}`);
  for (const id of new Set([...izdaje.map((i) => i.receptId), ...narejeno.map((n) => n.receptId)])) {
    const r = await p.receptPoId(id);
    if (!r) continue;
    for (const e of r.embalaza) if (!imena.has(`${id}|${e.kljuc}`)) imena.set(`${id}|${e.kljuc}`, `${r.ime} · ${e.ime}`);
  }
  const kupci = new Map(c.kupci.map((k) => [k.id, k.ime]));

  const imeIzdelka = (r: string, e: string) => imena.get(`${r}|${e}`) ?? "?";
  const imeKupca = (id: string) => kupci.get(id) ?? "?";
  const promet = izracunajPromet(narejeno, izdaje, c.vnosi, stroski, f.obdobje, f.razvrsti, imeIzdelka, imeKupca);
  return { ...promet, imeIzdelka, imeKupca };
}
