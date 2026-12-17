import "server-only";
import { podatki } from "@/lib/podatki";
import type { CiljZaloge, PlanNaloga, Recept, Skladisce, Surovina, Uporabnik } from "@/lib/podatki/tipi";
import { danes, dodajDni } from "@/lib/datum";
import { ciklicniPredlog, datumiTerminov, predlogSarz, type CiklicniPredlog, type SerijaPredloga } from "@/lib/vrste-nalog";
import { preberiCikel, zagotoviFiksne } from "@/lib/plan-streznik";
import { imaPravico } from "@/lib/pravice";
import { porabaRecepta } from "@/lib/seznam-surovin";
import { delovniDniZaprtja, dodatnaZaloga } from "@/lib/zaprtja";
import { izracunajFaktorje, razmerjeSezone, spremembaZaSezono } from "@/lib/sezona";
import { zaprtiNaOknu } from "@/lib/zaprtja-streznik";
import { kljucIzdelka, najvecjiCilj, povprecjeIzdaj, predlogCilja, serije, zaOpozorilo, zalogaIzdelkov, zalogaSurovin, type DogodekSurovine, type Serija } from "@/lib/zaloga";

// Zaloga izdelkov in surovin, obhod skladišč, inventura in prejem (Dopolnilo 3 D).

export class NapakaZaloge extends Error {}

export interface IzdelekZaloge {
  kljuc: string;
  receptId: string;
  embalazaKljuc: string;
  recept: string;
  embalaza: string;
  skladisce: Skladisce | null;
  stanje: number;
  serije: Serija[];
  rokDni: number | null;
}

/** Štetja, proizvodnja in izdaje izdelkov: podlaga za zalogo in strošek po FIFO. */
export async function gibanjaIzdelkov() {
  const p = await podatki();
  const [obhodi, vnosi, izvedbe, izdaje] = await Promise.all([
    p.stetja(),
    p.zalogaVnosi(),
    p.koncaneIzvedbe({ ...VSE, uporabnikId: null, receptId: null }),
    p.seznamIzdaj(),
  ]);
  return {
    // izdelki, prešteti ob inventuri, veljajo enako kot štetje obhoda
    stetja: [...obhodi, ...vnosi.filter((v) => v.izdelki.length).map((v) => ({ cas: v.cas, vrstice: v.izdelki }))],
    proizvodnja: izvedbe.map(({ izvedba: i }) => ({
      id: i.id,
      cas: i.konec ?? i.zacetek,
      receptId: i.receptId,
      kosi: i.izplenKosi ?? {},
    })),
    izdaje: izdaje.map((i) => ({ ...i, cas: Date.parse(i.vneseno) })),
  };
}

/** Trenutna zaloga vseh izdelkov (aktivni recepti). `prevedi` za prikaz v jeziku osebe. */
export async function zalogaZdaj(prevedi: (r: Recept) => Promise<Recept> = async (r) => r): Promise<IzdelekZaloge[]> {
  const p = await podatki();
  // shortcut: vsakič prebere vso zgodovino izvedb in izdaj; ko bo počasno, seštevaj od zadnjega obhoda.
  const [{ stetja, proizvodnja, izdaje }, povzetki] = await Promise.all([gibanjaIzdelkov(), p.seznamReceptov()]);
  const stanja = zalogaIzdelkov(stetja, proizvodnja, izdaje);
  const rezultat: IzdelekZaloge[] = [];
  for (const povzetek of povzetki.filter((x) => x.aktiven)) {
    const surov = await p.receptPoId(povzetek.id);
    if (!surov) continue;
    const r = await prevedi(surov);
    for (const e of r.embalaza) {
      const kljuc = kljucIzdelka(r.id, e.kljuc);
      const stanje = stanja.get(kljuc) ?? 0;
      rezultat.push({
        kljuc,
        receptId: r.id,
        embalazaKljuc: e.kljuc,
        recept: r.ime,
        embalaza: e.ime,
        skladisce: r.skladisce ?? null,
        stanje,
        rokDni: r.rokUporabeDni,
        serije: serije(kljuc, stanje, proizvodnja, r.rokUporabeDni),
      });
    }
  }
  return rezultat;
}

