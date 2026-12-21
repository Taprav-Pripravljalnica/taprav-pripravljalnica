import "server-only";
import { podatki } from "@/lib/podatki";
import type { CiljZaloge, PlanNaloga, Recept, Skladisce, Surovina, Uporabnik } from "@/lib/podatki/tipi";
import { danes, danVTednu, dodajDni, zacetekTedna } from "@/lib/datum";
import { izracunajCilj, type IzracunCilja, type OknoIzdelave, type VhodCilja } from "@/lib/cilj-izdelka";
import { preracunaj } from "@/lib/preracun";
import { ciklicniPredlog, datumiTerminov, predlogSarz, type CiklicniPredlog, type SerijaPredloga } from "@/lib/vrste-nalog";
import { preberiCikel, zagotoviFiksne } from "@/lib/plan-streznik";
import { imaPravico } from "@/lib/pravice";
import { porabaRecepta } from "@/lib/seznam-surovin";
import { delovniDniZaprtja, dodatnaZaloga } from "@/lib/zaprtja";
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
  vSkatli: number | null; // kosov v škatli (samo za vnos in prikaz)
  vVrecki: number | null; // kosov v vrečki (samo za vnos in prikaz)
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
  const aktivni = povzetki.filter((x) => x.aktiven);
  const polni = await p.receptiPoIdih(aktivni.map((x) => x.id));
  for (const povzetek of aktivni) {
    const surov = polni.get(povzetek.id);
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
        vSkatli: e.vSkatli ?? null,
        vVrecki: e.kosov ?? null,
        rokDni: r.rokUporabeDni,
        serije: serije(kljuc, stanje, proizvodnja, r.rokUporabeDni),
      });
    }
  }
  return rezultat;
}

export interface IzdelekSCiljem extends IzdelekZaloge {
  cilj: CiljZaloge | null; // cilj = »največ na zalogi« (prostor); 0 = brez omejitve
  manjka: number; // do cilja
  nujno: boolean; // zmanjka, preden ga je mogoče narediti (s porabo); sicer pod minimumom
  povprecje: number | null; // tedenske izdaje zadnjih 4 tednov
  predlog: ReturnType<typeof predlogCilja>;
  najvec: number | null; // poraba v roku uporabe; null, če je ni mogoče izračunati
  /** Dodatni kosi do cilja zaradi zaprtja v naslednjem tednu (0 = brez zaprtja; pri izračunu iz porabe vedno 0). */
  zaradiZaprtja: number;
  izracunanCilj: number | null; // iz porabe, roka in prostora; null brez vpisane porabe
  zdrziDo: string | null; // zadnji dan zaloge brez nove izdelave; null = zdrži do konca obdobja
  izdelave: OknoIzdelave[]; // okna izdelav recepta (enaka pri vseh embalažah recepta)
  vhod: VhodCilja | null; // vhod izračuna recepta (za `kolicinaZaDan`); null brez vpisane porabe
  stalniDnevi: number[]; // dnevi v tednu (1 = ponedeljek) aktivnih tedenskih stalnih nalog recepta
  poPotrebi: boolean; // recept ima aktivno stalno nalogo »po potrebi«: `cilj.minimum` je meja za izpust
}

/** Zadnji dan, ki ga mora zaloga pokriti: nedelja naslednjega tedna, podaljšana do dneva pred prvim delovnim dnem. */
export function konecObdobja(dan: string, delovni: (d: string) => boolean): string {
  let konec = dodajDni(zacetekTedna(dan), 13);
  for (let i = 0; i < 60 && !delovni(dodajDni(konec, 1)); i++) konec = dodajDni(konec, 1);
  return konec;
}

