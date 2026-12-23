import "server-only";
import { randomUUID } from "node:crypto";
import { podatki, vTransakciji } from "@/lib/podatki";
import type { NarociloKolicine, Osnutek, OsnutekNaloga, PlanNaloga, RazlogOsnutka, Recept, ReceptVsebina, Uporabnik } from "@/lib/podatki/tipi";
import { danes, danVTednu, dodajDni, polnocLjubljana, veljavenDatum, zacetekTedna } from "@/lib/datum";
import { dodaj, zagotoviFiksne } from "@/lib/plan-streznik";
import { stanjeUrnika, zabeleziPrivzetega } from "@/lib/vloge-streznik";
import { jePrisoten, lastnikiVloge, type StanjeUrnika } from "@/lib/urnik";
import { cilji, predlogiCikla, type IzdelekSCiljem } from "@/lib/zaloga-streznik";
import { dniZaloge, kolicinaZaDan } from "@/lib/cilj-izdelka";
import { predlogSarz } from "@/lib/vrste-nalog";
import { zasedenost } from "@/lib/oprema";
import { dodajSkupine, kljucSkupine, minuteNaloge, minuteSkupin, obremenitev, poDnevih, razporedi, zDeli, type Okolje, type Opravilo, type ZaRazporeditev } from "@/lib/osnutek";
import { potrdiTeden } from "@/lib/seznam-streznik";
import { zaprtiNaOknu } from "@/lib/zaprtja-streznik";

// Osnutek plana (Dopolnilo 3 H): sestavi, uredi in potrdi ga samo admin.
// Naloge, ki so že v planu, ostanejo, kjer so; štejejo v ure.

export class NapakaOsnutka extends Error {}

/** Dovoljen je tekoči ali naslednji teden. Vrne dneve od jutri naprej. */
function preveri(u: Uporabnik, teden: unknown) {
  if (u.vloga !== "admin") throw new NapakaOsnutka("Osnutek plana pripravi admin.");
  const dan = danes();
  const ta = zacetekTedna(dan);
  if (teden !== ta && teden !== dodajDni(ta, 7)) throw new NapakaOsnutka("Osnutek je mogoč za tekoči ali naslednji teden.");
  const pon = teden as string;
  const dnevi = Array.from({ length: 7 }, (_, i) => dodajDni(pon, i)).filter((d) => d > dan);
  return { dan, pon, ned: dodajDni(pon, 6), dnevi };
}

/** Prisotni z vlogo recepta; brez vloge vsi prisotni z delovno vlogo (če vlog nima nihče, vsi uporabniki). */
function kdoLahko(vlogaId: string | null | undefined, datum: string, s: StanjeUrnika): string[] {
  if (vlogaId) return lastnikiVloge(vlogaId, datum, s).map((u) => u.id);
  const aktivni = s.uporabniki.filter((u) => u.aktiven);
  const zVlogo = aktivni.filter((u) => u.delovneVloge.length);
  return (zVlogo.length ? zVlogo : aktivni.filter((u) => u.vloga !== "admin"))
    .filter((u) => (u.delovneVloge.length ? u.delovneVloge : [""]).some((v) => jePrisoten(u.id, v, datum, s)))
    .map((u) => u.id);
}

/** Vse, kar rabimo za ure in stroje enega tedna. */
async function okolje(od: string, ned: string, receptIds: Iterable<string> = []) {
  const p = await podatki();
  // teden nazaj zaradi večdnevnih nalog, ki se nadaljujejo v ta teden
  const vse = (await p.planNaloge(dodajDni(od, -7), ned)).filter((n) => !n.vrsta);
  const naloge = vse.filter((n) => n.datum >= od);
  const [recepti, s, oprema, nastavitve, zaprti] = await Promise.all([
    p.receptiPoIdih([...new Set([...receptIds, ...vse.map((n) => n.receptId).filter((x): x is string => !!x)])]) as Promise<Map<string, Recept>>,
    stanjeUrnika(p),
    p.seznamOpreme(),
    p.nastavitve(),
    zaprtiNaOknu(p, dodajDni(od, -7), dodajDni(ned, 31)),
  ]);
  const osebe = (n: PlanNaloga) => (n.prevzelId ? [n.prevzelId] : n.vlogaId ? kdoLahko(n.vlogaId, n.datum, s) : []);
  const deli = zDeli(recepti);
  const { maxUrNaDan = 6, delovniDnevi = [1, 2, 3, 4, 5], ciscenjeMin = 5 } = nastavitve;
  const opravilo = (n: PlanNaloga): Opravilo => {
    const r = n.receptId ? deli.get(n.receptId) : undefined;
    return { datum: n.datum, min: r ? minuteNaloge(r, n.narocilo, oprema, ciscenjeMin) : 0, osebe: osebe(n) };
  };
  const kosi = vse.flatMap((n) => poDnevih(n, deli, delovniDnevi, zaprti)).filter((n) => n.datum >= od && n.datum <= ned);
  return { p, naloge, kosi, polni: recepti, recepti: deli, delovniDnevi, zaprti, s, opravilo, oprema, maxMin: maxUrNaDan * 60, ciscenjeMin };
}

