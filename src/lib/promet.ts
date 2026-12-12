// Promet (Dopolnilo 2, točka 5): narejeno (iz zaključenih izvedb) in izdano (po kupcih).
// Čista logika brez baze. Prihodek = izdana količina × cena, ki je veljala na dan izdaje;
// marža = prihodek − dejanski strošek serij, iz katerih je izdaja (FIFO). Enote brez
// cene ali stroška se ne štejejo v prihodek/maržo, ampak so posebej označene (nikoli tiho 0).

import type { CenikVnos } from "./podatki/tipi";
import { veljavnaCena } from "./ceniki";
import { zacetekTedna } from "./datum";
import type { StrosekIzdaje } from "./zaloga";

export type Obdobje = "teden" | "mesec" | "leto";
export type Razvrstitev = "ime" | "kolicina" | "promet" | "marza";

export const OBDOBJA: Obdobje[] = ["teden", "mesec", "leto"];
export const RAZVRSTITVE: Razvrstitev[] = ["promet", "marza", "kolicina", "ime"];

/** Ključ obdobja: teden = ponedeljek tega tedna, mesec = YYYY-MM, leto = YYYY. */
export function kljucObdobja(datum: string, obdobje: Obdobje): string {
  return obdobje === "teden" ? zacetekTedna(datum) : obdobje === "mesec" ? datum.slice(0, 7) : datum.slice(0, 4);
}

export interface Narejeno {
  datum: string;
  receptId: string;
  kosi: Record<string, number>; // po ključu embalaže
  g: number | null;
}

export interface Izdano {
  id: string;
  datum: string;
  kupecId: string;
  receptId: string;
  embalazaKljuc: string;
  kolicina: number; // negativna = storno
}

export interface VrsticaIzdaje extends Izdano {
  cena: number | null;
  prihodek: number | null;
  strosek: number | null;
  marza: number | null;
  enotBrezStroska: number;
  enotNepopolnih: number;
}

export interface Vsota {
  izdano: number;
  prihodek: number;
  marza: number;
  /** Enot, za katere ni bilo cene ali stroška (niso v prihodku/marži). */
  brezCene: number;
  brezStroska: number;
  /** Enot v marži, pri katerih strošek serije ni popoln (manjka kakšna cena). */
  nepopolno: number;
}

const prazna = (): Vsota => ({ izdano: 0, prihodek: 0, marza: 0, brezCene: 0, brezStroska: 0, nepopolno: 0 });
const r2 = (n: number) => Math.round(n * 100) / 100;

function dodaj(v: Vsota, i: VrsticaIzdaje) {
  v.izdano += i.kolicina;
  if (i.prihodek === null) v.brezCene += i.kolicina;
  else v.prihodek += i.prihodek;
  if (i.prihodek !== null) {
    v.brezStroska += i.enotBrezStroska;
    v.nepopolno += i.enotNepopolnih;
  }
  v.marza += i.marza ?? 0;
}

const zaokrozi = <T extends Vsota>(v: T): T => ({ ...v, prihodek: r2(v.prihodek), marza: r2(v.marza) });

/** Vsaka izdaja z ceno, prihodkom, stroškom in maržo. */
export function vrsticeIzdaj(
  izdaje: readonly Izdano[],
  cenik: readonly CenikVnos[],
  stroski: ReadonlyMap<string, StrosekIzdaje>,
): VrsticaIzdaje[] {
  return izdaje.map((i) => {
    const c = veljavnaCena(cenik, i.kupecId, i.receptId, i.embalazaKljuc, i.datum);
    const s = stroski.get(i.id);
    const brez = s ? s.brez : i.kolicina;
    const znanih = i.kolicina - brez;
    const prihodek = c ? c.cenaEur * i.kolicina : null;
    const strosek = znanih !== 0 ? s!.znesek : null;
    return {
      ...i,
      cena: c?.cenaEur ?? null,
      prihodek,
      strosek,
      marza: c && strosek !== null ? c.cenaEur * znanih - strosek : null,
      enotBrezStroska: brez,
      enotNepopolnih: s?.nepopolno ?? 0,
    };
  });
}

