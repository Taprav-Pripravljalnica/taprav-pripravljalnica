import "server-only";
import { podatki } from "@/lib/podatki";
import type { PlanNaloga, Recept, Skladisce, Surovina, Uporabnik } from "@/lib/podatki/tipi";
import { danes } from "@/lib/datum";
import { imaPravico } from "@/lib/pravice";
import { porabaRecepta } from "@/lib/seznam-surovin";
import { kljucIzdelka, serije, zaOpozorilo, zalogaIzdelkov, zalogaSurovin, type DogodekSurovine, type Serija } from "@/lib/zaloga";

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
}

/** Trenutna zaloga vseh izdelkov (aktivni recepti). `prevedi` za prikaz v jeziku osebe. */
export async function zalogaZdaj(prevedi: (r: Recept) => Promise<Recept> = async (r) => r): Promise<IzdelekZaloge[]> {
  const p = await podatki();
  // shortcut: vsakič prebere vso zgodovino izvedb in izdaj; ko bo počasno, seštevaj od zadnjega obhoda.
  const [obhodi, vnosi, izvedbe, izdaje, povzetki] = await Promise.all([
    p.stetja(),
    p.zalogaVnosi(),
    p.koncaneIzvedbe({ od: "1970-01-01T00:00:00.000Z", do_: "9999-01-01T00:00:00.000Z", uporabnikId: null, receptId: null }),
    p.seznamIzdaj(),
    p.seznamReceptov(),
  ]);
  const proizvodnja = izvedbe.map(({ izvedba: i }) => ({
    cas: i.konec ?? i.zacetek,
    receptId: i.receptId,
    kosi: i.izplenKosi ?? {},
  }));
  // izdelki, prešteti ob inventuri, veljajo enako kot štetje obhoda
  const stetja = [...obhodi, ...vnosi.filter((v) => v.izdelki.length).map((v) => ({ cas: v.cas, vrstice: v.izdelki }))];
  const stanja = zalogaIzdelkov(
    stetja,
    proizvodnja,
    izdaje.map((i) => ({ ...i, cas: Date.parse(i.vneseno) })),
  );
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
        serije: serije(kljuc, stanje, proizvodnja, r.rokUporabeDni),
      });
    }
  }
  return rezultat;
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
  // Odpis surovine se prepozna po imenu iz šifranta in enaki enoti (kot pri strošku).
  const poImenu = new Map(surovine.map((s) => [kljucImena(s.ime), s]));
  for (const o of odpisi) {
    const s = poImenu.get(kljucImena(o.izdelekAliSurovina));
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
