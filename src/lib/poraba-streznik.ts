import "server-only";
import { podatki } from "@/lib/podatki";
import type { Recept, Uporabnik } from "@/lib/podatki/tipi";
import { izracunajPorabo, naTeden, type PoMesecih } from "@/lib/poraba";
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
  nepoznaneSestavine: { ime: string; vrednost: number }[];
}

const zaokrozi = (n: number) => Math.round(n * 100) / 100;

export async function podatkiPorabe(u: Uporabnik): Promise<PodatkiPorabe> {
  if (u.vloga !== "admin") throw new NaPorabe("To lahko vidi samo admin.");
  const p = await podatki();
  const [prodaja, povezave, rvc, povzetki, surovine] = await Promise.all([p.seznamProdaje(), p.seznamPovezavProdaje(), p.seznamRvc(), p.seznamReceptov(), p.seznamSurovin()]);
  const recepti = (await Promise.all(povzetki.map((r) => p.receptPoId(r.id)))).filter((r): r is Recept => !!r);
  const r = izracunajPorabo({
    prodaja,
    // prost vnos v evrih (Hrana skupaj) ni poraba, razen če ga je admin izrecno povezal
    izlociKljuci: new Set([...povezave.filter((x) => x.izloci).map((x) => x.kljuc), ...(povezave.some((x) => x.kljuc === PROST_VNOS) ? [] : [PROST_VNOS])]),
    normativi: rvc.filter((x) => x.vrsta === "normativ" && x.stanje === "potrjeno"),
    recepti,
    surovine,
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
    nepoznaneSestavine: r.nepoznaneSestavine,
  };
}
