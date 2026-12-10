import "server-only";
import { podatki } from "@/lib/podatki";
import type { Izdaja, Kupec, NarociloKupca, StatusNarocila, Uporabnik } from "@/lib/podatki/tipi";
import { danes, veljavenDatum } from "@/lib/datum";
import { imaPravico } from "@/lib/pravice";

// Naročila strank in izdaje. Dela, kdor ima pravico »ureja zalogo« (admin vedno).
// Nič se ne briše: naročilo se prekliče, izdaja se stornira z negativnim vnosom.

export class NapakaIzdaj extends Error {}

function zahtevaj(u: Uporabnik) {
  if (!imaPravico(u, "ureja_zalogo")) throw new NapakaIzdaj("Za to nimaš pravice (»ureja zalogo«).");
}

const MAX_KOLICINA = 100_000;

function kolicina(x: unknown): number {
  const n = typeof x === "string" ? Number(x.trim().replace(",", ".")) : x;
  if (typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > MAX_KOLICINA) {
    throw new NapakaIzdaj(`Količina mora biti celo število med 1 in ${MAX_KOLICINA} (enot embalaže).`);
  }
  return n;
}

const besedilo = (x: unknown, max: number) => (typeof x === "string" ? x.trim().slice(0, max) || null : null);

/** Preveri kupca (aktiven) ter izdelek in embalažo. */
async function preveriIzdelek(kupecId: string, receptId: string, embalazaKljuc: string) {
  const p = await podatki();
  const kupec = (await p.seznamKupcev()).find((k) => k.id === kupecId);
  if (!kupec) throw new NapakaIzdaj("Kupec ne obstaja.");
  if (!kupec.aktiven) throw new NapakaIzdaj("Kupec je v arhivu.");
  const recept = await p.receptPoId(receptId);
  if (!recept) throw new NapakaIzdaj("Izdelek ne obstaja.");
  if (!recept.embalaza.some((e) => e.kljuc === embalazaKljuc)) throw new NapakaIzdaj("Embalaža ne obstaja.");
  return p;
}

function datumIzdaje(x: unknown): string {
  const d = x === undefined || x === "" || x === null ? danes() : x;
  if (!veljavenDatum(d)) throw new NapakaIzdaj("Datum ni veljaven.");
  if (d > danes()) throw new NapakaIzdaj("Izdaje ni mogoče vpisati za prihodnost.");
  return d;
}

export async function dodajNarocilo(
  u: Uporabnik,
  v: { kupecId: string; receptId: string; embalazaKljuc: string; kolicina: unknown; rok?: unknown; opomba?: unknown },
): Promise<NarociloKupca> {
  zahtevaj(u);
  const k = kolicina(v.kolicina);
  const rok = v.rok === undefined || v.rok === "" || v.rok === null ? null : v.rok;
  if (rok !== null && !veljavenDatum(rok)) throw new NapakaIzdaj("Rok ni veljaven.");
  const p = await preveriIzdelek(v.kupecId, v.receptId, v.embalazaKljuc);
  return p.dodajNarocilo({
    kupecId: v.kupecId, receptId: v.receptId, embalazaKljuc: v.embalazaKljuc, kolicina: k,
    rok, opomba: besedilo(v.opomba, 300), ustvarilId: u.id,
  });
}

export async function nastaviStatusNarocila(u: Uporabnik, id: string, status: StatusNarocila) {
  zahtevaj(u);
  if (!["odprto", "zaprto", "preklicano"].includes(status)) throw new NapakaIzdaj("Neveljaven status.");
  try {
    return await (await podatki()).nastaviStatusNarocila(id, status);
  } catch (e) {
    if (e instanceof Error && /ne obstaja/.test(e.message)) throw new NapakaIzdaj(e.message);
    throw e;
  }
}

/** Izdaja kupcu; če je vezana na naročilo, se naročilo ob polni količini samo zapre. */
export async function izdaj(
  u: Uporabnik,
  v: { kupecId: string; receptId: string; embalazaKljuc: string; kolicina: unknown; datum?: unknown; narociloId?: string | null; opomba?: unknown },
): Promise<Izdaja> {
  zahtevaj(u);
  const k = kolicina(v.kolicina);
  const datum = datumIzdaje(v.datum);
  const p = await preveriIzdelek(v.kupecId, v.receptId, v.embalazaKljuc);
  const narociloId = v.narociloId || null;
  if (narociloId) {
    const n = (await p.seznamNarocil()).find((x) => x.id === narociloId);
    if (!n) throw new NapakaIzdaj("Naročilo ne obstaja.");
    if (n.status !== "odprto") throw new NapakaIzdaj("Naročilo ni odprto.");
    if (n.kupecId !== v.kupecId || n.receptId !== v.receptId || n.embalazaKljuc !== v.embalazaKljuc) {
      throw new NapakaIzdaj("Izdaja se ne ujema z naročilom (kupec, izdelek ali embalaža).");
    }
  }
  const i = await p.dodajIzdajo({
    kupecId: v.kupecId, receptId: v.receptId, embalazaKljuc: v.embalazaKljuc, kolicina: k, datum,
    narociloId, opomba: besedilo(v.opomba, 300), vneselId: u.id,
  });
  if (narociloId) {
    const n = (await p.seznamNarocil()).find((x) => x.id === narociloId)!;
    if (n.izdano >= n.kolicina) await p.nastaviStatusNarocila(narociloId, "zaprto");
  }
  return i;
}

/** Storno izdaje (popravek ob napaki). Zaprto naročilo se ponovno odpre, če ni več v celoti izdano. */
export async function stornirajIzdajo(u: Uporabnik, id: string): Promise<Izdaja> {
  zahtevaj(u);
  const p = await podatki();
  let s: Izdaja;
  try {
    s = await p.stornirajIzdajo(id, u.id);
  } catch (e) {
    if (e instanceof Error && /ne obstaja|stornira/.test(e.message)) throw new NapakaIzdaj(e.message);
    throw e;
  }
  if (s.narociloId) {
    const n = (await p.seznamNarocil()).find((x) => x.id === s.narociloId);
    if (n && n.status === "zaprto" && n.izdano < n.kolicina) await p.nastaviStatusNarocila(n.id, "odprto");
  }
  return s;
}

export interface IzdelekZaIzdajo {
  receptId: string;
  recept: string;
  embalazaKljuc: string;
  embalaza: string;
}

export interface PodatkiIzdaj {
  kupci: Kupec[];
  izdelki: IzdelekZaIzdajo[];
  narocila: NarociloKupca[];
  izdaje: Izdaja[]; // zadnjih 100
}

/** Podatki za zaslon izdaj; null, če oseba nima pravice. */
export async function podatkiIzdaj(u: Uporabnik): Promise<PodatkiIzdaj | null> {
  if (!imaPravico(u, "ureja_zalogo")) return null;
  const p = await podatki();
  const [kupci, narocila, izdaje, povzetki] = await Promise.all([p.seznamKupcev(), p.seznamNarocil(), p.seznamIzdaj(), p.seznamReceptov()]);
  const izdelki: IzdelekZaIzdajo[] = [];
  for (const rp of povzetki.filter((x) => x.aktiven)) {
    const r = await p.receptPoId(rp.id);
    if (r) for (const e of r.embalaza) izdelki.push({ receptId: r.id, recept: r.ime, embalazaKljuc: e.kljuc, embalaza: e.ime });
  }
  return { kupci, izdelki, narocila, izdaje: izdaje.slice(0, 100) };
}