type NovaNaloga = ZaRazporeditev & { opomba: string | null; razlog: RazlogOsnutka; izOkna?: boolean };

/**
 * Okna izdelav (cilj iz porabe) kot nove naloge, kjer je dan še odprt (`dovoljeni`). Količina je ocena za zadnji dan okna;
 * pravo (za izbrani dan) izračuna `koncajOkna`. Okno pred prvim dnem gre na prvi dan in je nujno; okno po `ned` se izpusti.
 */
async function oknaVNaloge(izdelki: readonly IzdelekSCiljem[], dnevi: readonly string[], ned: string): Promise<NovaNaloga[]> {
  const receptIds = [...new Set(izdelki.filter((i) => i.vhod).map((i) => i.receptId))];
  const polni = await (await podatki()).receptiPoIdih(receptIds);
  const novi: NovaNaloga[] = [];
  for (const receptId of receptIds) {
    if (!polni.get(receptId)?.aktiven) continue;
    const svoji = izdelki.filter((i) => i.receptId === receptId && i.izracunanCilj !== null);
    const { vhod, izdelave } = svoji[0];
    const rok = svoji.flatMap((i) => i.serije.map((s) => s.izteka)).filter((x): x is string => !!x).sort()[0] ?? null;
    const zaloga = svoji.map((i) => ({ embalaza: i.embalaza, stanje: i.stanje, cilj: i.izracunanCilj! }));
    for (const okno of izdelave) {
      if (okno.od > ned) continue;
      const pred = okno.do_ < dnevi[0];
      const dovoljeni = pred ? [dnevi[0]] : dnevi.filter((d) => d >= okno.od && d <= okno.do_);
      if (!dovoljeni.length) continue;
      // shortcut: količina nad največjo šaržo recepta (sarzaMaxKg) ostane ena naloga; razdelitev na več, ko bo treba
      novi.push({
        receptId,
        narocilo: { nacin: "embalaza", kosi: kolicinaZaDan(vhod!, okno.do_) },
        dovoljeni,
        nujno: okno.nujno || pred,
        rok,
        opomba: null,
        izOkna: true,
        razlog: { vrsta: "obhod" as const, zaporedna: 0, sarz: 0, zaloga },
      });
    }
  }
  return novi;
}

/** Po izbiri dne: pravo količino za izbrani dan (s prejšnjimi izdelavami istega recepta); brez kosov naloge ni. */
function koncajOkna<T extends NovaNaloga & { datum: string }>(naloge: readonly T[], izdelki: readonly IzdelekSCiljem[]): T[] {
  const kosiPlana = new Map<string, { datum: string; kosi: Record<string, number> }[]>();
  const obdrzane = new Set<T>();
  for (const n of [...naloge].filter((x) => x.izOkna).sort((a, b) => a.datum.localeCompare(b.datum))) {
    const vhod = izdelki.find((i) => i.receptId === n.receptId && i.vhod)!.vhod!;
    const prej = kosiPlana.get(n.receptId) ?? [];
    const kosi = kolicinaZaDan({ ...vhod, planirano: [...vhod.planirano, ...prej] }, n.datum);
    if (!Object.values(kosi).some((k) => k > 0)) continue;
    n.narocilo = { nacin: "embalaza", kosi };
    kosiPlana.set(n.receptId, [...prej, { datum: n.datum, kosi }]);
    obdrzane.add(n);
  }
  const stevilo = (id: string) => [...obdrzane].filter((x) => x.receptId === id).length;
  const videno = new Map<string, number>();
  return naloge.flatMap((n) => {
    if (!n.izOkna) return [n];
    if (!obdrzane.has(n)) return [];
    const zap = (videno.get(n.receptId) ?? 0) + 1;
    videno.set(n.receptId, zap);
    return [n.razlog.vrsta === "obhod" ? { ...n, razlog: { ...n.razlog, zaporedna: zap, sarz: stevilo(n.receptId) } } : n];
  });
}