export interface IzdelekSCiljem extends IzdelekZaloge {
  cilj: CiljZaloge | null;
  manjka: number; // do cilja
  nujno: boolean; // pod minimumom
  povprecje: number | null; // tedenske izdaje zadnjih 4 tednov
  predlog: ReturnType<typeof predlogCilja>;
  najvec: number | null; // poraba v roku uporabe; null, če je ni mogoče izračunati
  /** Dodatni kosi do cilja zaradi zaprtja v naslednjem tednu (0 = brez zaprtja). */
  zaradiZaprtja: number;
  /** Sprememba cilja zaradi sezone (lahko negativna; 0 = brez), iz mesečne prodaje Mikrograma. */
  zaradiSezone: number;
  /** Razmerje porabe v mesecu, ko bo zaloga porabljena, proti tem mesecu; null brez podatkov. */
  sezona: number | null;
  /** Faktorji temeljijo na manj kot 24 mesecih prodaje. */
  sezonaOkvirno: boolean;
}

/** Zaloga izdelkov s cilji, manjkom in predlogi (Dopolnilo 3 E). */
export async function cilji(prevedi?: (r: Recept) => Promise<Recept>): Promise<IzdelekSCiljem[]> {
  const p = await podatki();
  const [izdelki, vnosi, izdaje, prodaja, povezave] = await Promise.all([zalogaZdaj(prevedi), p.cilji(), p.seznamIzdaj(), p.seznamProdaje(), p.seznamPovezavProdaje()]);
  const faktorji = izracunajFaktorje(prodaja, povezave);
  const mesecZdaj = Number(danes().slice(5, 7));
  const poKljucu = new Map(vnosi.map((c) => [kljucIzdelka(c.receptId, c.embalazaKljuc), c]));
  const povprecja = povprecjeIzdaj(izdaje, danes());
  const { delovniDnevi = [1, 2, 3, 4, 5] } = await p.nastavitve();
  const dniZaprtja = delovniDniZaprtja(await zaprtiNaOknu(p, danes(), dodajDni(danes(), 40)), danes(), delovniDnevi);
  return izdelki.map((i) => {
    const cilj = poKljucu.get(i.kljuc) ?? null;
    const povprecje = povprecja.get(i.kljuc) ?? null;
    const poraba = cilj?.poraba ?? povprecje;
    const najvec = najvecjiCilj(poraba, i.rokDni);
    // pred zaprtjem večja zaloga: dnevna poraba × zaprti delovni dnevi, a ne čez rok uporabe
    const zaradiZaprtja = cilj ? dodatnaZaloga(poraba, dniZaprtja, cilj.cilj, najvec) : 0;
    // sezona: mesec, ko bo zaloga porabljena (največ 14 dni naprej ali rok uporabe)
    const mesecPorabe = Number(dodajDni(danes(), Math.min(i.rokDni ?? 14, 14)).slice(5, 7));
    const sezona = razmerjeSezone(faktorji, i.receptId, mesecZdaj, mesecPorabe);
    const zaradiSezone = cilj ? spremembaZaSezono(cilj.cilj, cilj.minimum, sezona, najvec) : 0;
    return {
      ...i,
      cilj,
      povprecje,
      manjka: cilj ? Math.max(0, cilj.cilj + zaradiZaprtja + zaradiSezone - i.stanje) : 0,
      nujno: !!cilj && i.stanje < cilj.minimum,
      predlog: cilj && predlogCilja(cilj, povprecje ?? undefined),
      najvec,
      zaradiZaprtja,
      zaradiSezone,
      sezona,
      sezonaOkvirno: faktorji.okvirno,
    };
  });
}

async function izdelekSCiljem(u: Uporabnik, kljuc: string) {
  if (u.vloga !== "admin") throw new NapakaZaloge("Cilje nastavlja admin.");
  const i = (await cilji()).find((x) => x.kljuc === kljuc);
  if (!i) throw new NapakaZaloge("Izdelek ne obstaja več. Osveži stran.");
  return i;
}

