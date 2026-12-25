import "server-only";
import { createHash } from "node:crypto";
import { podatki } from "@/lib/podatki";
import type { PotrditevTedna, ReceptVsebina, Uporabnik } from "@/lib/podatki/tipi";
import { danes, dodajDni, veljavenDatum, zacetekTedna } from "@/lib/datum";
import { imaPravico } from "@/lib/pravice";
import { zagotoviFiksne } from "@/lib/plan-streznik";
import { stanjeUrnika } from "@/lib/vloge-streznik";
import { lastnikiVloge } from "@/lib/urnik";
import { zasedenost, type Zasedenost } from "@/lib/oprema";
import { poDnevih, zDeli } from "@/lib/osnutek";
import { zaprtiNaOknu } from "@/lib/zaprtja-streznik";
import {
  kanonicniPlan,
  narociloSurovin,
  potrebneSurovine,
  type Potrebno,
  type NalogaZaSeznam,
  type VrsticaNarocila,
} from "@/lib/seznam-surovin";
import { vOsnovno, zalogaSurovinZdaj } from "@/lib/zaloga-streznik";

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
  /** Manjka v starejših posnetkih. */
  sestavineBrezKolicine?: string[];
}

export type StanjeTedna = "nepotrjen" | "potrjen" | "spremenjen";

export interface PodatkiTedna {
  teden: string;
  steviloNalog: number;
  vrstice: VrsticaNarocila[];
  brezKolicine: string[];
  brezRecepta: string[];
  sestavineBrezKolicine: string[];
  /** Naloge, katerih lastnika (vloge) na ta dan ni – ostanejo odprte. */
  brezLastnika: { datum: string; ime: string; vloga: string }[];
  stanje: StanjeTedna;
  potrditve: PotrditevTedna[];
  smePotrditi: boolean;
  oprema: Zasedenost[];
  smePrejeti: boolean;
  /** Prejem po zadnji potrditvi: kaj je bilo naročeno in kdaj je prišlo (null = še ne). */
  prejem: { potrditevId: string; prejeto: string | null; vrstice: VrsticaNarocila[] } | null;
}

const hash = (s: string) => createHash("sha256").update(s).digest("hex");

/** Seznam potrebnih surovin za teden iz trenutnega plana, z zalogo in naročilom. */
async function sestavi(u: Uporabnik, teden: string) {
  const p = await podatki();
  const ned = dodajDni(teden, 6);
  const dan = danes();
  await zagotoviFiksne(u, teden > dan ? dan : teden, ned, dan);
  // obhod in izdaja ne porabita surovin
  const naloge = (await p.planNaloge(teden, ned)).filter((n) => !n.vrsta);
  // odprte naloge od danes do tega tedna bodo porabile zalogo še pred njim
  const prejNaloge = teden > dan ? (await p.planNaloge(dan, dodajDni(teden, -1))).filter((n) => !n.vrsta && n.status !== "koncano") : [];
  const recepti: Map<string, ReceptVsebina & { trenutnaVerzija: number }> = await p.receptiPoIdih([
    ...new Set([...naloge, ...prejNaloge].map((n) => n.receptId).filter((x): x is string => !!x)),
  ]);
  const verzije = new Map([...recepti].map(([id, r]) => [id, r.trenutnaVerzija]));
  const surovine = await p.seznamSurovin();
  const vNalogo = (n: (typeof naloge)[number]): NalogaZaSeznam & { verzija: number | null } => ({
    id: n.id,
    datum: n.datum,
    receptId: n.receptId,
    ime: n.receptIme ?? n.besedilo ?? "?",
    narocilo: n.narocilo,
    verzija: n.receptId ? (verzije.get(n.receptId) ?? null) : null,
  });
  const zaSeznam = naloge.map(vNalogo);
  const sifrant = new Map(surovine.map((s) => [s.id, { ime: s.ime, enota: s.enota }]));
  // končane naloge so zalogo že zmanjšale, zato niso več »potrebno«
  const { potrebno, brezKolicine, brezRecepta, sestavineBrezKolicine } = potrebneSurovine(
    naloge.filter((n) => n.status !== "koncano").map(vNalogo),
    recepti,
    sifrant,
  );
  const prej = Object.fromEntries(
    potrebneSurovine(prejNaloge.map(vNalogo), recepti, sifrant).potrebno.map((v: Potrebno) => [v.kljuc, v.kolicina]),
  );
  const zaloga = Object.fromEntries(await zalogaSurovinZdaj());
  const vrstice = narociloSurovin(potrebno, zaloga, new Map(surovine.map((s) => [s.id, s.pakiranje])), prej);
  const podpis = hash(kanonicniPlan(zaSeznam));
  const posnetek: PosnetekSeznama = {
    naloge: zaSeznam.map((n) => ({ datum: n.datum, ime: n.ime })).sort((a, b) => a.datum.localeCompare(b.datum)),
    vrstice,
    brezKolicine,
    brezRecepta,
    sestavineBrezKolicine,
  };
  const urnik = await stanjeUrnika(p);
  const brezLastnika = naloge
    .filter((n) => n.status === "odprto" && n.vlogaId && n.datum >= danes() && !lastnikiVloge(n.vlogaId, n.datum, urnik).length)
    .map((n) => ({ datum: n.datum, ime: n.receptIme ?? n.besedilo ?? "?", vloga: n.vlogaIme ?? "?" }));
  const { delovniDnevi = [1, 2, 3, 4, 5] } = await p.nastavitve();
  const deli = zDeli(recepti);
  const zaprti = await zaprtiNaOknu(p, dodajDni(danes(), -7), dodajDni(danes(), 120));
  const kosi = naloge.flatMap((n) => poDnevih(n, deli, delovniDnevi, zaprti));
  const oprema = zasedenost(kosi, deli, await p.seznamOpreme());
  return { p, posnetek, podpis, steviloNalog: naloge.length, brezLastnika, oprema };
}

