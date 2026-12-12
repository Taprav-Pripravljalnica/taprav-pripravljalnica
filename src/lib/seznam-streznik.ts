import "server-only";
import { createHash } from "node:crypto";
import { podatki } from "@/lib/podatki";
import type { PotrditevTedna, ReceptVsebina, Uporabnik } from "@/lib/podatki/tipi";
import { danes, dodajDni, veljavenDatum, zacetekTedna } from "@/lib/datum";
import { imaPravico } from "@/lib/pravice";
import { zagotoviFiksne } from "@/lib/plan-streznik";
import { stanjeUrnika } from "@/lib/vloge-streznik";
import { lastnikiVloge } from "@/lib/urnik";
import {
  kanonicniPlan,
  narociloSurovin,
  potrebneSurovine,
  type NalogaZaSeznam,
  type VrsticaNarocila,
} from "@/lib/seznam-surovin";

// Tedenski seznam surovin: ogled in zaloga za tiste, ki urejajo zalogo ali potrjujejo plan,
// potrditev pa samo s pravico »potrdi plan« (admin ima vse).

export class NapakaSeznama extends Error {}

const smeVideti = (u: Uporabnik) => imaPravico(u, "potrdi_plan") || imaPravico(u, "ureja_zalogo");

function preveriTeden(teden: unknown): string {
  if (!veljavenDatum(teden) || zacetekTedna(teden) !== teden) throw new NapakaSeznama("Teden mora biti ponedeljek (YYYY-MM-DD).");
  return teden;
}

export interface PosnetekSeznama {
  naloge: { datum: string; ime: string }[];
  vrstice: VrsticaNarocila[];
  brezKolicine: string[];
  brezRecepta: string[];
}

export type StanjeTedna = "nepotrjen" | "potrjen" | "spremenjen";

export interface PodatkiTedna {
  teden: string;
  steviloNalog: number;
  vrstice: VrsticaNarocila[];
  brezKolicine: string[];
  brezRecepta: string[];
  /** Naloge, katerih lastnika (vloge) na ta dan ni – ostanejo odprte. */
  brezLastnika: { datum: string; ime: string; vloga: string }[];
  stanje: StanjeTedna;
  potrditve: PotrditevTedna[];
  smePotrditi: boolean;
}

const hash = (s: string) => createHash("sha256").update(s).digest("hex");

/** Seznam potrebnih surovin za teden iz trenutnega plana, z zalogo in naročilom. */
async function sestavi(teden: string) {
  const p = await podatki();
  const ned = dodajDni(teden, 6);
  await zagotoviFiksne(teden, ned, danes());
  // obhod in izdaja ne porabita surovin
  const naloge = (await p.planNaloge(teden, ned)).filter((n) => !n.vrsta);
  const recepti = new Map<string, ReceptVsebina>();
  const verzije = new Map<string, number>();
  for (const id of new Set(naloge.map((n) => n.receptId).filter((x): x is string => !!x))) {
    const r = await p.receptPoId(id);
    if (r) {
      recepti.set(id, r);
      verzije.set(id, r.trenutnaVerzija);
    }
  }
  const surovine = await p.seznamSurovin();
  const zaSeznam = naloge.map(
    (n): NalogaZaSeznam & { verzija: number | null } => ({
      id: n.id,
      datum: n.datum,
      receptId: n.receptId,
      ime: n.receptIme ?? n.besedilo ?? "?",
      narocilo: n.narocilo,
      verzija: n.receptId ? (verzije.get(n.receptId) ?? null) : null,
    }),
  );
  const { potrebno, brezKolicine, brezRecepta } = potrebneSurovine(
    zaSeznam,
    recepti,
    new Map(surovine.map((s) => [s.id, { ime: s.ime, enota: s.enota }])),
  );
  const zaloga = await p.zalogaTedna(teden);
  const vrstice = narociloSurovin(potrebno, zaloga, new Map(surovine.map((s) => [s.id, s.pakiranje])));
  const podpis = hash(kanonicniPlan(zaSeznam));
  const posnetek: PosnetekSeznama = {
    naloge: zaSeznam.map((n) => ({ datum: n.datum, ime: n.ime })).sort((a, b) => a.datum.localeCompare(b.datum)),
    vrstice,
    brezKolicine,
    brezRecepta,
  };
  const urnik = await stanjeUrnika(p);
  const brezLastnika = naloge
    .filter((n) => n.status === "odprto" && n.vlogaId && n.datum >= danes() && !lastnikiVloge(n.vlogaId, n.datum, urnik).length)
    .map((n) => ({ datum: n.datum, ime: n.receptIme ?? n.besedilo ?? "?", vloga: n.vlogaIme ?? "?" }));
  return { p, posnetek, podpis, steviloNalog: naloge.length, brezLastnika };
}

export async function pripraviTeden(u: Uporabnik, teden: unknown): Promise<PodatkiTedna | null> {
  if (!smeVideti(u)) return null;
  const t = preveriTeden(teden);
  const { p, posnetek, podpis, steviloNalog, brezLastnika } = await sestavi(t);
  const potrditve = await p.potrditveTedna(t);
  const stanje: StanjeTedna = !potrditve.length ? "nepotrjen" : potrditve[0].podpis === podpis ? "potrjen" : "spremenjen";
  return {
    teden: t,
    steviloNalog,
    vrstice: posnetek.vrstice,
    brezKolicine: posnetek.brezKolicine,
    brezRecepta: posnetek.brezRecepta,
    brezLastnika,
    stanje,
    potrditve,
    smePotrditi: imaPravico(u, "potrdi_plan"),
  };
}

/** Zaloga: za surovine v g vnesi kg (npr. 2,5), za kose število. */
export async function nastaviZalogo(u: Uporabnik, teden: unknown, surovinaId: string, vnos: unknown) {
  if (!smeVideti(u)) throw new NapakaSeznama("Za to nimaš pravice.");
  const t = preveriTeden(teden);
  const s = (await (await podatki()).seznamSurovin()).find((x) => x.id === surovinaId);
  if (!s) throw new NapakaSeznama("Surovina ne obstaja.");
  const n = typeof vnos === "number" ? vnos : typeof vnos === "string" && vnos.trim() ? Number(vnos.trim().replace(",", ".")) : NaN;
  if (!Number.isFinite(n) || n < 0 || n > 10_000_000) throw new NapakaSeznama("Vpiši količino (število, npr. 2,5).");
  const osnovna = s.enota === "g" ? n * 1000 : n;
  await (await podatki()).nastaviZalogoTedna(t, surovinaId, Math.round(osnovna * 1000) / 1000, u.id);
}

/** Potrdi plan za teden: shrani posnetek seznama in prstni odtis plana. */
export async function potrdiTeden(u: Uporabnik, teden: unknown): Promise<PotrditevTedna> {
  if (!imaPravico(u, "potrdi_plan")) throw new NapakaSeznama("Za potrditev plana nimaš pravice.");
  const t = preveriTeden(teden);
  const { p, posnetek, podpis } = await sestavi(t);
  return p.potrdiTeden({ teden: t, podpis, posnetek, potrdilId: u.id });
}
