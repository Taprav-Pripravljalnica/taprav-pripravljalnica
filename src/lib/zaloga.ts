// Zaloga izdelkov (Dopolnilo 3 D): čista logika brez baze.
// Stanje = zadnje štetje + narejeno po njem − izdano po njem. Serije so zaključene
// izvedbe; kar je na zalogi, pripada najnovejšim (najprej se porabi najstarejše).

import { danes, dodajDni } from "./datum";
import type { CiljZaloge, Stetje } from "./podatki/tipi";

export const kljucIzdelka = (receptId: string, embalazaKljuc: string) => `${receptId}|${embalazaKljuc}`;

export interface Proizvodnja {
  cas: number;
  receptId: string;
  kosi: Record<string, number>;
}

export interface IzdajaZaZalogo {
  id: string;
  stornoOd: string | null;
  receptId: string;
  embalazaKljuc: string;
  kolicina: number;
  cas: number;
}

export interface Serija {
  izdelano: string; // YYYY-MM-DD
  izteka: string | null; // null, če recept nima roka uporabe
  kolicina: number; // še na zalogi
}

interface DogodekIzdelka {
  cas: number;
  kljuc: string;
  sprememba?: number;
  steto?: number;
  stornoCas?: number;
  izdaja?: IzdajaZaZalogo;
  strosek?: StrosekSerije | null;
}

/** Štetja, proizvodnja in izdaje v enem časovnem zaporedju. */
function dogodkiZaloge(
  stetja: readonly Stetje[],
  proizvodnja: readonly (Proizvodnja & { strosekNaKos?: Record<string, StrosekSerije> })[],
  izdaje: readonly IzdajaZaZalogo[],
): DogodekIzdelka[] {
  const casIzdaje = new Map(izdaje.map((i) => [i.id, i.cas]));
  const dogodki: DogodekIzdelka[] = [];
  for (const s of stetja)
    for (const v of s.vrstice) dogodki.push({ cas: s.cas, kljuc: kljucIzdelka(v.receptId, v.embalazaKljuc), steto: v.kolicina });
  for (const p of proizvodnja)
    for (const [e, n] of Object.entries(p.kosi))
      dogodki.push({ cas: p.cas, kljuc: kljucIzdelka(p.receptId, e), sprememba: n, strosek: p.strosekNaKos?.[e] ?? null });
  for (const i of izdaje)
    dogodki.push({
      cas: i.cas,
      kljuc: kljucIzdelka(i.receptId, i.embalazaKljuc),
      sprememba: -i.kolicina,
      stornoCas: i.stornoOd ? casIzdaje.get(i.stornoOd) : undefined,
      izdaja: i,
    });
  return dogodki.sort((a, b) => a.cas - b.cas);
}

/** Strošek ene enote iz serije (iz shranjenega posnetka). */
export interface StrosekSerije {
  naKos: number;
  nepopoln: boolean;
}

export interface StrosekIzdaje {
  znesek: number; // € za enote z znanim stroškom
  brez: number; // enote brez stroška (serija brez posnetka ali zaloga brez serije)
  nepopolno: number; // enote iz serije z manjkajočo ceno
}

interface Del {
  n: number;
  strosek: StrosekSerije | null;
}

/**
 * Strošek vsake izdaje (ključ = id) po FIFO. Poraba, ki jo pokaže šele štetje, odvzame
 * najstarejše serije: po štetju zaloga pripada najnovejšim (enako kot v serije()).
 * Storno vrne iste enote na začetek vrste in izniči strošek izdaje.
 */