export interface VrsticaObdobja extends Vsota {
  obdobje: string;
  narejenoKg: number;
}
export interface VrsticaIzdelka extends Vsota {
  receptId: string;
  embalazaKljuc: string;
  narejeno: number; // enot embalaže
}
export interface VrsticaKupca extends Vsota {
  kupecId: string;
}

export interface Promet {
  poObdobju: VrsticaObdobja[];
  poIzdelku: VrsticaIzdelka[];
  poKupcu: VrsticaKupca[];
  skupaj: Vsota & { narejenoKg: number };
  izdaje: VrsticaIzdaje[];
}

function uredi<T extends Vsota>(v: T[], razvrsti: Razvrstitev, ime: (x: T) => string): T[] {
  const kljuc = { kolicina: (x: T) => x.izdano, promet: (x: T) => x.prihodek, marza: (x: T) => x.marza, ime: () => 0 }[razvrsti];
  return [...v].sort((a, b) =>
    razvrsti === "ime" ? ime(a).localeCompare(ime(b), "sl") : kljuc(b) - kljuc(a) || ime(a).localeCompare(ime(b), "sl"),
  );
}

export function izracunajPromet(
  narejeno: readonly Narejeno[],
  izdaje: readonly Izdano[],
  cenik: readonly CenikVnos[],
  stroski: ReadonlyMap<string, StrosekIzdaje>,
  obdobje: Obdobje,
  razvrsti: Razvrstitev,
  imeIzdelka: (receptId: string, embalazaKljuc: string) => string,
  imeKupca: (kupecId: string) => string,
): Promet {
  const vrstice = vrsticeIzdaj(izdaje, cenik, stroski);

  const obdobja = new Map<string, VrsticaObdobja>();
  const dobiObdobje = (k: string) => {
    let o = obdobja.get(k);
    if (!o) obdobja.set(k, (o = { obdobje: k, narejenoKg: 0, ...prazna() }));
    return o;
  };
  const izdelki = new Map<string, VrsticaIzdelka>();
  const dobiIzdelek = (receptId: string, embalazaKljuc: string) => {
    const k = `${receptId}|${embalazaKljuc}`;
    let o = izdelki.get(k);
    if (!o) izdelki.set(k, (o = { receptId, embalazaKljuc, narejeno: 0, ...prazna() }));
    return o;
  };
  const kupci = new Map<string, VrsticaKupca>();

  let narejenoKg = 0;
  for (const n of narejeno) {
    const kg = (n.g ?? 0) / 1000;
    dobiObdobje(kljucObdobja(n.datum, obdobje)).narejenoKg += kg;
    narejenoKg += kg;
    for (const [kljuc, kosi] of Object.entries(n.kosi)) if (kosi) dobiIzdelek(n.receptId, kljuc).narejeno += kosi;
  }
  const skupaj = prazna();
  for (const i of vrstice) {
    dodaj(dobiObdobje(kljucObdobja(i.datum, obdobje)), i);
    dodaj(dobiIzdelek(i.receptId, i.embalazaKljuc), i);
    let k = kupci.get(i.kupecId);
    if (!k) kupci.set(i.kupecId, (k = { kupecId: i.kupecId, ...prazna() }));
    dodaj(k, i);
    dodaj(skupaj, i);
  }

  return {
    poObdobju: [...obdobja.values()].map((o) => ({ ...zaokrozi(o), narejenoKg: r2(o.narejenoKg) })).sort((a, b) => a.obdobje.localeCompare(b.obdobje)),
    poIzdelku: uredi([...izdelki.values()].map((o) => ({ ...zaokrozi(o) })), razvrsti, (x) => imeIzdelka(x.receptId, x.embalazaKljuc)),
    poKupcu: uredi([...kupci.values()].map(zaokrozi), razvrsti, (x) => imeKupca(x.kupecId)),
    skupaj: { ...zaokrozi(skupaj), narejenoKg: r2(narejenoKg) },
    izdaje: vrstice,
  };
}