/** Ročni vnos cilja; prazno polje cilja ali minimuma pomeni 0 (brez cilja). */
export async function shraniCilj(u: Uporabnik, kljuc: string, vpisano: { cilj: string; minimum: string; poraba: string }) {
  const i = await izdelekSCiljem(u, kljuc);
  const stevilo = (x: unknown) => Number((String(x ?? "").trim() || "0").replace(",", "."));
  const [cilj, minimum] = [stevilo(vpisano.cilj), stevilo(vpisano.minimum)];
  if (![cilj, minimum].every((n) => Number.isInteger(n) && n >= 0 && n <= 100_000)) {
    throw new NapakaZaloge("Vpiši cela števila od 0 do 100000.");
  }
  if (minimum > cilj) throw new NapakaZaloge("Minimalna zaloga ne sme biti večja od ciljne.");
  const poraba = String(vpisano.poraba ?? "").trim() ? stevilo(vpisano.poraba) : null;
  if (poraba !== null && !(poraba >= 0 && poraba <= 100_000)) throw new NapakaZaloge("Poraba mora biti število, npr. 12,5.");
  await (await podatki()).shraniCilj(
    { receptId: i.receptId, embalazaKljuc: i.embalazaKljuc, cilj, minimum, poraba, zavrnjenoPovprecje: null },
    u.id,
  );
}

/** Admin potrdi ali zavrne predlog; brez tega se cilj ne spremeni. */
export async function odgovoriNaPredlog(u: Uporabnik, kljuc: string, sprejmi: boolean) {
  const i = await izdelekSCiljem(u, kljuc);
  if (!i.cilj || !i.predlog) throw new NapakaZaloge("Predloga ni več. Osveži stran.");
  await (await podatki()).shraniCilj(
    sprejmi ? { ...i.cilj, ...i.predlog, zavrnjenoPovprecje: null } : { ...i.cilj, zavrnjenoPovprecje: i.povprecje },
    u.id,
  );
}

export interface PredlogNaloge {
  serije: SerijaPredloga[];
  vPlanu: string | null; // datum nedokončane naloge za ta recept v tem tednu; takrat se ne dodaja
}

/** Po obhodu: predlog nalog za recepte z manjkom do ciljne zaloge (Dopolnilo 3 F). */
export async function predlogiPlana(): Promise<Map<string, PredlogNaloge>> {
  const p = await podatki();
  const dan = danes();
  const [izdelki, naloge] = await Promise.all([cilji(), p.planNaloge(dodajDni(dan, -7), dodajDni(dan, 7))]);
  const rezultat = new Map<string, PredlogNaloge>();
  const { delovniDnevi } = await p.nastavitve();
  const zaprti = await zaprtiNaOknu(p, dan, dodajDni(dan, 60));
  const ciklicni = new Set((await p.seznamFiksnih()).filter((f) => f.aktivna && f.tedenCikla).map((f) => f.receptId));
  // ciklični recepti imajo svoj predlog (predlogiCikla)
  for (const receptId of new Set(izdelki.filter((i) => i.manjka > 0 && !ciklicni.has(i.receptId)).map((i) => i.receptId))) {
    const r = await p.receptPoId(receptId);
    if (!r) continue;
    const manjka = Object.fromEntries(izdelki.filter((i) => i.receptId === receptId).map((i) => [i.embalazaKljuc, i.manjka]));
    const vPlanu = naloge.find((n) => n.receptId === receptId && n.status !== "koncano" && !n.vrsta)?.datum ?? null;
    rezultat.set(receptId, { serije: predlogSarz(r, manjka, dan, delovniDnevi, zaprti), vPlanu });
  }
  return rezultat;
}

/** Admin potrdi predlog: šarže gredo v plan. Izračuna se znova na strežniku. */
export async function dodajPredlog(u: Uporabnik, receptId: string) {
  if (u.vloga !== "admin") throw new NapakaZaloge("Plan pripravi admin.");
  const predlog = (await predlogiPlana()).get(receptId);
  if (!predlog) throw new NapakaZaloge("Predloga ni več. Osveži stran.");
  if (predlog.vPlanu) throw new NapakaZaloge("Ta recept je že v planu.");
  const p = await podatki();
  for (const s of predlog.serije) {
    await p.dodajPlanNalogo({ datum: s.datum, receptId, besedilo: null, narocilo: s.narocilo, opomba: null });
  }
}

