// Tedenski seznam surovin (Dopolnilo 2, točka 6): čista logika brez baze.
// Potrebno = vsota po nalogah tedna (recept × naročena količina), vključno z materialom pri embalaži
// (npr. omačnice, nalepke). Naročilo = potrebno − zaloga, zaokroženo navzgor na pakiranje.

import type { NarociloKolicine, ReceptVsebina } from "./podatki/tipi";
import { preracunaj } from "./preracun";

export interface NalogaZaSeznam {
  id: string;
  datum: string;
  receptId: string | null;
  ime: string; // za izpis opozoril
  narocilo: NarociloKolicine | null;
}

export interface Potrebno {
  /** surovinaId, ali "ime:…" za sestavino brez povezave na šifrant. */
  kljuc: string;
  surovinaId: string | null;
  ime: string;
  enota: "g" | "kos";
  kolicina: number;
}

export interface VrsticaNarocila extends Potrebno {
  zaloga: number;
  /** Kar bodo do začetka tedna še porabile odprte naloge. */
  prej: number;
  manjka: number;
  pakiranje: number | null;
  /** Število pakiranj za naročilo (null, če pakiranje ni vpisano). */
  pakiranj: number | null;
  naroci: number;
}

const r3 = (n: number) => Math.round(n * 1000) / 1000;

/** Poraba po receptu: sestavine po preračunu in material pri embalaži po številu kosov. */
export function porabaRecepta(
  r: ReceptVsebina,
  narocilo: NarociloKolicine,
  kosiPoEmbalazi?: Readonly<Record<string, number>>, // dejansko napolnjeni; brez: po preračunu
) {
  const p = preracunaj(r, narocilo);
  const porabljeno: { surovinaId: string | null; ime: string; enota: "g" | "kos"; kolicina: number }[] = r.sestavine.map(
    (s, i) => ({ surovinaId: s.surovinaId ?? null, ime: s.ime, enota: s.enota ?? "g", kolicina: p.sestavine[i]?.g ?? 0 }),
  );
  for (const e of r.embalaza) {
    const kosi = kosiPoEmbalazi ? (kosiPoEmbalazi[e.kljuc] ?? 0) : (p.embalaza.find((x) => x.kljuc === e.kljuc)?.kosi ?? 0);
    if (!kosi) continue;
    for (const m of e.material ?? []) porabljeno.push({ surovinaId: m.surovinaId, ime: "?", enota: "kos", kolicina: m.kolicina * kosi });
  }
  return porabljeno;
}

export function potrebneSurovine(
  naloge: readonly NalogaZaSeznam[],
  recepti: ReadonlyMap<string, ReceptVsebina>,
  surovine: ReadonlyMap<string, { ime: string; enota: "g" | "kos" }>,
) {
  const vsota = new Map<string, Potrebno>();
  const brezKolicine: string[] = [];
  const brezRecepta: string[] = [];
  /** »surovina (recept)«: sestavina brez vpisane količine, ki je zato ni v seštevku. */
  const sestavineBrezKolicine = new Set<string>();
  const dodaj = (surovinaId: string | null | undefined, ime: string, enotaRezerva: "g" | "kos", kolicina: number) => {
    const s = surovinaId ? surovine.get(surovinaId) : undefined;
    const kljuc = surovinaId && s ? surovinaId : `ime:${ime.trim().toLocaleLowerCase("sl")}`;
    const o = vsota.get(kljuc) ?? { kljuc, surovinaId: surovinaId && s ? surovinaId : null, ime: s?.ime ?? ime, enota: s?.enota ?? enotaRezerva, kolicina: 0 };
    o.kolicina += kolicina;
    vsota.set(kljuc, o);
  };

  for (const n of naloge) {
    const r = n.receptId ? recepti.get(n.receptId) : undefined;
    if (!r) {
      brezRecepta.push(n.ime);
      continue;
    }
    if (!n.narocilo) {
      brezKolicine.push(n.ime);
      continue;
    }
    for (const s of r.sestavine) {
      if (!(s.kolicinaG > 0)) sestavineBrezKolicine.add(`${surovine.get(s.surovinaId ?? "")?.ime ?? s.ime} (${n.ime})`);
    }
    for (const m of porabaRecepta(r, n.narocilo)) dodaj(m.surovinaId, m.ime, m.enota, m.kolicina);
  }
  const potrebno = [...vsota.values()]
    .map((v) => ({ ...v, kolicina: r3(v.kolicina) }))
    .filter((v) => v.kolicina > 0)
    .sort((a, b) => a.ime.localeCompare(b.ime, "sl"));
  return { potrebno, brezKolicine, brezRecepta, sestavineBrezKolicine: [...sestavineBrezKolicine] };
}

