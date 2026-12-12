import "server-only";
import { podatki } from "@/lib/podatki";
import type { PlanNaloga, Recept, Skladisce, Uporabnik } from "@/lib/podatki/tipi";
import { danes } from "@/lib/datum";
import { imaPravico } from "@/lib/pravice";
import { kljucIzdelka, serije, zaOpozorilo, zalogaIzdelkov, type Serija } from "@/lib/zaloga";

// Zaloga izdelkov in obhod skladišč (Dopolnilo 3 D).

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
  const [stetja, izvedbe, izdaje, povzetki] = await Promise.all([
    p.stetja(),
    p.koncaneIzvedbe({ od: "1970-01-01T00:00:00.000Z", do_: "9999-01-01T00:00:00.000Z", uporabnikId: null, receptId: null }),
    p.seznamIzdaj(),
    p.seznamReceptov(),
  ]);
  const proizvodnja = izvedbe.map(({ izvedba: i }) => ({
    cas: i.konec ?? i.zacetek,
    receptId: i.receptId,
    kosi: i.izplenKosi ?? {},
  }));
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
  const vrstice = Object.entries((vpisano ?? {}) as Record<string, unknown>).flatMap(([kljuc, x]) => {
    if (typeof x !== "string" || !x.trim()) return [];
    const i = izdelki.get(kljuc);
    const kolicina = Number(x.trim());
    if (!i || !Number.isInteger(kolicina) || kolicina < 0 || kolicina > 100_000) {
      throw new NapakaZaloge("Vpiši cela števila od 0 do 100000.");
    }
    return [{ receptId: i.receptId, embalazaKljuc: i.embalazaKljuc, kolicina }];
  });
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