export function strosekIzdaj(
  stetja: readonly Stetje[],
  proizvodnja: readonly (Proizvodnja & { strosekNaKos?: Record<string, StrosekSerije> })[],
  izdaje: readonly IzdajaZaZalogo[],
): Map<string, StrosekIzdaje> {
  const vrste = new Map<string, { zaloga: Del[]; narejeno: Del[] }>(); // obe od najstarejše
  const presteto = new Map<string, number>();
  const porabljeno = new Map<string, Del[]>();
  const rezultat = new Map<string, StrosekIzdaje>();
  for (const d of dogodkiZaloge(stetja, proizvodnja, izdaje)) {
    let v = vrste.get(d.kljuc);
    if (!v) vrste.set(d.kljuc, (v = { zaloga: [], narejeno: [] }));
    if (d.steto !== undefined) {
      presteto.set(d.kljuc, d.cas);
      v.zaloga = [];
      let ostane = d.steto;
      for (let i = v.narejeno.length - 1; i >= 0 && ostane > 0; i--) {
        const n = Math.min(ostane, v.narejeno[i].n);
        ostane -= n;
        v.zaloga.unshift({ n, strosek: v.narejeno[i].strosek });
      }
      if (ostane > 0) v.zaloga.unshift({ n: ostane, strosek: null });
    } else if (!d.izdaja) {
      const serija = { n: d.sprememba!, strosek: d.strosek ?? null };
      v.narejeno.push(serija);
      v.zaloga.push({ ...serija });
    } else if (d.izdaja.stornoOd) {
      const s = rezultat.get(d.izdaja.stornoOd);
      if (s) rezultat.set(d.izdaja.id, { znesek: -s.znesek, brez: -s.brez, nepopolno: -s.nepopolno });
      // storno izdaje izpred štetja: štetje je že pokazalo pravo stanje
      if (d.stornoCas !== undefined && d.stornoCas <= (presteto.get(d.kljuc) ?? -Infinity)) continue;
      v.zaloga.unshift(...(porabljeno.get(d.izdaja.stornoOd) ?? []).map((x) => ({ ...x })));
    } else {
      const deli: Del[] = [];
      let ostane = d.izdaja.kolicina;
      while (ostane > 0 && v.zaloga.length) {
        const prva = v.zaloga[0];
        const n = Math.min(ostane, prva.n);
        deli.push({ n, strosek: prva.strosek });
        prva.n -= n;
        ostane -= n;
        if (prva.n <= 0) v.zaloga.shift();
      }
      porabljeno.set(d.izdaja.id, deli);
      const s = { znesek: 0, brez: ostane, nepopolno: 0 };
      for (const x of deli) {
        if (!x.strosek) s.brez += x.n;
        else {
          s.znesek += x.n * x.strosek.naKos;
          if (x.strosek.nepopoln) s.nepopolno += x.n;
        }
      }
      rezultat.set(d.izdaja.id, s);
    }
  }
  return rezultat;
}

/** Stanje po izdelku (ključ recept|embalaža). Nikoli pod 0. */
export function zalogaIzdelkov(
  stetja: readonly Stetje[],
  proizvodnja: readonly Proizvodnja[],
  izdaje: readonly IzdajaZaZalogo[],
): Map<string, number> {
  const stanje = new Map<string, number>();
  const presteto = new Map<string, number>();
  for (const d of dogodkiZaloge(stetja, proizvodnja, izdaje)) {
    if (d.steto !== undefined) {
      stanje.set(d.kljuc, d.steto);
      presteto.set(d.kljuc, d.cas);
      continue;
    }
    // Storno izdaje izpred štetja: štetje je že pokazalo pravo stanje.
    if (d.stornoCas !== undefined && d.stornoCas <= (presteto.get(d.kljuc) ?? -Infinity)) continue;
    stanje.set(d.kljuc, Math.max(0, (stanje.get(d.kljuc) ?? 0) + d.sprememba!));
  }
  return stanje;
}

