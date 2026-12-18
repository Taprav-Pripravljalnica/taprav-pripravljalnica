import "server-only";
import { podatki } from "@/lib/podatki";
import type { Recept, Uporabnik } from "@/lib/podatki/tipi";
import { izracunajPorabo, naTeden, type PoMesecih } from "@/lib/poraba";
import { enostavno } from "@/lib/iskanje";
import { PROST_VNOS } from "@/lib/prodaja";

// Poraba izdelkov in surovin iz prodaje Mikrograma. Samo prikaz (nič se ne zapiše); vsebuje promet, zato samo admin.

export class NaPorabe extends Error {}

export interface IzdelekPorabe {
  receptId: string;
  ime: string;
  kgNaTeden: number;
  poMesecih: PoMesecih; // kg
  embalaze: { ime: string; naTeden: number; najvec: number | null }[]; // enote embalaže; najvec = poraba v roku uporabe
}

export interface SurovinaPorabe {
  surovinaId: string;
  ime: string;
  enota: "g" | "kos";
  naTeden: number;
  poMesecih: PoMesecih;
}

export interface PodatkiPorabe {
  meseci: string[];
  pokritje: number;
  izdelki: IzdelekPorabe[];
  surovine: SurovinaPorabe[];
  nepokriteJedi: { ime: string; vrednost: number }[];
  nepoznaneSestavine: { ime: string; vrednost: number; cilj: string }[]; // cilj: "s:id" | "r:id" | ""
  izlocene: string[]; // imena sestavin, ki niso del pripravljalnice
  izbire: { vrednost: string; ime: string }[]; // surovine in recepti za preslikavo
}

export async function shraniPreslikavo(u: Uporabnik, ime: string, cilj: string) {
  if (u.vloga !== "admin") throw new NaPorabe("To lahko samo admin.");
  const kljuc = enostavno(ime);
  if (!kljuc || ime.length > 200) throw new NaPorabe("Neveljavno ime.");
  const [vrsta, id] = [cilj.slice(0, 2), cilj.slice(2)];
  if (cilj === "x") {
    await (await podatki()).nastaviPrezriRvc(kljuc, ime, true, u.id);
    return void (await (await podatki()).nastaviPreslikavoRvc(kljuc, ime, null, u.id));
  }
  await (await podatki()).nastaviPrezriRvc(kljuc, ime, false, u.id);
  const izbira = cilj === "" ? null : vrsta === "s:" && id ? { surovinaId: id } : vrsta === "r:" && id ? { receptId: id } : undefined;
  if (izbira === undefined) throw new NaPorabe("Neveljavna izbira.");
  await (await podatki()).nastaviPreslikavoRvc(kljuc, ime, izbira, u.id);
}

const zaokrozi = (n: number) => Math.round(n * 100) / 100;

export async function podatkiPorabe(u: Uporabnik): Promise<PodatkiPorabe> {
  if (u.vloga !== "admin") throw new NaPorabe("To lahko vidi samo admin.");
  const p = await podatki();
  const [prodaja, povezave, rvc, povzetki, surovine] = await Promise.all([p.seznamProdaje(), p.seznamPovezavProdaje(), p.seznamRvc(), p.seznamReceptov(), p.seznamSurovin()]);
  const preslikave = await p.seznamPreslikavRvc();
  const prezrte = await p.seznamPrezrtihRvc();
  const recepti = (await Promise.all(povzetki.map((r) => p.receptPoId(r.id)))).filter((r): r is Recept => !!r);
  const r = izracunajPorabo({
    prodaja,
    // prost vnos v evrih (Hrana skupaj) ni poraba, razen če ga je admin izrecno povezal
    izlociKljuci: new Set([...povezave.filter((x) => x.izloci).map((x) => x.kljuc), ...(povezave.some((x) => x.kljuc === PROST_VNOS) ? [] : [PROST_VNOS])]),
    normativi: rvc.filter((x) => x.vrsta === "normativ" && x.stanje === "potrjeno"),
    recepti,
    surovine,
    prezri: new Set(prezrte.map((x) => x.kljuc)),
    preslikava: new Map(preslikave.map((x) => [x.kljuc, x])),
  });
  const n = r.meseci.length;
  const receptPoId = new Map(recepti.map((x) => [x.id, x]));
  return {
    meseci: r.meseci,
    pokritje: r.pokritje,
    izdelki: r.izdelki
      .map((x) => {
        const kgNaTeden = naTeden(x.kg, n);
        const rec = receptPoId.get(x.receptId)!;
        return {
          receptId: x.receptId,
          ime: x.ime,
          kgNaTeden: zaokrozi(kgNaTeden),
          poMesecih: x.kg,
          embalaze: rec.embalaza
            .filter((e) => e.vsebinaG > 0)
            .map((e) => {
              const enot = (kgNaTeden * 1000) / e.vsebinaG;
              return { ime: e.ime, naTeden: zaokrozi(enot), najvec: rec.rokUporabeDni === null ? null : Math.floor((enot * rec.rokUporabeDni) / 7) };
            }),
        };
      })
      .sort((a, b) => b.kgNaTeden - a.kgNaTeden),
    surovine: r.surovine.map((x) => ({ surovinaId: x.surovinaId, ime: x.ime, enota: x.enota, naTeden: zaokrozi(naTeden(x.kolicina, n)), poMesecih: x.kolicina })).sort((a, b) => b.naTeden - a.naTeden),
    nepokriteJedi: r.nepokriteJedi,
    nepoznaneSestavine: r.nepoznaneSestavine.map((x) => {
      const m = preslikave.find((q) => q.kljuc === enostavno(x.ime));
      return { ...x, cilj: m?.surovinaId ? `s:${m.surovinaId}` : m?.receptId ? `r:${m.receptId}` : "" };
    }),
    izlocene: prezrte.map((x) => x.ime),
    izbire: [
      ...surovine.filter((s) => s.aktivna).map((s) => ({ vrednost: `s:${s.id}`, ime: `${s.ime} (surovina)` })),
      ...recepti.filter((x) => x.aktiven).map((x) => ({ vrednost: `r:${x.id}`, ime: `${x.ime} (recept)` })),
    ].sort((a, b) => a.ime.localeCompare(b.ime, "sl")),
  };
}