/** Razporeditev novih nalog med dneve osnutka; obstoječe naloge tedna štejejo v ure in stroje. */
function razporediNove<T extends ZaRazporeditev>(novi: readonly T[], o: Awaited<ReturnType<typeof okolje>>, dnevi: readonly string[], prihodnji: readonly string[]) {
  const obstojece = o.kosi.filter((n) => prihodnji.includes(n.datum));
  const okolica: Okolje = {
    dnevi,
    recepti: o.recepti,
    oprema: o.oprema,
    obstojece: obstojece.map(o.opravilo),
    obstojeceNaloge: obstojece,
    maxMin: o.maxMin,
    ciscenjeMin: o.ciscenjeMin,
    delovniDnevi: o.delovniDnevi,
    zaprti: o.zaprti,
    kandidati: (id, datum) => kdoLahko(o.recepti.get(id)?.lastnikVlogaId, datum, o.s),
  };
  return razporedi(novi, okolica);
}

type RazporejenaNaloga = NovaNaloga & { datum: string; osebaId: string | null };

/** Skupine receptov: drugi recepti skupine pridejo na dan izdelave (glej `dodajSkupine`), količine pa se izračunajo znova. */
async function zSkupinami(
  naloge: readonly RazporejenaNaloga[],
  izdelki: readonly IzdelekSCiljem[],
  o: Awaited<ReturnType<typeof okolje>>,
  dnevi: readonly string[],
  vPlanu: ReadonlySet<string | null>,
  ciklicni: ReadonlySet<string | null>,
): Promise<RazporejenaNaloga[]> {
  const skupine = new Map<string, string>();
  for (const r of await o.p.seznamReceptov()) {
    const k = kljucSkupine(r.skupina);
    if (r.aktiven && k) skupine.set(r.id, k);
  }
  const { mejaSkupineDni = 5 } = await o.p.nastavitve();
  const vhodi = (id: string) => izdelki.find((i) => i.receptId === id && i.vhod)?.vhod ?? null;
  const dodane = dodajSkupine(naloge, {
    skupine,
    obstojece: o.kosi
      .filter((n) => n.receptId && n.status !== "koncano")
      .map((n) => ({ receptId: n.receptId!.split("#")[0], datum: n.datum, osebaId: n.prevzelId ?? null })),
    vPlanu,
    ciklicni,
    dnevi,
    meja: mejaSkupineDni,
    dniZaloge: (id, datum, vse) => {
      const vhod = vhodi(id);
      if (!vhod) return null;
      const svoje = vse.filter((n) => n.receptId === id && n.datum <= datum && n.narocilo).map((n) => ({ datum: n.datum, kosi: n.narocilo!.kosi }));
      return dniZaloge({ ...vhod, planirano: [...vhod.planirano, ...svoje] }, datum);
    },
    nova: (receptId, datum, osebaId) => {
      const svoji = izdelki.filter((i) => i.receptId === receptId && i.izracunanCilj !== null);
      const rok = svoji.flatMap((i) => i.serije.map((x) => x.izteka)).filter((x): x is string => !!x).sort()[0] ?? null;
      const zaloga = svoji.map((i) => ({ embalaza: i.embalaza, stanje: i.stanje, cilj: i.izracunanCilj! }));
      return {
        receptId,
        narocilo: { nacin: "embalaza" as const, kosi: {} },
        datum,
        dovoljeni: [datum],
        osebaId,
        nujno: false,
        rok,
        opomba: null,
        izOkna: true,
        razlog: { vrsta: "obhod" as const, zaporedna: 0, sarz: 0, zaloga },
      };
    },
  });
  // ponovno: dodana naloga dobi količino do cilja za svoj dan, poznejša okna istega recepta se zmanjšajo ali odpadejo
  return koncajOkna(dodane, izdelki);
}

