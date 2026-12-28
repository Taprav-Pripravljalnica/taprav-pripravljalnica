import "server-only";
import { podatki } from "@/lib/podatki";
import { VRSTE_SUROVINE, type Jezik, type PodatkiSurovine, type Uporabnik, type VrstaSurovine } from "@/lib/podatki/tipi";
import { enostavno } from "@/lib/iskanje";
import { imaPravico } from "@/lib/pravice";
import { NapakaRecepta, preveriRecept } from "@/lib/recept-urejanje";
import { dopolniPrevod, manjkajociNizi, preveriPrevod, prenesiPrevode, varenPrevod } from "@/lib/prevod-recepta";

// Urejanje receptov in surovin – samo admin. Vse se preveri na strežniku.

import { preracunaj } from "@/lib/preracun";
import type { NarociloKolicine } from "@/lib/podatki/tipi";

function samoAdmin(u: Uporabnik) {
  if (u.vloga !== "admin") throw new NapakaRecepta(["To lahko naredi samo admin."]);
}

/** Shrani recept kot novo verzijo (brez id-ja: nov recept). Vrne id recepta. */
export async function shraniRecept(u: Uporabnik, id: string | null, vhod: unknown) {
  samoAdmin(u);
  const p = await podatki();
  const obstojec = id ? await p.receptPoId(id) : null;
  if (id && !obstojec) throw new NapakaRecepta(["Recept ne obstaja."]);
  const v = preveriRecept(vhod, await p.seznamSurovin());
  if (v.lastnikVlogaId && !(await p.seznamVlog()).some((x) => x.id === v.lastnikVlogaId))
    throw new NapakaRecepta(["Vloga lastnika ne obstaja."]);
  // Urejevalnik ureja slovensko vsebino; prevod ostane pri besedilih, ki se niso spremenila.
  return (await p.shraniRecept({ ...v, prevodi: obstojec ? prenesiPrevode(obstojec, v) : {} }, u.id, id ?? undefined)).id;
}

/** Nov recept kot kopija obstoječega. Neaktiven, dokler ga admin ne uredi in vklopi; izvirnik ostane nespremenjen. Vrne id kopije. */
export async function podvojiRecept(u: Uporabnik, id: string, novoIme: unknown) {
  samoAdmin(u);
  const ime = typeof novoIme === "string" ? novoIme.trim().slice(0, 120) : "";
  if (!ime) throw new NapakaRecepta(["Vpiši ime recepta."]);
  const p = await podatki();
  const r = await p.receptPoId(id);
  if (!r) throw new NapakaRecepta(["Recept ne obstaja."]);
  if ((await p.seznamReceptov()).some((x) => enostavno(x.ime) === enostavno(ime))) throw new NapakaRecepta([`Recept »${ime}« že obstaja.`]);
  const { id: _id, trenutnaVerzija: _v, ...vsebina } = r;
  void _id;
  void _v;
  const nova = { ...vsebina, ime, stevilka: null, aktiven: false };
  return (await p.shraniRecept({ ...nova, prevodi: prenesiPrevode(r, nova) }, u.id)).id;
}

/** Ročno nastavljena privzeta količina (null = odstrani). */
export async function nastaviPrivzetoKolicino(u: Uporabnik, id: string, narocilo: NarociloKolicine | null) {
  samoAdmin(u);
  const p = await podatki();
  const r = await p.receptPoId(id);
  if (!r) throw new NapakaRecepta(["Recept ne obstaja."]);
  if (narocilo && !(preracunaj(r, narocilo).skupajG > 0)) throw new NapakaRecepta(["Količina mora biti večja od 0."]);
  await p.shraniPrivzetoKolicino(id, narocilo, u.id);
}

/** Izklop ali vklop recepta (nova verzija); nič se ne izbriše. */
export async function nastaviAktivnostRecepta(u: Uporabnik, id: string, aktiven: boolean) {
  samoAdmin(u);
  const p = await podatki();
  const r = await p.receptPoId(id);
  if (!r) throw new NapakaRecepta(["Recept ne obstaja."]);
  if (r.aktiven === aktiven) return;
  const { id: _id, trenutnaVerzija: _v, ...vsebina } = r;
  void _id;
  void _v;
  await p.shraniRecept({ ...vsebina, aktiven }, u.id, id);
}

/** Standardni čas enega koraka (potrjena mediana ali lastna vrednost) – nova verzija. */
export async function shraniStdCasKoraka(u: Uporabnik, id: string, korakId: string, min: unknown) {
  samoAdmin(u);
  if (typeof min !== "number" || !(min > 0 && min <= 100_000)) throw new NapakaRecepta(["Vpiši čas v minutah, večji od 0."]);
  const p = await podatki();
  const r = await p.receptPoId(id);
  if (!r) throw new NapakaRecepta(["Recept ne obstaja."]);
  if (!r.koraki.some((k) => k.id === korakId)) throw new NapakaRecepta(["Recept je bil medtem spremenjen. Osveži stran."]);
  const { id: _id, trenutnaVerzija: _v, ...vsebina } = r;
  void _id;
  void _v;
  const koraki = r.koraki.map((k) => (k.id === korakId ? { ...k, stdCasMin: Math.round(min * 10) / 10 } : k));
  await p.shraniRecept({ ...vsebina, koraki }, u.id, id);
}

