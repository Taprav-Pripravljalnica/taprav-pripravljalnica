import "server-only";
import { podatki } from "@/lib/podatki";
import type { CenikVnos, Kupec, Uporabnik } from "@/lib/podatki/tipi";
import { danes, veljavenDatum } from "@/lib/datum";
import { imaPravico } from "@/lib/pravice";
import { preberiCeno } from "@/lib/cene-streznik";
import { stroskiNaEnoto } from "@/lib/ceniki";

// Kupci in ceniki. Vidi jih, kdor sme videti cene (admin vedno), ureja samo admin.
// Nič se ne briše: kupec gre v arhiv, nova cena doda nov vnos.

export class NapakaCenikov extends Error {}

function samoAdmin(u: Uporabnik) {
  if (u.vloga !== "admin") throw new NapakaCenikov("To lahko naredi samo admin.");
}

const jeNapaka = (e: unknown) => e instanceof Error && /že obstaja|ne obstaja|obvezno|Kaj če/.test(e.message);
async function zNapako<T>(fn: () => Promise<T>) {
  try {
    return await fn();
  } catch (e) {
    if (jeNapaka(e)) throw new NapakaCenikov((e as Error).message);
    throw e;
  }
}

const besedilo = (x: unknown, max: number) => (typeof x === "string" ? x.trim().slice(0, max) : "");

export async function dodajKupca(u: Uporabnik, v: { ime: unknown; opomba?: unknown }) {
  samoAdmin(u);
  const ime = besedilo(v.ime, 80);
  if (!ime) throw new NapakaCenikov("Vpiši ime kupca.");
  return zNapako(async () => (await podatki()).dodajKupca({ ime, opomba: besedilo(v.opomba, 300) || null }));
}

export async function urediKupca(u: Uporabnik, id: string, v: { ime: unknown; opomba?: unknown }) {
  samoAdmin(u);
  const ime = besedilo(v.ime, 80);
  if (!ime) throw new NapakaCenikov("Vpiši ime kupca.");
  return zNapako(async () => (await podatki()).posodobiKupca(id, { ime, opomba: besedilo(v.opomba, 300) || null }));
}

export async function nastaviAktivnostKupca(u: Uporabnik, id: string, aktiven: boolean) {
  samoAdmin(u);
  return zNapako(async () => (await podatki()).posodobiKupca(id, { aktiven }));
}

/**
 * Nova cena izdelka na enoto embalaže. kupecId = null pomeni »kaj če« ceno
 * (za izdelek, ki ga ne prodajamo).
 */
export async function nastaviCeno(
  u: Uporabnik,
  v: { kupecId: string | null; receptId: string; embalazaKljuc: string; cena: unknown; veljaOd?: unknown },
): Promise<CenikVnos> {
  samoAdmin(u);
  const p = await podatki();
  const kajCe = v.kupecId === null;
  if (!kajCe) {
    const k = (await p.seznamKupcev()).find((x) => x.id === v.kupecId);
    if (!k) throw new NapakaCenikov("Kupec ne obstaja.");
    if (!k.aktiven) throw new NapakaCenikov("Kupec je v arhivu.");
  }
  const recept = await p.receptPoId(v.receptId);
  if (!recept) throw new NapakaCenikov("Recept ne obstaja.");
  if (!recept.embalaza.some((e) => e.kljuc === v.embalazaKljuc)) throw new NapakaCenikov("Embalaža ne obstaja.");
  const cena = preberiCeno(v.cena);
  if (cena === null) throw new NapakaCenikov("Vpiši ceno (število, npr. 2,50).");
  const veljaOd = v.veljaOd === undefined || v.veljaOd === "" ? danes() : v.veljaOd;
  if (!veljavenDatum(veljaOd)) throw new NapakaCenikov("Datum cene ni veljaven.");
  return zNapako(() =>
    p.dodajCenikVnos({
      kupecId: v.kupecId,
      receptId: v.receptId,
      embalazaKljuc: v.embalazaKljuc,
      cenaEur: Math.round(cena * 10000) / 10000,
      veljaOd,
      kajCe,
      vneselId: u.id,
    }),
  );
}

export interface VrsticaCenika {
  receptId: string;
  recept: string;
  embalazaKljuc: string;
  embalaza: string;
  vsebinaG: number;
  strosekNaKos: number;
  strosekNepopoln: boolean;
  strosekManjka: string[];
}

export interface PodatkiCenikov {
  kupci: Kupec[];
  vnosi: CenikVnos[];
  vrstice: VrsticaCenika[];
}

/** Podatki za zaslon cenikov; null, če oseba ne sme videti cen. */
export async function podatkiCenikov(u: Uporabnik): Promise<PodatkiCenikov | null> {
  if (!imaPravico(u, "vidi_cene")) return null;
  const p = await podatki();
  const [kupci, vnosi, surovine, ceneVse, nastavitve, povzetki, oprema] = await Promise.all([
    p.seznamKupcev(),
    p.cenikVnosi(),
    p.seznamSurovin(),
    p.ceneSurovin(),
    p.nastavitve(),
    p.seznamReceptov(),
    p.seznamOpreme(),
  ]);
  const cene = new Map<string, number>();
  for (const c of ceneVse) if (!cene.has(c.surovinaId)) cene.set(c.surovinaId, c.cenaNaEnoto);
  const imena = new Map(surovine.map((s) => [s.id, { ime: s.ime, enota: s.enota }]));
  const vrstice: VrsticaCenika[] = [];
  const aktivni = povzetki.filter((x) => x.aktiven);
  const polni = await p.receptiPoIdih(aktivni.map((x) => x.id));
  for (const rp of aktivni) {
    const r = polni.get(rp.id);
    if (!r) continue;
    const stroski = new Map(stroskiNaEnoto(r, cene, nastavitve, imena, oprema).map((s) => [s.kljuc, s]));
    for (const e of r.embalaza) {
      const s = stroski.get(e.kljuc);
      vrstice.push({
        receptId: r.id,
        recept: r.ime,
        embalazaKljuc: e.kljuc,
        embalaza: e.ime,
        vsebinaG: e.vsebinaG,
        strosekNaKos: s?.naKos ?? 0,
        strosekNepopoln: s?.nepopoln ?? true,
        strosekManjka: s?.manjka ?? [],
      });
    }
  }
  return { kupci, vnosi, vrstice };
}