/** Predlogi za »Dodaj v plan« po štetju: okna izdelav, ki se začnejo do nedelje tekočega tedna; dan izbere razporeditev. */
export async function predlogiIzOken(izdelki: readonly IzdelekSCiljem[]): Promise<{ receptId: string; datum: string; narocilo: NarociloKolicine }[]> {
  const dan = danes();
  const ned = dodajDni(zacetekTedna(dan), 6);
  const p = await podatki();
  const { delovniDnevi = [1, 2, 3, 4, 5] } = await p.nastavitve();
  const zaprti = await zaprtiNaOknu(p, dan, dodajDni(ned, 31));
  const prihodnji = Array.from({ length: 7 }, (_, i) => dodajDni(ned, i - 6)).filter((d) => d > dan);
  const dnevi = prihodnji.filter((d) => delovniDnevi.includes(danVTednu(d)) && !zaprti.has(d));
  if (!dnevi.length) return [];
  const novi = await oknaVNaloge(izdelki, dnevi, ned);
  if (!novi.length) return [];
  const o = await okolje(zacetekTedna(dan), ned, novi.map((n) => n.receptId));
  const razporejeno = koncajOkna(razporediNove(novi, o, dnevi, prihodnji), izdelki);
  const vPlanu = new Set(o.naloge.filter((n) => n.status !== "koncano" && n.receptId).map((n) => n.receptId!));
  const ciklicni = new Set((await p.seznamFiksnih()).filter((f) => f.aktivna && f.tedenCikla).map((f) => f.receptId));
  return (await zSkupinami(razporejeno, izdelki, o, dnevi, vPlanu, ciklicni)).map((n) => ({ receptId: n.receptId, datum: n.datum, narocilo: n.narocilo! }));
}

export async function sestaviOsnutek(u: Uporabnik, teden: unknown) {
  const { dan, pon, ned, dnevi: prihodnji } = preveri(u, teden);
  const p = await podatki();
  const { delovniDnevi = [1, 2, 3, 4, 5] } = await p.nastavitve();
  // nove naloge samo na delovne dni; ročno jih admin lahko prestavi kamorkoli
  const zaprti = await zaprtiNaOknu(p, dan, dodajDni(ned, 31));
  const dnevi = prihodnji.filter((d) => delovniDnevi.includes(danVTednu(d)) && !zaprti.has(d));
  if (!dnevi.length) throw new NapakaOsnutka("Ta teden nima več delovnih dni. Izberi naslednji teden.");
  await zagotoviFiksne(u, dan, ned, dan);
  const vPlanu = new Set(
    (await p.planNaloge(dodajDni(dan, -7), ned)).filter((n) => !n.vrsta && n.status !== "koncano").map((n) => n.receptId),
  );
  const fiksne = await p.seznamFiksnih();
  const ciklicni = new Set(fiksne.filter((f) => f.aktivna && f.tedenCikla).map((f) => f.receptId));
  const novi: NovaNaloga[] = [];

  // po potrebi: manjko do ciljne zaloge (recepti brez vpisane porabe)
  const izdelki = await cilji();
  const zaPredlog = [...new Set(izdelki.filter((i) => i.manjka > 0 && i.izracunanCilj === null).map((i) => i.receptId))].filter(
    (id) => !ciklicni.has(id) && !vPlanu.has(id),
  );
  const polni = await p.receptiPoIdih(zaPredlog);
  for (const receptId of zaPredlog) {
    const r = polni.get(receptId);
    if (!r?.aktiven) continue;
    const svoji = izdelki.filter((i) => i.receptId === receptId);
    const serije = predlogSarz(r, Object.fromEntries(svoji.map((i) => [i.embalazaKljuc, i.manjka])), dan, delovniDnevi, zaprti);
    const zaloga = svoji.filter((i) => i.cilj && i.manjka > 0).map((i) => ({ embalaza: i.embalaza, stanje: i.stanje, cilj: i.cilj!.cilj + i.zaradiZaprtja, zaprtje: i.zaradiZaprtja || undefined }));
    const rok = svoji.flatMap((i) => i.serije.map((s) => s.izteka)).filter((x): x is string => !!x).sort()[0] ?? null;
    serije.forEach((s, i) =>
      novi.push({
        receptId,
        narocilo: s.narocilo,
        nujno: svoji.some((x) => x.nujno),
        rok,
        opomba: null,
        razlog: { vrsta: "obhod", zaporedna: i + 1, sarz: serije.length, zaloga },
      }),
    );
  }
  // recepti s porabo: okna izdelav; delo, ki je že v planu, je upoštevano v izračunu (tudi stalne in ciklične naloge)
  novi.push(...(await oknaVNaloge(izdelki, dnevi, ned)));
  // ciklični recepti: samo dodatni (rezervni) termin; manjša šarža in izpust ostaneta pri obhodu
  for (const [receptId, c] of await predlogiCikla(u)) {
    if (c.vrsta !== "zgodaj" || !prihodnji.includes(c.datum)) continue;
    // recept s porabo ima okna izdelav (že zgoraj), rezervni termin bi ga podvojil
    if (izdelki.some((i) => i.receptId === receptId && i.vhod)) continue;
    const f = fiksne.find((x) => x.id === c.fiksnaId)!;
    novi.push({
      receptId,
      narocilo: f.narocilo,
      datum: dnevi.includes(c.datum) ? c.datum : undefined,
      nujno: true,
      rok: null,
      opomba: f.opomba,
      razlog: { vrsta: "cikel", zmanjka: c.zmanjka },
    });
  }

  const o = await okolje(pon, ned, novi.map((n) => n.receptId));
  const razporejeno = koncajOkna(razporediNove(novi, o, dnevi, prihodnji), izdelki);
  const naloge: OsnutekNaloga[] = (await zSkupinami(razporejeno, izdelki, o, dnevi, vPlanu, ciklicni)).map((n) => ({
    kljuc: randomUUID(),
    datum: n.datum,
    receptId: n.receptId,
    narocilo: n.narocilo,
    opomba: n.opomba,
    osebaId: n.osebaId,
    razlog: n.razlog,
    nujno: n.nujno,
  }));
  await p.dodajOsnutek(pon, naloge, u.id);
}