/** Po obhodu: za ciklične recepte predlog glede na zalogo in porabo iz »Ciljne zaloge«. */
export async function predlogiCikla(u: Uporabnik): Promise<Map<string, CiklicniPredlog & { fiksnaId: string }>> {
  const p = await podatki();
  const dan = danes();
  const rezultat = new Map<string, CiklicniPredlog & { fiksnaId: string }>();
  const vrstice = (await p.seznamFiksnih()).filter((f) => f.aktivna && f.tedenCikla && f.receptId);
  if (!vrstice.length) return rezultat;
  const [izdelki, cikel] = await Promise.all([cilji(), preberiCikel()]);
  const prosti = datumiTerminov(cikel.prosti, cikel, dan);
  for (const receptId of new Set(vrstice.map((f) => f.receptId!))) {
    const r = await p.receptPoId(receptId);
    if (!r?.aktiven) continue;
    const svoje = vrstice.filter((f) => f.receptId === receptId).map((f) => ({ id: f.id, teden: f.tedenCikla!, dan: f.danVTednu, narocilo: f.narocilo }));
    const termini = datumiTerminov(svoje, cikel, dan);
    if (!termini.length) continue;
    const vrstica = svoje.find((s) => datumiTerminov([s], cikel, dan)[0] === termini[0])!;
    // termin naj bo v planu; če ga ni, je bil premaknjen ali odstranjen
    await zagotoviFiksne(u, termini[0], termini[0], dan);
    const naloge = (await p.planNaloge(dodajDni(dan, -7), termini[0])).filter((n) => n.receptId === receptId && n.status !== "koncano");
    const termin = naloge.find((n) => n.fiksnaNalogaId === vrstica.id && n.datum === termini[0]);
    const predlog = ciklicniPredlog(
      r,
      izdelki.filter((i) => i.receptId === receptId).map((i) => ({ kljuc: i.embalazaKljuc, stanje: i.stanje, poraba: i.cilj?.poraba ?? 0 })),
      termini,
      prosti,
      termin?.narocilo ?? vrstica.narocilo,
      dan,
    );
    if (!predlog) continue;
    if (predlog.vrsta === "zgodaj" ? naloge.some((n) => n.datum < termini[0]) : termin?.status !== "odprto" && termin?.status !== "prevzeto") continue;
    rezultat.set(receptId, { ...predlog, fiksnaId: vrstica.id });
  }
  return rezultat;
}

/** Admin potrdi predlog cikla: dodan zgodnejši termin, manjša šarža ali izpust (nalogo arhivira). */
export async function potrdiCiklicniPredlog(u: Uporabnik, receptId: string) {
  if (u.vloga !== "admin") throw new NapakaZaloge("Plan pripravi admin.");
  const predlog = (await predlogiCikla(u)).get(receptId);
  if (!predlog) throw new NapakaZaloge("Predloga ni več. Osveži stran.");
  const p = await podatki();
  if (predlog.vrsta === "zgodaj") {
    const f = (await p.seznamFiksnih()).find((x) => x.id === predlog.fiksnaId)!;
    await p.dodajPlanNalogo({ datum: predlog.datum, receptId, besedilo: null, narocilo: f.narocilo, opomba: f.opomba });
    return;
  }
  const naloga = (await p.planNaloge(predlog.datum, predlog.datum)).find((n) => n.fiksnaNalogaId === predlog.fiksnaId)!;
  if (predlog.vrsta === "manj") await p.posodobiNalogo(naloga.id, { narocilo: predlog.narocilo });
  else await p.arhivirajPlanNalogo(naloga.id, u.id);
}

const VSE = { od: "1970-01-01T00:00:00.000Z", do_: "9999-01-01T00:00:00.000Z" };
const kljucImena = (s: string) => s.trim().toLocaleLowerCase("sl");