/** Naročilo: potrebno (in poraba do tedna) minus zaloga, zaokroženo navzgor na pakiranje (če je vpisano). */
export function narociloSurovin(
  potrebno: readonly Potrebno[],
  zaloga: Readonly<Record<string, number>>,
  pakiranja: ReadonlyMap<string, number | null>,
  prej: Readonly<Record<string, number>> = {},
): VrsticaNarocila[] {
  return potrebno.map((v) => {
    const imamo = v.surovinaId ? (zaloga[v.surovinaId] ?? 0) : 0;
    const doTedna = r3(prej[v.kljuc] ?? 0);
    const manjka = r3(Math.max(0, v.kolicina + doTedna - imamo));
    const pak = v.surovinaId ? (pakiranja.get(v.surovinaId) ?? null) : null;
    const pakiranj = pak && manjka > 0 ? Math.ceil(manjka / pak - 1e-9) : pak ? 0 : null;
    return { ...v, zaloga: imamo, prej: doTedna, manjka, pakiranje: pak, pakiranj, naroci: pak ? r3(pakiranj! * pak) : manjka };
  });
}

/** Prstni odtis plana tedna (brez hasha): če se spremeni, potrjeni seznam ni več veljaven. */
export function kanonicniPlan(
  naloge: readonly (NalogaZaSeznam & { verzija: number | null })[],
): string {
  return [...naloge]
    .map((n) => `${n.id}|${n.datum}|${n.receptId ?? ""}|${n.verzija ?? ""}|${n.narocilo ? JSON.stringify(n.narocilo) : ""}`)
    .sort()
    .join("\n");
}

const stevilo = (n: number, d = 2) => new Intl.NumberFormat("sl-SI", { maximumFractionDigits: d }).format(n);

/** Količina za izpis: gramov od 1000 naprej v kg. */
export function izpisKolicine(kolicina: number, enota: "g" | "kos"): string {
  if (enota === "kos") return `${stevilo(kolicina, 0)} kos`;
  return kolicina >= 1000 ? `${stevilo(kolicina / 1000)} kg` : `${stevilo(kolicina, 0)} g`;
}

/** Besedilo seznama za naročilo: izbrane surovine s celotno količino »Potrebno« (in pakiranjem). */
export function besediloSeznamaNarocila(vrstice: readonly VrsticaNarocila[], naslov: string, brezKolicine: readonly string[] = []): string {
  const deli = vrstice.map((v) => {
    const pak = v.pakiranje && v.pakiranj ? ` (${v.pakiranj} × ${izpisKolicine(v.pakiranje, v.enota)})` : "";
    return `- ${v.ime}: ${izpisKolicine(v.kolicina, v.enota)}${pak}`;
  });
  const opozorilo = brezKolicine.length ? ["", `Brez količine (nepopolno): ${brezKolicine.join(", ")}`] : [];
  return [naslov, ...deli, ...opozorilo].join("\n");
}

/** Besedilo za kopiranje ali deljenje (samo to, kar je treba naročiti). */
export function besediloNarocila(vrstice: readonly VrsticaNarocila[], naslov: string, brezKolicine: readonly string[] = []): string {
  const potrebne = vrstice.filter((v) => v.naroci > 0);
  const deli = potrebne.map((v) => {
    const pak = v.pakiranje && v.pakiranj ? ` (${v.pakiranj} × ${izpisKolicine(v.pakiranje, v.enota)})` : "";
    return `- ${v.ime}: ${izpisKolicine(v.naroci, v.enota)}${pak}`;
  });
  const opozorilo = brezKolicine.length ? ["", `Brez količine (nepopolno): ${brezKolicine.join(", ")}`] : [];
  return [naslov, ...deli, ...opozorilo].join("\n");
}