export type UkazOsnutka =
  | { vrsta: "premakni"; kljuc: string; datum: string }
  | { vrsta: "oseba"; kljuc: string; osebaId: string | null }
  | { vrsta: "odstrani"; kljuc: string }
  | { vrsta: "dodaj"; receptId: string; datum: string };

async function odprtOsnutek(pon: string) {
  const osnutek = await (await podatki()).osnutek(pon);
  if (!osnutek || osnutek.potrjeno) throw new NapakaOsnutka("Osnutka ni več. Osveži stran.");
  return osnutek;
}

export async function urediOsnutek(u: Uporabnik, teden: unknown, ukaz: UkazOsnutka) {
  const { pon, dnevi } = preveri(u, teden);
  const osnutek = await odprtOsnutek(pon);
  const p = await podatki();
  const s = await stanjeUrnika(p);
  const dan = (d: unknown) => {
    if (!veljavenDatum(d) || !dnevi.includes(d)) throw new NapakaOsnutka("Izberi dan tega tedna od jutri naprej.");
    return d;
  };
  let naloge = osnutek.naloge;
  if (ukaz.vrsta === "dodaj") {
    const r = await p.receptPoId(String(ukaz.receptId));
    if (!r?.aktiven) throw new NapakaOsnutka("Recept ne obstaja.");
    const datum = dan(ukaz.datum);
    naloge = [
      ...naloge,
      {
        kljuc: randomUUID(),
        datum,
        receptId: r.id,
        narocilo: { nacin: "sarze", sarze: 1, kosi: {} },
        opomba: null,
        osebaId: kdoLahko(r.lastnikVlogaId, datum, s)[0] ?? null,
        razlog: { vrsta: "rocno" },
        nujno: false,
      },
    ];
  } else {
    const n = naloge.find((x) => x.kljuc === ukaz.kljuc);
    if (!n) throw new NapakaOsnutka("Naloge ni več v osnutku. Osveži stran.");
    if (ukaz.vrsta === "odstrani") naloge = naloge.filter((x) => x !== n);
    else {
      let nova: OsnutekNaloga;
      if (ukaz.vrsta === "premakni") {
        const datum = dan(ukaz.datum);
        const vloga = (await p.receptPoId(n.receptId))?.lastnikVlogaId;
        // če osebe na novi dan ni, naloga ostane brez nje
        nova = { ...n, datum, osebaId: n.osebaId && kdoLahko(vloga, datum, s).includes(n.osebaId) ? n.osebaId : null };
      } else {
        if (ukaz.osebaId && !s.uporabniki.some((x) => x.id === ukaz.osebaId && x.aktiven)) throw new NapakaOsnutka("Ta oseba ne obstaja.");
        nova = { ...n, osebaId: ukaz.osebaId || null };
      }
      naloge = naloge.map((x) => (x === n ? nova : x));
    }
  }
  if (!(await p.posodobiOsnutek(osnutek.id, naloge))) throw new NapakaOsnutka("Osnutka ni več. Osveži stran.");
}