/** Zaloga surovin po šifrantu: zadnje štetje + prejeto − poraba v končanih izvedbah − odpisi. */
export async function zalogaSurovinZdaj(): Promise<Map<string, number>> {
  const p = await podatki();
  // shortcut: vsakič prebere vso zgodovino; ko bo počasno, seštevaj od zadnje inventure.
  const [vnosi, izvedbe, odpisi, surovine] = await Promise.all([
    p.zalogaVnosi(),
    p.koncaneIzvedbe({ ...VSE, uporabnikId: null, receptId: null }),
    p.odpisiObdobja(VSE.od, VSE.do_, null),
    p.seznamSurovin(),
  ]);
  const dogodki: DogodekSurovine[] = vnosi.flatMap((v) =>
    v.surovine.map((s) => ({
      cas: v.cas,
      surovinaId: s.surovinaId,
      ...(v.vrsta === "inventura" ? { steto: s.kolicina } : { sprememba: s.kolicina }),
    })),
  );
  const znane = new Set(dogodki.map((d) => d.surovinaId));
  if (!znane.size) return new Map();

  const verzije = new Map<string, Awaited<ReturnType<typeof p.receptVerzija>>>();
  for (const { izvedba: i } of izvedbe) {
    const k = `${i.receptId}|${i.receptVerzija}`;
    if (!verzije.has(k)) verzije.set(k, await p.receptVerzija(i.receptId, i.receptVerzija));
    const r = verzije.get(k);
    if (!r) continue;
    for (const m of porabaRecepta(r, i.narocilo, i.izplenKosi ?? {})) {
      if (m.surovinaId) dogodki.push({ cas: i.konec ?? i.zacetek, surovinaId: m.surovinaId, sprememba: -m.kolicina });
    }
  }
  // Odpis surovine: po povezavi na šifrant, star vpis po imenu; obakrat ob enaki enoti (kot pri strošku).
  const poId = new Map(surovine.map((s) => [s.id, s]));
  const poImenu = new Map(surovine.map((s) => [kljucImena(s.ime), s]));
  for (const o of odpisi) {
    const s = o.surovinaId ? poId.get(o.surovinaId) : o.vrsta ? undefined : poImenu.get(kljucImena(o.izdelekAliSurovina));
    if (s && s.enota === o.enota) dogodki.push({ cas: Date.parse(o.datum), surovinaId: s.id, sprememba: -o.kolicina });
  }
  return zalogaSurovin(dogodki, znane);
}

/** Vnos v kg (surovine v g) ali kosih -> osnovna enota; null, če ni veljavno število. */
export function vOsnovno(enota: "g" | "kos", vnos: unknown): number | null {
  const n = typeof vnos === "number" ? vnos : typeof vnos === "string" && vnos.trim() ? Number(vnos.trim().replace(",", ".")) : NaN;
  if (!Number.isFinite(n) || n < 0 || n > 10_000_000) return null;
  return Math.round((enota === "g" ? n * 1000 : n) * 1000) / 1000;
}

/** Vpisane količine surovin (prazna polja se preskočijo) v osnovni enoti. */
function vpisaneSurovine(vpisano: unknown, surovine: readonly Surovina[]) {
  return Object.entries((vpisano ?? {}) as Record<string, unknown>).flatMap(([id, x]) => {
    if (typeof x !== "string" || !x.trim()) return [];
    const s = surovine.find((y) => y.id === id);
    const kolicina = s ? vOsnovno(s.enota, x) : null;
    if (kolicina === null) throw new NapakaZaloge("Vpiši količino (število, npr. 2,5).");
    return [{ surovinaId: id, kolicina }];
  });
}

/** Vpisani izdelki obhoda ali inventure: cela števila, prazna polja se preskočijo. */
function vpisaniIzdelki(vpisano: unknown, izdelki: ReadonlyMap<string, IzdelekZaloge>) {
  return Object.entries((vpisano ?? {}) as Record<string, unknown>).flatMap(([kljuc, x]) => {
    if (typeof x !== "string" || !x.trim()) return [];
    const i = izdelki.get(kljuc);
    const kolicina = Number(x.trim());
    if (!i || !Number.isInteger(kolicina) || kolicina < 0 || kolicina > 100_000) {
      throw new NapakaZaloge("Vpiši cela števila od 0 do 100000.");
    }
    return [{ receptId: i.receptId, embalazaKljuc: i.embalazaKljuc, kolicina, izracunano: i.stanje }];
  });
}

/** Inventura: prešteto postane novo stanje; izračunano se shrani zraven (razlika = popravek). */
export async function shraniInventuro(u: Uporabnik, surovine: unknown, izdelki: unknown) {
  if (!imaPravico(u, "ureja_zalogo")) throw new NapakaZaloge("Za to nimaš pravice (»ureja zalogo«).");
  const p = await podatki();
  const stanje = await zalogaSurovinZdaj();
  const vrsticeSurovin = vpisaneSurovine(surovine, await p.seznamSurovin()).map((v) => ({
    ...v,
    izracunano: stanje.get(v.surovinaId) ?? null,
  }));
  const vrsticeIzdelkov = vpisaniIzdelki(izdelki, new Map((await zalogaZdaj()).map((i) => [i.kljuc, i])));
  if (!vrsticeSurovin.length && !vrsticeIzdelkov.length) throw new NapakaZaloge("Nič ni vpisano.");
  await p.shraniZalogaVnos(
    { cas: Date.now(), vrsta: "inventura", surovine: vrsticeSurovin, izdelki: vrsticeIzdelkov, potrditevId: null },
    u.id,
  );
}

