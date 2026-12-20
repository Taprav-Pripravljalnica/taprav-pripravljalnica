import "server-only";
import { randomUUID } from "node:crypto";
import { podatki } from "@/lib/podatki";
import type { OsnutekNaloga, PlanNaloga, RazlogOsnutka, Recept, ReceptVsebina, Uporabnik } from "@/lib/podatki/tipi";
import { danes, danVTednu, dodajDni, polnocLjubljana, veljavenDatum, zacetekTedna } from "@/lib/datum";
import { dodaj, zagotoviFiksne } from "@/lib/plan-streznik";
import { stanjeUrnika, zabeleziPrivzetega } from "@/lib/vloge-streznik";
import { jePrisoten, lastnikiVloge, type StanjeUrnika } from "@/lib/urnik";
import { cilji, predlogiCikla } from "@/lib/zaloga-streznik";
import { predlogSarz } from "@/lib/vrste-nalog";
import { zasedenost } from "@/lib/oprema";
import { minuteNaloge, obremenitev, poDnevih, razporedi, zDeli, type Opravilo, type ZaRazporeditev } from "@/lib/osnutek";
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
  // teden nazaj zaradi dvodnevnih nalog, ki se nadaljujejo v ta teden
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
  const opravilo = (n: PlanNaloga): Opravilo => {
    const r = n.receptId ? deli.get(n.receptId) : undefined;
    return { datum: n.datum, min: r ? minuteNaloge(r, n.narocilo, oprema) : 0, osebe: osebe(n) };
  };
  const { maxUrNaDan = 6, delovniDnevi = [1, 2, 3, 4, 5] } = nastavitve;
  const kosi = vse.flatMap((n) => poDnevih(n, deli, delovniDnevi, zaprti)).filter((n) => n.datum >= od && n.datum <= ned);
  return { p, naloge, kosi, polni: recepti, recepti: deli, delovniDnevi, zaprti, s, opravilo, oprema, maxMin: maxUrNaDan * 60 };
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
  const novi: (ZaRazporeditev & { opomba: string | null; razlog: RazlogOsnutka })[] = [];

  // po potrebi: manjko do ciljne zaloge
  const izdelki = await cilji();
  const zaPredlog = [...new Set(izdelki.filter((i) => i.manjka > 0).map((i) => i.receptId))].filter(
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
  // ciklični recepti: samo dodatni (rezervni) termin; manjša šarža in izpust ostaneta pri obhodu
  for (const [receptId, c] of await predlogiCikla(u)) {
    if (c.vrsta !== "zgodaj" || !prihodnji.includes(c.datum)) continue;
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
  const obstojece = o.kosi.filter((n) => prihodnji.includes(n.datum));
  const naloge: OsnutekNaloga[] = razporedi(novi, {
    dnevi,
    recepti: o.recepti,
    oprema: o.oprema,
    obstojece: obstojece.map(o.opravilo),
    obstojeceNaloge: obstojece,
    maxMin: o.maxMin,
    delovniDnevi: o.delovniDnevi,
    zaprti: o.zaprti,
    kandidati: (id, datum) => kdoLahko(o.recepti.get(id)?.lastnikVlogaId, datum, o.s),
  }).map((n) => ({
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
  const osnutek = await odprtOsnutek(pon);
  const p = await podatki();
  const polni = await p.receptiPoIdih(osnutek.naloge.map((n) => n.receptId));
  for (const n of osnutek.naloge) {
    if (!polni.get(n.receptId)?.aktiven) throw new NapakaOsnutka("Recept iz osnutka ne obstaja več. Sestavi osnutek znova.");
  }
  // najprej zakleni, da dvojni klik ne doda nalog dvakrat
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
  const izracun = (kosi: typeof noviKosi) => ({
    ure: obremenitev([
      ...o.kosi.map(o.opravilo),
      ...kosi.map((n) => {
        const r = o.recepti.get(n.receptId);
        const vloga = r?.lastnikVlogaId;
        return {
          datum: n.datum,
          min: r ? minuteNaloge(r, n.narocilo, o.oprema) : 0,
          osebe: n.osebaId ? [n.osebaId] : vloga ? kdoLahko(vloga, n.datum, o.s) : [],
        };
      }),
    ]),
    stroji: zasedenost([...o.kosi, ...kosi], o.recepti, o.oprema),
  });
  const { ure, stroji } = izracun(noviKosi);
  const preseganj = (x: ReturnType<typeof izracun>) =>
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
  const obhod = (await p.stetja()).at(-1)?.cas ?? null;

  return {
    teden: pon,
    stanje: !osnutek ? ("ni" as const) : osnutek.potrjeno ? ("potrjen" as const) : ("odprt" as const),
    obhod,
    maxMin: o.maxMin,
    izbiraDni: dnevi,
    predlogi: predlogi.slice(0, 5),
    recepti: povzetki.map((r) => ({ id: r.id, ime: imena.get(r.id) ?? r.ime })),
    dnevi: Array.from({ length: 7 }, (_, i) => dodajDni(pon, i)).map((datum) => ({
      datum,
      obstojece: [
        ...o.kosi
          .filter((n) => n.datum === datum)
          .map((n) => ({
            id: n.drugiDan ? `${n.id}-2` : n.id,
            ime: (n.receptId ? imena.get(n.receptId.split("#")[0]) : null) ?? n.receptIme ?? n.besedilo ?? "",
            oseba: n.prevzelIme ?? null,
            min: o.opravilo(n).min,
            drugiDan: !!n.drugiDan,
          })),
        ...noviKosi
          .filter((n) => n.drugiDan && n.datum === datum)
          .map((n) => ({
            id: `${n.kljuc}-2`,
            ime: imena.get(n.receptId.split("#")[0]) ?? "?",
            oseba: (n.osebaId && oseba.get(n.osebaId)) || null,
            min: minuteNaloge(o.recepti.get(n.receptId)!, n.narocilo, o.oprema),
            drugiDan: true,
          })),
      ],
      nove: nove
        .filter((n) => n.datum === datum)
        .map((n) => {
          const r = o.recepti.get(n.receptId);
          const prviDan = o.recepti.get(`${n.receptId}#1`) ?? r; // dvodnevna: čas prvega dne
          return {
            kljuc: n.kljuc,
            ime: imena.get(n.receptId) ?? "?",
            min: prviDan ? minuteNaloge(prviDan, n.narocilo, o.oprema) : 0,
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
  const presteto = Math.max(0, ...(await p.stetja()).map((s) => s.cas).filter((c) => c >= odPonedeljka)) || null;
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
    stanje: potrjen || osnutek?.potrjeno ? ("potrjen" as const) : osnutek ? ("odprt" as const) : ("ni" as const),
    stNovih: osnutek?.naloge.length ?? 0,
    stIzdelkov: izdelki.length,
    brezCilja: izdelki.filter((i) => !i.cilj).length,
  };
}