/** Naloge gredo v plan, predlagane osebe jih dobijo, plan tedna se potrdi (seznam surovin). */
export async function potrdiOsnutek(u: Uporabnik, teden: unknown) {
  const { dan, pon } = preveri(u, teden);
  // vse skupaj ali nič; znotraj podatki() vrne plast iz transakcije (tudi v klicanih funkcijah)
  await vTransakciji(async () => {
    const osnutek = await odprtOsnutek(pon);
    const p = await podatki();
    const polni = await p.receptiPoIdih(osnutek.naloge.map((n) => n.receptId));
    for (const n of osnutek.naloge) {
      if (!polni.get(n.receptId)?.aktiven) throw new NapakaOsnutka("Recept iz osnutka ne obstaja več. Sestavi osnutek znova.");
    }
    // najprej zakleni, da dvojni klik ne doda nalog dvakrat (drugi počaka na prvega)
    if (!(await p.potrdiOsnutek(osnutek.id, u.id))) throw new NapakaOsnutka("Osnutek je že potrjen.");
    for (const n of osnutek.naloge) {
      const id = await p.dodajPlanNalogo({
        datum: n.datum < dan ? dan : n.datum,
        receptId: n.receptId,
        besedilo: null,
        narocilo: n.narocilo,
        opomba: n.opomba,
      });
      if (n.osebaId && (await p.uporabnikPoId(n.osebaId))?.aktiven) {
        const naloga = (await p.planNalogaPoId(id))!;
        await zabeleziPrivzetega(p, naloga);
        await p.posodobiNalogo(id, { status: "prevzeto", prevzelId: n.osebaId });
      }
    }
    await potrdiTeden(u, pon);
  });
}

/** Štetje, iz katerega je nastal osnutek (zadnje do njegovega nastanka), in novejše štetje, če je osnutek odprt. */
function stetjaOsnutka(stetja: { cas: number }[], osnutek: Osnutek | null) {
  const ob = osnutek ? Date.parse(osnutek.ustvarjeno) : Infinity;
  const casi = stetja.map((s) => s.cas).sort((a, b) => a - b);
  return {
    iz: casi.filter((c) => c <= ob).at(-1) ?? null,
    novo: osnutek && !osnutek.potrjeno ? (casi.filter((c) => c > ob).at(-1) ?? null) : null,
  };
}