/** Prejem blaga po potrjenem seznamu tedna. Vsaka potrditev se prejme enkrat. */
export async function shraniPrejem(u: Uporabnik, teden: string, potrditevId: string, vpisano: unknown) {
  if (!imaPravico(u, "ureja_zalogo")) throw new NapakaZaloge("Za to nimaš pravice (»ureja zalogo«).");
  const p = await podatki();
  if ((await p.potrditveTedna(teden))[0]?.id !== potrditevId) throw new NapakaZaloge("Seznam se je vmes spremenil. Osveži stran.");
  const stanje = await zalogaSurovinZdaj();
  const surovine = vpisaneSurovine(vpisano, await p.seznamSurovin()).map((v) => ({
    ...v,
    izracunano: stanje.get(v.surovinaId) ?? null,
  }));
  if (!surovine.length) throw new NapakaZaloge("Nič ni vpisano.");
  if (!(await p.shraniZalogaVnos({ cas: Date.now(), vrsta: "prejem", surovine, izdelki: [], potrditevId }, u.id))) {
    throw new NapakaZaloge("Ta seznam je že prejet.");
  }
}

export async function opozorilaRoka(prevedi?: (r: Recept) => Promise<Recept>) {
  const { opozoriloRokDni = 2 } = await (await podatki()).nastavitve();
  const dan = danes();
  return (await zalogaZdaj(prevedi)).flatMap((i) =>
    zaOpozorilo(i.serije, dan, opozoriloRokDni).map((s) => ({ ...s, kljuc: i.kljuc, recept: i.recept, embalaza: i.embalaza })),
  );
}

/** Shrani štetje obhoda (samo vpisane izdelke) in zaključi nalogo. Štetje se shrani enkrat. */
export async function shraniObhod(u: Uporabnik, nalogaId: string, vpisano: unknown) {
  if (!imaPravico(u, "obhod")) throw new NapakaZaloge("Za to nimaš pravice (»obhod«).");
  const p = await podatki();
  const n = await p.planNalogaPoId(nalogaId);
  if (!n || n.arhivirano || n.vrsta !== "obhod") throw new NapakaZaloge("Naloga obhoda ne obstaja.");
  const izdelki = new Map((await zalogaZdaj()).map((i) => [i.kljuc, i]));
  const vrstice = vpisaniIzdelki(vpisano, izdelki).map((v) => ({ receptId: v.receptId, embalazaKljuc: v.embalazaKljuc, kolicina: v.kolicina }));
  if (!(await p.shraniStetje(n.id, { cas: Date.now(), vrstice }))) {
    throw new NapakaZaloge("Ta obhod je že shranjen. Za popravek naredi nov obhod.");
  }
  await p.posodobiNalogo(n.id, { status: "koncano", koncalId: u.id, ...(n.prevzelId ? {} : { prevzelId: u.id }) });
}

export interface PosebnaNaloga {
  smeObhod: boolean;
  smeIzdati: boolean;
  preostanek: number; // še za izdati
  naZalogi: number;
}

/** Dodatni podatki za kartice nalog »obhod« in »izdaja«; ključ je id naloge. */
export async function posebneNaloge(u: Uporabnik | null, naloge: readonly PlanNaloga[]) {
  const rezultat = new Map<string, PosebnaNaloga>();
  const posebne = naloge.filter((n) => n.vrsta);
  if (!u || !posebne.length) return rezultat;
  const p = await podatki();
  const narocila = new Map((await p.seznamNarocil()).map((n) => [n.id, n]));
  const zaloga = new Map((await zalogaZdaj()).map((i) => [i.kljuc, i.stanje]));
  for (const t of posebne) {
    const n = t.narociloKupcaId ? narocila.get(t.narociloKupcaId) : undefined;
    rezultat.set(t.id, {
      smeObhod: t.vrsta === "obhod" && imaPravico(u, "obhod"),
      smeIzdati: !!n && (t.prevzelId === u.id || imaPravico(u, "ureja_zalogo")),
      preostanek: n ? Math.max(0, n.kolicina - n.izdano) : 0,
      naZalogi: n ? (zaloga.get(kljucIzdelka(n.receptId, n.embalazaKljuc)) ?? 0) : 0,
    });
  }
  return rezultat;
}