export async function pripraviTeden(u: Uporabnik, teden: unknown): Promise<PodatkiTedna | null> {
  if (!smeVideti(u)) return null;
  const t = preveriTeden(teden);
  const { p, posnetek, podpis, steviloNalog, brezLastnika, oprema } = await sestavi(u, t);
  const potrditve = await p.potrditveTedna(t);
  const stanje: StanjeTedna = !potrditve.length ? "nepotrjen" : potrditve[0].podpis === podpis ? "potrjen" : "spremenjen";
  const zadnja = potrditve[0];
  const vnos = zadnja && (await p.zalogaVnosi()).find((v) => v.potrditevId === zadnja.id);
  return {
    prejem: zadnja
      ? {
          potrditevId: zadnja.id,
          prejeto: vnos ? new Date(vnos.cas).toISOString() : null,
          vrstice: (zadnja.posnetek as PosnetekSeznama).vrstice.filter((v) => v.surovinaId && v.naroci > 0),
        }
      : null,
    smePrejeti: imaPravico(u, "ureja_zalogo"),
    teden: t,
    steviloNalog,
    vrstice: posnetek.vrstice,
    brezKolicine: posnetek.brezKolicine,
    brezRecepta: posnetek.brezRecepta,
    sestavineBrezKolicine: posnetek.sestavineBrezKolicine ?? [],
    brezLastnika,
    oprema,
    stanje,
    potrditve,
    smePotrditi: imaPravico(u, "potrdi_plan"),
  };
}

/** Popravek »koliko imamo«: velja kot štetje te surovine (kg za g, sicer kosi). */
export async function nastaviZalogo(u: Uporabnik, teden: unknown, surovinaId: string, vnos: unknown) {
  if (!smeVideti(u)) throw new NapakaSeznama("Za to nimaš pravice.");
  preveriTeden(teden);
  const p = await podatki();
  const s = (await p.seznamSurovin()).find((x) => x.id === surovinaId);
  if (!s) throw new NapakaSeznama("Surovina ne obstaja.");
  const kolicina = vOsnovno(s.enota, vnos);
  if (kolicina === null) throw new NapakaSeznama("Vpiši količino (število, npr. 2,5).");
  const izracunano = (await zalogaSurovinZdaj()).get(surovinaId) ?? null;
  await p.shraniZalogaVnos(
    { cas: Date.now(), vrsta: "inventura", surovine: [{ surovinaId, kolicina, izracunano }], izdelki: [], potrditevId: null },
    u.id,
  );
}

/** Potrdi plan za teden: shrani posnetek seznama in prstni odtis plana. */
export async function potrdiTeden(u: Uporabnik, teden: unknown): Promise<PotrditevTedna> {
  if (!imaPravico(u, "potrdi_plan")) throw new NapakaSeznama("Za potrditev plana nimaš pravice.");
  const t = preveriTeden(teden);
  const { p, posnetek, podpis } = await sestavi(u, t);
  return p.potrdiTeden({ teden: t, podpis, posnetek, potrdilId: u.id });
}