export async function pogledOsnutka(u: Uporabnik, teden: unknown, prevedi: (r: ReceptVsebina & { id: string; trenutnaVerzija: number }) => Promise<ReceptVsebina>) {
  const { dan, pon, ned, dnevi } = preveri(u, teden);
  await zagotoviFiksne(u, dan, ned, dan);
  const p = await podatki();
  const osnutek = await p.osnutek(pon);
  const nove = osnutek && !osnutek.potrjeno ? osnutek.naloge : [];
  const o = await okolje(pon, ned, nove.map((n) => n.receptId));
  const imena = new Map<string, string>();
  const povzetki = (await p.seznamReceptov()).filter((r) => r.aktiven);
  // dela "id#1"/"id#2" niso recepti v bazi (Postgres zavrne neveljaven uuid); že prebrane ne beremo znova
  const manjkajoci = povzetki.map((r) => r.id).filter((id) => !o.polni.has(id));
  const polni = new Map([...o.polni, ...(await p.receptiPoIdih(manjkajoci))]);
  for (const [id, r] of polni) {
    if (!id.includes("#")) imena.set(id, (await prevedi(r)).ime);
  }
  const oseba = new Map(o.s.uporabniki.map((x) => [x.id, x.ime]));
  const noviKosi = nove.flatMap((n) => poDnevih(n, o.recepti, o.delovniDnevi, o.zaprti));
  // ure po osebah in zasedenost strojev za dani nabor novih nalog
  // minute po kosih (obstoječi, nato novi) z upoštevanim časom skupine (priprava in čiščenje samo enkrat)
  const skupine = new Map(povzetki.flatMap((r) => { const k = kljucSkupine(r.skupina); return k ? [[r.id, k] as const] : []; }));
  const izracun = (kosi: typeof noviKosi) => {
    const vsi = [
      ...o.kosi.map((n) => ({ datum: n.datum, osebaId: n.prevzelId ?? null, receptId: n.receptId ?? null, narocilo: n.narocilo, osebe: o.opravilo(n).osebe })),
      ...kosi.map((n) => {
        const vloga = o.recepti.get(n.receptId)?.lastnikVlogaId;
        return { datum: n.datum, osebaId: n.osebaId, receptId: n.receptId, narocilo: n.narocilo, osebe: n.osebaId ? [n.osebaId] : vloga ? kdoLahko(vloga, n.datum, o.s) : [] };
      }),
    ];
    const min = minuteSkupin(vsi, o.recepti, skupine, o.oprema, o.ciscenjeMin);
    return {
      min,
      ure: obremenitev(vsi.map((k, i) => ({ datum: k.datum, min: min[i], osebe: k.osebe }))),
      stroji: zasedenost([...o.kosi, ...kosi], o.recepti, o.oprema),
    };
  };
  const { ure, stroji, min: minKosov } = izracun(noviKosi);
  const preseganj = (x: Pick<ReturnType<typeof izracun>, "ure" | "stroji">) =>
    [...x.ure].filter(([k, min]) => !k.endsWith("|") && min > o.maxMin).length + x.stroji.filter((z) => z.minute > z.naVoljoMin).length;
  // predlog: premik nove naloge na dan, kjer je preseganj manj (ničesar ne premakne sam)
  const zdajPreseganj = preseganj({ ure, stroji });
  const predlogi = zdajPreseganj
    ? nove.flatMap((n) => {
        const boljse = dnevi
          .filter((d) => d !== n.datum)
          .map((datum) => {
            const vloga = o.recepti.get(n.receptId)?.lastnikVlogaId;
            const osebaId = n.osebaId && kdoLahko(vloga, datum, o.s).includes(n.osebaId) ? n.osebaId : null;
            const x = izracun(nove.flatMap((m) => poDnevih(m === n ? { ...m, datum, osebaId } : m, o.recepti, o.delovniDnevi, o.zaprti)));
            return { datum, p: preseganj(x), skupaj: [...x.ure].reduce((s, [k, v]) => (k.startsWith(`${datum}|`) ? s + v : s), 0) };
          })
          .filter((m) => m.p < zdajPreseganj)
          .sort((a, b) => a.p - b.p || a.skupaj - b.skupaj)[0];
        return boljse ? [{ kljuc: n.kljuc, ime: imena.get(n.receptId) ?? "?", od: n.datum, na: boljse.datum }] : [];
      })
    : [];
  const zePlanirani = new Set(o.naloge.map((n) => n.receptId));
  const { iz: obhod, novo: novoStetje } = stetjaOsnutka(await p.stetja(), osnutek);

  return {
    teden: pon,
    stanje: !osnutek ? ("ni" as const) : osnutek.potrjeno ? ("potrjen" as const) : ("odprt" as const),
    obhod,
    novoStetje,
    maxMin: o.maxMin,
    izbiraDni: dnevi,
    predlogi: predlogi.slice(0, 5),
    recepti: povzetki.map((r) => ({ id: r.id, ime: imena.get(r.id) ?? r.ime })),
    dnevi: Array.from({ length: 7 }, (_, i) => dodajDni(pon, i)).map((datum) => ({
      datum,
      obstojece: [
        ...o.kosi
          .map((n, i) => ({ n, min: minKosov[i] }))
          .filter(({ n }) => n.datum === datum)
          .map(({ n, min }) => ({
            id: n.danRecepta ? `${n.id}-${n.danRecepta}` : n.id,
            ime: (n.receptId ? imena.get(n.receptId.split("#")[0]) : null) ?? n.receptIme ?? n.besedilo ?? "",
            oseba: n.prevzelIme ?? null,
            min,
            danRecepta: n.danRecepta ?? null,
          })),
        ...noviKosi
          .map((n, i) => ({ n, min: minKosov[o.kosi.length + i] }))
          .filter(({ n }) => n.danRecepta && n.datum === datum)
          .map(({ n, min }) => ({
            id: `${n.kljuc}-${n.danRecepta}`,
            ime: imena.get(n.receptId.split("#")[0]) ?? "?",
            oseba: (n.osebaId && oseba.get(n.osebaId)) || null,
            min,
            danRecepta: n.danRecepta ?? null,
          })),
      ],
      nove: nove
        .filter((n) => n.datum === datum)
        .map((n) => {
          const r = o.recepti.get(n.receptId);
          // večdnevna: čas prvega dne ("id#1" je v noviKosi)
          const i = noviKosi.findIndex((k) => k.kljuc === n.kljuc && !k.danRecepta);
          return {
            kljuc: n.kljuc,
            ime: imena.get(n.receptId) ?? "?",
            min: i >= 0 ? minKosov[o.kosi.length + i] : 0,
            osebaId: n.osebaId,
            razlog: n.razlog,
            nujno: n.nujno,
            zeVPlanu: zePlanirani.has(n.receptId),
            osebe: [...new Set([...kdoLahko(r?.lastnikVlogaId, datum, o.s), ...(n.osebaId ? [n.osebaId] : [])])].map((id) => ({ id, ime: oseba.get(id) ?? "?" })),
          };
        }),
      ure: [...ure]
        .filter(([k, min]) => k.startsWith(`${datum}|`) && min > 0)
        .map(([k, min]) => ({ ime: oseba.get(k.split("|")[1]) ?? null, min: Math.round(min) })),
      stroji: stroji.filter((z) => z.datum === datum),
    })),
  };
}