/** Zaloga izdelkov s cilji, manjkom in predlogi (Dopolnilo 3 E). */
export async function cilji(prevedi?: (r: Recept) => Promise<Recept>): Promise<IzdelekSCiljem[]> {
  const p = await podatki();
  const dan = danes();
  const [izdelki, vnosi, izdaje, nastavitve, zaprti, fiksne] = await Promise.all([
    zalogaZdaj(prevedi),
    p.cilji(),
    p.seznamIzdaj(),
    p.nastavitve(),
    zaprtiNaOknu(p, dan, dodajDni(dan, 90)),
    p.seznamFiksnih(),
  ]);
  const poKljucu = new Map(vnosi.map((c) => [kljucIzdelka(c.receptId, c.embalazaKljuc), c]));
  const povprecja = povprecjeIzdaj(izdaje, dan);
  const { delovniDnevi = [1, 2, 3, 4, 5], opozoriloRokDni = 2 } = nastavitve;
  const dniZaprtja = delovniDniZaprtja(zaprti, dan, delovniDnevi);
  const delovni = (d: string) => delovniDnevi.includes(danVTednu(d)) && !zaprti.has(d);
  const konec = konecObdobja(dan, delovni);
  const dnevi: string[] = [];
  for (let d = dodajDni(dan, 1); d <= konec; d = dodajDni(d, 1)) if (delovni(d)) dnevi.push(d);

  // že planirano nedokončano delo (kosi po embalaži), od danes naprej
  const receptiSPorabo = new Set(izdelki.filter((i) => poKljucu.get(i.kljuc)?.poraba != null).map((i) => i.receptId));
  const naloge = (await p.planNaloge(dan, konec)).filter((n) => !n.arhivirano && n.status !== "koncano" && !n.vrsta && n.receptId && receptiSPorabo.has(n.receptId));
  const polni = await p.receptiPoIdih([...new Set(naloge.map((n) => n.receptId!))]);
  const planirano = new Map<string, { datum: string; kosi: Record<string, number> }[]>();
  for (const n of naloge) {
    const r = polni.get(n.receptId!);
    if (!r) continue;
    const kosi = Object.fromEntries(preracunaj(r, n.narocilo ?? { nacin: "sarze", sarze: 1, kosi: {} }).embalaza.map((e) => [e.kljuc, e.kosi]));
    planirano.set(n.receptId!, [...(planirano.get(n.receptId!) ?? []), { datum: n.datum, kosi }]);
  }

  const izracuni = new Map<string, IzracunCilja>();
  const vhodi = new Map<string, VhodCilja>();
  for (const receptId of receptiSPorabo) {
    const svoji = izdelki.filter((i) => i.receptId === receptId);
    const vhod: VhodCilja = {
      dan,
      konec,
      dnevi,
      rokDni: svoji[0].rokDni,
      rezervaDni: opozoriloRokDni,
      planirano: planirano.get(receptId) ?? [],
      embalaze: svoji.map((i) => {
        const c = poKljucu.get(i.kljuc);
        return { kljuc: i.embalazaKljuc, stanje: i.stanje, porabaTeden: c?.poraba ?? null, najvec: c?.cilj ?? 0, vSkatli: i.vSkatli };
      }),
    };
    vhodi.set(receptId, vhod);
    izracuni.set(receptId, izracunajCilj(vhod));
  }

  return izdelki.map((i) => {
    const cilj = poKljucu.get(i.kljuc) ?? null;
    const povprecje = povprecja.get(i.kljuc) ?? null;
    const stalniDnevi = [...new Set(fiksne.filter((f) => f.aktivna && !f.tedenCikla && f.receptId === i.receptId).map((f) => f.danVTednu))].sort();
    const poPotrebi = fiksne.some((f) => f.aktivna && f.poPotrebi && f.receptId === i.receptId);
    const izracun = izracuni.get(i.receptId);
    const izracunanCilj = izracun?.cilji[i.embalazaKljuc] ?? null;
    if (izracun && izracunanCilj !== null) {
      return {
        ...i,
        cilj,
        povprecje,
        manjka: Math.max(0, izracunanCilj - i.stanje),
        nujno: !!izracun.izdelave[0]?.nujno,
        predlog: cilj && predlogCilja(cilj, povprecje ?? undefined),
        najvec: najvecjiCilj(cilj?.poraba, i.rokDni),
        zaradiZaprtja: 0,
        izracunanCilj,
        zdrziDo: izracun.zdrziDo[i.embalazaKljuc],
        izdelave: izracun.izdelave,
        vhod: vhodi.get(i.receptId)!,
        stalniDnevi,
        poPotrebi,
      };
    }
    const poraba = cilj?.poraba ?? povprecje;
    const najvec = najvecjiCilj(poraba, i.rokDni);
    // pred zaprtjem večja zaloga: dnevna poraba × zaprti delovni dnevi, a ne čez rok uporabe
    const zaradiZaprtja = cilj ? dodatnaZaloga(poraba, dniZaprtja, cilj.cilj, najvec) : 0;
    return {
      ...i,
      cilj,
      povprecje,
      manjka: cilj ? Math.max(0, cilj.cilj + zaradiZaprtja - i.stanje) : 0,
      nujno: !!cilj && !poPotrebi && i.stanje < cilj.minimum, // pri »po potrebi« je minimum meja za izpust
      predlog: cilj && predlogCilja(cilj, povprecje ?? undefined),
      najvec,
      zaradiZaprtja,
      izracunanCilj: null,
      zdrziDo: null,
      izdelave: izracun?.izdelave ?? [],
      vhod: null,
      stalniDnevi,
      poPotrebi,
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
  // `minimum` je meja za izpust izdelave po potrebi (glej `predlogiIzpusta`) in je lahko poljubna, tudi nad največjo zalogo.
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
  const idji = [...new Set(izdelki.filter((i) => i.manjka > 0 && i.izracunanCilj === null && !ciklicni.has(i.receptId)).map((i) => i.receptId))];
  // recepti s porabo: okna izdelav do nedelje; že planirano delo je v izračunu, zato »že v planu« zanje ne velja
  // (dinamičen uvoz: osnutek-streznik uvaža ta modul)
  const { predlogiIzOken } = await import("@/lib/osnutek-streznik");
  const izOken = await predlogiIzOken(izdelki.filter((i) => !ciklicni.has(i.receptId)));
  const polni = await p.receptiPoIdih([...idji, ...izOken.map((x) => x.receptId)]);
  for (const x of izOken) {
    const r = polni.get(x.receptId);
    if (!r) continue;
    const serija = { datum: x.datum, kg: preracunaj(r, x.narocilo).skupajG / 1000, narocilo: x.narocilo };
    const prej = rezultat.get(x.receptId);
    rezultat.set(x.receptId, { serije: [...(prej?.serije ?? []), serija], vPlanu: null });
  }
  for (const receptId of idji) {
    const r = polni.get(receptId);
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
  const idji = [...new Set(vrstice.map((f) => f.receptId!))];
  const polni = await p.receptiPoIdih(idji);
  for (const receptId of idji) {
    const r = polni.get(receptId);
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
      izdelki.filter((i) => i.receptId === receptId).map((i) => ({ kljuc: i.embalazaKljuc, stanje: i.stanje, poraba: i.cilj?.poraba ?? 0, najvec: i.cilj?.cilj ?? 0, vSkatli: i.vSkatli })),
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

export interface PredlogIzpusta {
  nalogaId: string;
  datum: string;
  receptId: string;
}

/** Po štetju: odprte naloge »po potrebi« tega tedna (od danes), za katere je zaloge dovolj (vse embalaže z mejo so na meji ali nad njo). */
export async function predlogiIzpusta(): Promise<PredlogIzpusta[]> {
  const p = await podatki();
  const dan = danes();
  const [fiksne, naloge, izdelki] = await Promise.all([p.seznamFiksnih(), p.planNaloge(dan, dodajDni(zacetekTedna(dan), 6)), cilji()]);
  const poPotrebi = new Set(fiksne.filter((f) => f.aktivna && f.poPotrebi && f.receptId).map((f) => f.id));
  return naloge
    .filter((n) => !n.arhivirano && !n.vrsta && n.receptId && (n.status === "odprto" || n.status === "prevzeto") && n.fiksnaNalogaId && poPotrebi.has(n.fiksnaNalogaId))
    .filter((n) => {
      const z = izdelki.filter((i) => i.receptId === n.receptId && (i.cilj?.minimum ?? 0) > 0);
      return z.length > 0 && z.every((i) => i.stanje >= i.cilj!.minimum);
    })
    .map((n) => ({ nalogaId: n.id, datum: n.datum, receptId: n.receptId! }));
}

/** Admin potrdi izpust: naloga se arhivira (nič se ne izbriše). Pogoj se na strežniku preveri znova. */
export async function izpustiNalogo(u: Uporabnik, nalogaId: string) {
  if (u.vloga !== "admin") throw new NapakaZaloge("Plan pripravi admin.");
  if (!(await predlogiIzpusta()).some((x) => x.nalogaId === nalogaId)) throw new NapakaZaloge("Predloga ni več. Osveži stran.");
  await (await podatki()).arhivirajPlanNalogo(nalogaId, u.id);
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