/** Popravek besedila koraka med delom (nova verzija); sme, kdor ima pravico »ureja recepte«. */
// Koraki v izvedbi nimajo id-ja, zato se korak najde po mestu in besedilu, ki ga je oseba videla.
export async function shraniBesediloKoraka(u: Uporabnik, id: string, korakSt: number, prejsnje: string, besedilo: unknown) {
  if (!imaPravico(u, "ureja_recepte")) throw new NapakaRecepta(["Za to nimaš pravice (»ureja recepte«)."]);
  const t = typeof besedilo === "string" ? besedilo.trim() : "";
  if (!t || t.length > 2000) throw new NapakaRecepta(["Besedilo koraka je obvezno (največ 2000 znakov)."]);
  const p = await podatki();
  const r = await p.receptPoId(id);
  if (!r) throw new NapakaRecepta(["Recept ne obstaja."]);
  if (r.koraki[korakSt]?.besedilo !== prejsnje) throw new NapakaRecepta(["Recept je bil medtem spremenjen. Osveži stran."]);
  const { id: _id, trenutnaVerzija: _v, ...vsebina } = r;
  void _id;
  void _v;
  const nova = { ...vsebina, koraki: r.koraki.map((k, i) => (i === korakSt ? { ...k, besedilo: t } : k)) };
  await p.shraniRecept({ ...nova, prevodi: prenesiPrevode(r, nova) }, u.id, id);
}

/** Shrani prevod recepta v en jezik (nova verzija). */
export async function shraniPrevode(u: Uporabnik, id: string, jezik: Jezik, vhod: unknown) {
  samoAdmin(u);
  if (jezik === "sl") throw new NapakaRecepta(["Slovenščina je izvirnik – uredi jo v urejevalniku."]);
  const p = await podatki();
  const r = await p.receptPoId(id);
  if (!r) throw new NapakaRecepta(["Recept ne obstaja."]);
  const { prevod, napake } = preveriPrevod(r, vhod);
  if (napake.length) throw new NapakaRecepta(napake);
  const { id: _id, trenutnaVerzija: _v, ...vsebina } = r;
  void _id;
  void _v;
  await p.shraniRecept({ ...vsebina, prevodi: { ...(r.prevodi ?? {}), [jezik]: prevod } }, u.id, id);
}

const MAX_VNOSOV = 500;
const MEJA_NIZA = 2000;

/** Slovar »slovensko besedilo -> prevod«: navaden objekt, omejeno število in dolžina vnosov. */
function preveriSlovar(vhod: unknown, maxVnosov = MAX_VNOSOV): Map<string, string> {
  if (!vhod || typeof vhod !== "object" || Array.isArray(vhod) || Object.getPrototypeOf(vhod) !== Object.prototype)
    throw new NapakaRecepta(["Neveljaven slovar prevodov."]);
  const vnosi = Object.entries(vhod);
  if (vnosi.length > maxVnosov) throw new NapakaRecepta(["Preveč prevodov naenkrat."]);
  const m = new Map<string, string>();
  for (const [k, v] of vnosi) {
    if (typeof v !== "string" || k.length > MEJA_NIZA || v.length > MEJA_NIZA) throw new NapakaRecepta(["Neveljaven slovar prevodov."]);
    m.set(k, v);
  }
  return m;
}

/** Kaj v angleščini še manjka: aktivni recepti z besedili brez prevoda in aktivne surovine brez imena. */
export async function manjkajociPrevodi(u: Uporabnik) {
  samoAdmin(u);
  const p = await podatki();
  const aktivni = (await p.seznamReceptov()).filter((r) => r.aktiven).map((r) => r.id);
  const recepti = [...(await p.receptiPoIdih(aktivni)).values()].flatMap((r) => {
    const nizi = manjkajociNizi(r, "en");
    return nizi.length ? [{ id: r.id, verzija: r.trenutnaVerzija, nizi }] : [];
  });
  const surovine = (await p.seznamSurovin()).filter((s) => s.aktivna && !s.prevodi.en?.trim()).map((s) => ({ id: s.id, ime: s.ime }));
  return { recepti, surovine };
}

