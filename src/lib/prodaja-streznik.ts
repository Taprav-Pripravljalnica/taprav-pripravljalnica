import "server-only";
import { podatki } from "@/lib/podatki";
import type { ReceptPovzetek, Uporabnik } from "@/lib/podatki/tipi";
import { PROST_VNOS, pripraviProdajo, predlagajRecept, type MesecPovzetek } from "@/lib/prodaja";

// Prodaja iz Mikrograma vsebuje cene in promet, zato jo vidi in ureja samo admin.
// Uvoz najprej pokaže povzetek (preveri), v bazo se zapiše šele ob potrditvi.

export class NapakaProdaje extends Error {}

function samoAdmin(u: Uporabnik) {
  if (u.vloga !== "admin") throw new NapakaProdaje("To lahko naredi samo admin.");
}

export interface PovzetekProdaje {
  meseci: MesecPovzetek[];
  napake: string[];
  izpuscenihNicelnih: number;
  stornoVrstic: number;
}

export async function uvoziProdajo(u: Uporabnik, besedilo: string, zapisi: boolean): Promise<PovzetekProdaje> {
  samoAdmin(u);
  const r = pripraviProdajo(besedilo);
  if (r.vrstice.length === 0) throw new NapakaProdaje(r.napake[0] ?? "V datoteki ni prodaje.");
  if (zapisi) {
    if (r.napake.length) throw new NapakaProdaje("Datoteka ima napake; popravi jih in poskusi znova.");
    await (await podatki()).zamenjajProdajo(r.vrstice, u.id);
  }
  return { meseci: r.meseci, napake: r.napake.slice(0, 20), izpuscenihNicelnih: r.izpuscenihNicelnih, stornoVrstic: r.stornoVrstic };
}

export interface ArtikelProdaje {
  kljuc: string;
  ime: string;
  enota: string;
  vrednost: number;
  meseci: number;
  receptId: string | null;
  /** Predlog, dokler povezava ni potrjena. */
  predlogId: string | null;
  izloci: boolean;
  potrjeno: boolean;
}

export interface PodatkiProdaje {
  meseci: MesecPovzetek[];
  artikli: ArtikelProdaje[];
  stranke: { stranka: string; vrednost: number }[];
  kupci: string[];
  recepti: ReceptPovzetek[];
}

export async function podatkiProdaje(u: Uporabnik): Promise<PodatkiProdaje> {
  samoAdmin(u);
  const p = await podatki();
  const [vrstice, povezave, recepti, kupci] = await Promise.all([p.seznamProdaje(), p.seznamPovezavProdaje(), p.seznamReceptov(), p.seznamKupcev()]);
  const potrjene = new Map(povezave.map((x) => [x.kljuc, x]));
  const meseci = new Map<string, MesecPovzetek>();
  const artikli = new Map<string, { ime: string; naj: number; enota: string; vrednost: number; meseci: Set<string> }>();
  const stranke = new Map<string, number>();
  for (const v of vrstice) {
    const m = meseci.get(v.mesec) ?? { mesec: v.mesec, vrstic: 0, vrednost: 0, direktno: 0, b2b: 0 };
    m.vrstic++;
    m.vrednost += v.vrednost;
    m[v.kanal] += v.vrednost;
    meseci.set(v.mesec, m);
    const a = artikli.get(v.kljuc) ?? { ime: v.artikel, naj: -Infinity, enota: v.enota, vrednost: 0, meseci: new Set() };
    a.vrednost += v.vrednost;
    a.meseci.add(v.mesec);
    if (v.vrednost > a.naj) Object.assign(a, { naj: v.vrednost, ime: v.artikel, enota: v.enota });
    artikli.set(v.kljuc, a);
    if (v.stranka) stranke.set(v.stranka, (stranke.get(v.stranka) ?? 0) + v.vrednost);
  }
  const zaokrozi = (n: number) => Math.round(n * 100) / 100;
  return {
    meseci: [...meseci.values()].sort((a, b) => a.mesec.localeCompare(b.mesec)).map((m) => ({ ...m, vrednost: zaokrozi(m.vrednost), direktno: zaokrozi(m.direktno), b2b: zaokrozi(m.b2b) })),
    artikli: [...artikli.entries()]
      .map(([kljuc, a]) => {
        const t = potrjene.get(kljuc);
        return {
          kljuc,
          ime: a.ime,
          enota: a.enota,
          vrednost: zaokrozi(a.vrednost),
          meseci: a.meseci.size,
          receptId: t?.receptId ?? null,
          predlogId: t ? null : (predlagajRecept(a.ime, recepti)?.id ?? null),
          izloci: t ? t.izloci : kljuc === PROST_VNOS,
          potrjeno: !!t,
        };
      })
      .sort((a, b) => b.vrednost - a.vrednost),
    stranke: [...stranke.entries()].map(([stranka, v]) => ({ stranka, vrednost: zaokrozi(v) })),
    kupci: kupci.filter((k) => k.aktiven).map((k) => k.ime),
    recepti: recepti.filter((r) => r.aktiven),
  };
}

export async function shraniPovezavo(u: Uporabnik, v: { kljuc: string; ime: string; receptId: string | null; izloci: boolean }) {
  samoAdmin(u);
  if (!v.kljuc || !v.ime) throw new NapakaProdaje("Manjka artikel.");
  const p = await podatki();
  if (v.receptId && !(await p.seznamReceptov()).some((r) => r.id === v.receptId)) throw new NapakaProdaje("Recept ne obstaja.");
  await p.nastaviPovezavoProdaje({ kljuc: v.kljuc, ime: v.ime, receptId: v.izloci ? null : v.receptId, izloci: v.izloci }, u.id);
}