export type PogledOsnutka = Awaited<ReturnType<typeof pogledOsnutka>>;

/** Odprt obhod tega tedna; če ga ni, ga doda v plan za danes. Vrne id naloge. */
export async function zacniStetje(u: Uporabnik): Promise<string> {
  if (u.vloga !== "admin") throw new NapakaOsnutka("Štetje od tu začne admin.");
  const dan = danes();
  const ta = zacetekTedna(dan);
  const odprt = (await (await podatki()).planNaloge(ta, dodajDni(ta, 6))).find((n) => n.vrsta === "obhod" && n.status !== "koncano");
  return odprt?.id ?? dodaj(u, { vrsta: "obhod", datum: dan, receptId: null, besedilo: null, narocilo: null, opomba: null });
}

/** Stanje treh korakov za naslednji teden. Ko je ta teden prešteto, osnutek sestavi sam. */
export async function naslednjiTeden(u: Uporabnik) {
  if (u.vloga !== "admin") throw new NapakaOsnutka("Plan pripravi admin.");
  const ta = zacetekTedna(danes());
  const pon = dodajDni(ta, 7);
  const p = await podatki();
  const odPonedeljka = Date.parse(polnocLjubljana(ta));
  const stetja = await p.stetja();
  const presteto = Math.max(0, ...stetja.map((s) => s.cas).filter((c) => c >= odPonedeljka)) || null;
  const potrjen = (await p.potrditveTedna(pon)).length > 0;
  let osnutek = await p.osnutek(pon);
  if (presteto && !osnutek && !potrjen) {
    await sestaviOsnutek(u, pon);
    osnutek = await p.osnutek(pon);
  }
  const izdelki = await cilji();
  return {
    teden: pon,
    presteto,
    // osnutek je starejši od zadnjega štetja; ponovno ga sestavi samo admin (ročni popravki bi izginili)
    novoStetje: potrjen ? null : stetjaOsnutka(stetja, osnutek).novo,
    stanje: potrjen || osnutek?.potrjeno ? ("potrjen" as const) : osnutek ? ("odprt" as const) : ("ni" as const),
    stNovih: osnutek?.naloge.length ?? 0,
    stIzdelkov: izdelki.length,
    brezCilja: izdelki.filter((i) => !i.cilj).length,
  };
}