/** Zapolni prazna polja angleškega prevoda; vrne število besedil, ki so ostala brez prevoda. */
export async function dopolniPrevodRecepta(u: Uporabnik, id: string, verzija: number, slovar: unknown) {
  samoAdmin(u);
  const s = preveriSlovar(slovar);
  const p = await podatki();
  const r = await p.receptPoId(id);
  if (!r) throw new NapakaRecepta(["Recept ne obstaja."]);
  if (r.trenutnaVerzija !== verzija) throw new NapakaRecepta(["Recept je bil medtem spremenjen. Osveži stran."]);
  const prej = manjkajociNizi(r, "en").length;
  const prevodi = { ...(r.prevodi ?? {}), en: dopolniPrevod(r, "en", s) };
  const ostalo = manjkajociNizi({ ...r, prevodi }, "en").length;
  if (ostalo < prej) {
    const { id: _id, trenutnaVerzija: _v, ...vsebina } = r;
    void _id;
    void _v;
    await p.shraniRecept({ ...vsebina, prevodi }, u.id, id);
  }
  return ostalo;
}

/** Angleška imena surovin brez prevoda (id -> prevod); drugi jeziki in ročni prevodi ostanejo. Vrne število shranjenih. */
export async function dopolniPrevodeSurovin(u: Uporabnik, prevodi: unknown) {
  samoAdmin(u);
  const vhod = preveriSlovar(prevodi, 2000);
  const p = await podatki();
  let n = 0;
  for (const s of await p.seznamSurovin()) {
    const en = vhod.get(s.id)?.trim();
    if (!en || en.length > 120 || s.prevodi.en?.trim() || !varenPrevod(s.ime, en)) continue;
    await p.posodobiSurovino(s.id, { prevodi: { ...s.prevodi, en } });
    n++;
  }
  return n;
}

const ENOTE = ["g", "kos"] as const;

function preveriSurovino(vhod: unknown): PodatkiSurovine {
  const v = (vhod ?? {}) as Record<string, unknown>;
  const ime = typeof v.ime === "string" ? v.ime.trim().slice(0, 120) : "";
  if (!ime) throw new NapakaRecepta(["Vpiši ime surovine."]);
  const enota = ENOTE.includes(v.enota as "g") ? (v.enota as "g" | "kos") : "g";
  const vrsta = VRSTE_SUROVINE.includes(v.vrsta as VrstaSurovine) ? (v.vrsta as VrstaSurovine) : "surovina";
  const kategorija = typeof v.kategorija === "string" && v.kategorija.trim() ? v.kategorija.trim().slice(0, 60) : null;
  const alergeni = (Array.isArray(v.alergeni) ? v.alergeni : [])
    .map((x) => String(x).trim().toLocaleLowerCase("sl").slice(0, 40))
    .filter(Boolean);
  const opomba = typeof v.opomba === "string" && v.opomba.trim() ? v.opomba.trim().slice(0, 500) : null;
  let pakiranje: number | null = null;
  if (v.pakiranje !== undefined && v.pakiranje !== null && v.pakiranje !== "") {
    const n = typeof v.pakiranje === "number" ? v.pakiranje : NaN;
    if (!Number.isFinite(n) || n <= 0 || n > 1_000_000) throw new NapakaRecepta(["Velikost pakiranja mora biti število večje od 0."]);
    pakiranje = Math.round(n * 1000) / 1000;
  }
  const pv = (v.prevodi ?? {}) as Record<string, unknown>;
  const prevodi: PodatkiSurovine["prevodi"] = {};
  for (const j of ["en"] as const) {
    const t = typeof pv[j] === "string" ? (pv[j] as string).trim().slice(0, 120) : "";
    if (t) prevodi[j] = t;
  }
  return { ime, enota, kategorija, alergeni: [...new Set(alergeni)], opomba, prevodi, vrsta, pakiranje };
}

async function zNapako<T>(fn: () => Promise<T>) {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof NapakaRecepta) throw e;
    if (e instanceof Error && /že obstaja|ne obstaja|obvezno/.test(e.message)) throw new NapakaRecepta([e.message]);
    throw e;
  }
}

export async function dodajSurovino(u: Uporabnik, vhod: unknown) {
  samoAdmin(u);
  const p = await podatki();
  return zNapako(() => p.dodajSurovino(preveriSurovino(vhod)));
}

export async function posodobiSurovino(u: Uporabnik, id: string, vhod: unknown) {
  samoAdmin(u);
  const p = await podatki();
  const nova = preveriSurovino(vhod);
  const stara = (await p.seznamSurovin()).find((x) => x.id === id);
  if (stara && stara.enota !== nova.enota && (await p.ceneSurovin()).some((c) => c.surovinaId === id)) {
    throw new NapakaRecepta(["Enote ni mogoče spremeniti, ker ima surovina že vneseno ceno."]);
  }
  return zNapako(() => p.posodobiSurovino(id, nova));
}

/** Arhiv namesto brisanja: neaktivne surovine ni več za nove recepte. */
export async function nastaviAktivnostSurovine(u: Uporabnik, id: string, aktivna: boolean) {
  samoAdmin(u);
  const p = await podatki();
  return zNapako(() => p.posodobiSurovino(id, { aktivna }));
}