/** Serije z ostankom, najstarejša prva. Stanje nad vsemi izvedbami (začetna zaloga) nima serije. */
export function serije(
  kljuc: string,
  stanje: number,
  proizvodnja: readonly Proizvodnja[],
  rokDni: number | null,
): Serija[] {
  const [receptId, emb] = kljuc.split("|");
  const rezultat: Serija[] = [];
  let ostane = stanje;
  for (const p of proizvodnja.filter((x) => x.receptId === receptId && x.kosi[emb] > 0).sort((a, b) => b.cas - a.cas)) {
    if (ostane <= 0) break;
    const kolicina = Math.min(ostane, p.kosi[emb]);
    ostane -= kolicina;
    const izdelano = danes(new Date(p.cas));
    rezultat.unshift({ izdelano, izteka: rokDni === null ? null : dodajDni(izdelano, rokDni), kolicina });
  }
  return rezultat;
}

/** Serije, na katere je treba opozoriti: pretečene, ali tik pred rokom in brez novejše serije. */
export function zaOpozorilo(s: readonly Serija[], dan: string, dniPrej: number): (Serija & { pretecena: boolean })[] {
  return s.flatMap((x, i) => {
    if (x.izteka === null) return [];
    const pretecena = x.izteka < dan;
    const kmalu = x.izteka <= dodajDni(dan, dniPrej) && i === s.length - 1;
    return pretecena || kmalu ? [{ ...x, pretecena }] : [];
  });
}

/** Povprečne tedenske izdaje zadnjih 4 tednov; samo izdelki, ki se izdajajo vsaj 4 tedne. */
export function povprecjeIzdaj(
  izdaje: readonly { receptId: string; embalazaKljuc: string; kolicina: number; datum: string }[],
  dan: string,
): Map<string, number> {
  const od = dodajDni(dan, -28);
  const stari = new Set(izdaje.filter((i) => i.datum <= od).map((i) => kljucIzdelka(i.receptId, i.embalazaKljuc)));
  return new Map(
    [...stari].map((kljuc) => {
      const vsota = izdaje
        .filter((i) => i.datum > od && i.datum <= dan && kljucIzdelka(i.receptId, i.embalazaKljuc) === kljuc)
        .reduce((v, i) => v + i.kolicina, 0);
      return [kljuc, Math.max(0, Math.round((vsota / 4) * 10) / 10)];
    }),
  );
}

/** Predlog, ko se povprečje izdaj od vpisane porabe razlikuje za več kot 15 %. */
export function predlogCilja(c: CiljZaloge, povprecje: number | undefined) {
  if (!c.poraba || povprecje === undefined) return null;
  const opazno = (od: number) => Math.abs(povprecje - od) > 0.15 * od;
  if (!opazno(c.poraba) || (c.zavrnjenoPovprecje !== null && !opazno(c.zavrnjenoPovprecje))) return null;
  const cilj = Math.round((c.cilj * povprecje) / c.poraba);
  return { poraba: povprecje, cilj, minimum: Math.min(c.minimum, cilj) };
}

/** Največji smiseln cilj: poraba v roku uporabe. null, če ni porabe ali roka. */
export const najvecjiCilj = (tedenska: number | null | undefined, rokDni: number | null) =>
  tedenska == null || rokDni === null ? null : Math.floor((tedenska * rokDni) / 7);

/** Sprememba zaloge surovine: štetje postavi stanje, sicer prejem (+) ali poraba (−). */
export interface DogodekSurovine {
  cas: number;
  surovinaId: string;
  steto?: number;
  sprememba?: number;
}

/** Stanje surovin. Samo tiste, ki so bile kdaj preštete ali prejete; nikoli pod 0. */
export function zalogaSurovin(dogodki: readonly DogodekSurovine[], znane: ReadonlySet<string>): Map<string, number> {
  const stanje = new Map<string, number>();
  for (const d of [...dogodki].sort((a, b) => a.cas - b.cas)) {
    if (!znane.has(d.surovinaId)) continue;
    const novo = d.steto ?? (stanje.get(d.surovinaId) ?? 0) + d.sprememba!;
    stanje.set(d.surovinaId, Math.max(0, Math.round(novo * 1000) / 1000));
  }
  return stanje;
}
