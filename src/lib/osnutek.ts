// Osnutek plana (Dopolnilo 3 H): razporeditev nalog po dnevih in osebah. Čista logika brez baze.

import { danVTednu, dodajDni } from "./datum";
import { zasedenost, type NalogaZaOpremo } from "./oprema";
import { standardIzvedbe } from "./standard";
import type { Faza, Korak, NarociloKolicine, Oprema, ReceptVsebina } from "./podatki/tipi";

/** Minute dela oseb (osebo-minute) po skupnem standardu, s pavšalom za čiščenje. */
export function minuteNaloge(r: ReceptVsebina, narocilo: NarociloKolicine | null, oprema: readonly Oprema[] = [], ciscenjeMin = 0): number {
  return standardIzvedbe(r, narocilo, oprema, ciscenjeMin).osebaMin;
}

/**
 * Kateri dan (1, 2, 3 …) je na vrsti posamezen korak. Korak z oznako »nadaljuje se naslednji dan« (`cakanjeDlje`)
 * konča dan. Kar lahko teče vzporedno z njim in ga ne potrebuje, ostane isti dan.
 */
export function dneviKorakov(koraki: readonly Korak[]): number[] {
  const dan = koraki.map(() => 1);
  let ostali = koraki.map((_, i) => i);
  for (let d = 2; ; d++) {
    const m = ostali.findIndex((i) => koraki[i].cakanjeDlje);
    if (m < 0) return dan;
    const meja = koraki[ostali[m]];
    const pozneje: number[] = [];
    for (const i of ostali.slice(m + 1)) {
      const k = koraki[i];
      const vzporedno = meja.vzporedno?.includes(k.kljuc ?? "") || k.vzporedno?.includes(meja.kljuc ?? "");
      const caka = k.predTem?.some((x) => x === meja.kljuc || pozneje.some((p) => koraki[p].kljuc === x));
      if (!vzporedno || caka) pozneje.push(i);
    }
    if (!pozneje.length) return dan;
    for (const i of pozneje) dan[i] = d;
    ostali = pozneje;
  }
}

/** Večdnevni recept razdeli po dnevih. null = recept se naredi v enem dnevu. */
export function deliRecept(r: ReceptVsebina): ReceptVsebina[] | null {
  const dan = dneviKorakov(r.koraki);
  const dni = Math.max(1, ...dan);
  if (dni === 1) return null;
  const aktivni = (koraki: ReceptVsebina["koraki"]) => koraki.filter((k) => k.tip !== "cakanje");
  const vsi = aktivni(r.koraki);
  const poKorakih = vsi.length > 0 && vsi.every((k) => k.stdCasMin);
  const del = (koraki: ReceptVsebina["koraki"]): ReceptVsebina => {
    // brez časov po korakih se standardni čas recepta razdeli po številu aktivnih korakov
    const delez = vsi.length ? aktivni(koraki).length / vsi.length : 0;
    // čas faze brez korakov (npr. priprava) se vedno razdeli, sicer bi se pri delitvi izgubil
    const f = (faza: Faza) => (poKorakih && vsi.some((k) => k.faza === faza) ? 0 : delez);
    return {
      ...r,
      koraki: poKorakih ? koraki : koraki.map((k) => ({ ...k, stdCasMin: null })),
      stdCasPripravaMin: r.stdCasPripravaMin * f("priprava"),
      stdCasDeloMin: r.stdCasDeloMin * f("delo"),
      stdCasPospravljanjeMin: r.stdCasPospravljanjeMin * f("pospravljanje"),
    };
  };
  return Array.from({ length: dni }, (_, d) => del(r.koraki.filter((_, i) => dan[i] === d + 1)));
}

/** Naslednji delovni dan; zaprti dnevi (koledar zaprtij) niso delovni. Brez delovnega dne v mesecu: dan po datumu. */
export function naslednjiDelovniDan(datum: string, delovniDnevi: readonly number[], zaprti: ReadonlySet<string> = new Set()): string {
  let d = dodajDni(datum, 1);
  for (let i = 0; i < 31 && (!delovniDnevi.includes(danVTednu(d)) || zaprti.has(d)); i++) d = dodajDni(d, 1);
  return d;
}

/** Datumi vseh dni recepta: prvi je dan naloge, vsak naslednji je naslednji delovni dan. */
export function datumiRecepta(
  datum: string,
  r: ReceptVsebina | null | undefined,
  delovniDnevi: readonly number[],
  zaprti?: ReadonlySet<string>,
): string[] {
  const datumi = [datum];
  for (let i = Math.max(1, ...dneviKorakov(r?.koraki ?? [])); i > 1; i--) datumi.push(naslednjiDelovniDan(datumi.at(-1)!, delovniDnevi, zaprti));
  return datumi;
}

/** Recepte, ki se delijo, doda še kot dele po dnevih: "id#1", "id#2" … */
export function zDeli(recepti: ReadonlyMap<string, ReceptVsebina>): Map<string, ReceptVsebina> {
  const m = new Map(recepti);
  for (const [id, r] of recepti) {
    deliRecept(r)?.forEach((del, i) => m.set(`${id}#${i + 1}`, del));
  }
  return m;
}

/** Naloga po dnevih: večdnevna da en kos na dan (`danRecepta` od drugega dne naprej), druga enega. Končana se ne deli. */
export function poDnevih<T extends NalogaZaOpremo & { status?: string }>(
  n: T,
  recepti: ReadonlyMap<string, ReceptVsebina>,
  delovniDnevi: readonly number[],
  zaprti?: ReadonlySet<string>,
): (T & { danRecepta?: number })[] {
  if (n.status === "koncano" || !n.receptId || !recepti.has(`${n.receptId}#2`)) return [n];
  return datumiRecepta(n.datum, recepti.get(n.receptId), delovniDnevi, zaprti).map((datum, i) => ({
    ...n,
    receptId: `${n.receptId}#${i + 1}`,
    datum,
    ...(i ? { danRecepta: i + 1 } : {}),
  }));
}

export interface Opravilo {
  datum: string;
  min: number;
  osebe: string[]; // več = delo se v pregledu razdeli; prazno = brez osebe
}

/** Minute po ključu "datum|oseba"; brez osebe je "datum|". */
export function obremenitev(opravila: readonly Opravilo[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const o of opravila) {
    const osebe = o.osebe.length ? o.osebe : [""];
    for (const id of osebe) m.set(`${o.datum}|${id}`, (m.get(`${o.datum}|${id}`) ?? 0) + o.min / osebe.length);
  }
  return m;
}

export interface ZaRazporeditev {
  receptId: string;
  narocilo: NarociloKolicine | null;
  datum?: string; // vnaprej določen dan (rezervni termin cikla)
  dovoljeni?: string[]; // okno izdelave: dan se izbere samo med temi (sicer med vsemi dnevi osnutka)
  nujno: boolean;
  rok: string | null; // najzgodnejši rok serije na zalogi
}

export interface Okolje {
  dnevi: readonly string[];
  recepti: ReadonlyMap<string, ReceptVsebina>;
  oprema: readonly Oprema[];
  obstojece: readonly Opravilo[];
  obstojeceNaloge: readonly NalogaZaOpremo[];
  maxMin: number;
  ciscenjeMin?: number; // pavšal za čiščenje na nalogo z receptom
  delovniDnevi?: readonly number[]; // brez = pon–pet
  zaprti?: ReadonlySet<string>; // zaprti dnevi iz koledarja
  /** Kdo lahko ta dan dela nalogo tega recepta. */
  kandidati: (receptId: string, datum: string) => string[];
}

/**
 * Nujne in tiste s prejšnjim rokom najprej. Vsaka gre na prvi dan, ko ima kdo prostor in stroji niso
 * prezasedeni (najmanj zasedena oseba); če takega dne ni, na najmanj zasedenega (v pregledu rdeče).
 */
export function razporedi<T extends ZaRazporeditev>(novi: readonly T[], o: Okolje): (T & { datum: string; osebaId: string | null })[] {
  const delovni = o.delovniDnevi ?? [1, 2, 3, 4, 5];
  const recepti = zDeli(o.recepti);
  const opravila = [...o.obstojece];
  const naloge = [...o.obstojeceNaloge];
  const vrsta = [...novi].sort((a, b) => Number(b.nujno) - Number(a.nujno) || (a.rok ?? "9999").localeCompare(b.rok ?? "9999"));
  return vrsta.map((n) => {
    const r = recepti.get(n.receptId)!;
    const od = r.najzgodnejeDan ?? 1;
    const zbir = n.dovoljeni?.length ? o.dnevi.filter((d) => n.dovoljeni!.includes(d)) : o.dnevi;
    const primerni = zbir.filter((d) => danVTednu(d) >= od);
    let dnevi = n.datum ? [n.datum] : primerni.length ? primerni : zbir;
    const kosi = (datum: string) => poDnevih({ datum, receptId: n.receptId, narocilo: n.narocilo }, recepti, delovni, o.zaprti);
    // večdnevni recept raje začne tako, da so vsi dnevi v tem tednu
    const oba = dnevi.filter((d) => kosi(d).every((k) => o.dnevi.includes(k.datum)));
    if (!n.datum && oba.length) dnevi = oba;
    const stroji = new Set(r.koraki.map((k) => k.opremaId).filter(Boolean));
    const strojiProsti = (datum: string, dodatni: NalogaZaOpremo[]) =>
      !zasedenost([...naloge.filter((x) => x.datum === datum), ...dodatni.filter((k) => k.datum === datum)], recepti, o.oprema)
        .some((z) => stroji.has(z.opremaId) && z.minute > z.naVoljoMin);
    const minute = (k: NalogaZaOpremo) => minuteNaloge(recepti.get(k.receptId!)!, k.narocilo, o.oprema, o.ciscenjeMin);
    const zdaj = obremenitev(opravila);
    const moznosti = dnevi.flatMap((datum) => {
      const deli = kosi(datum);
      const prosti = deli.every((k) => strojiProsti(k.datum, deli));
      return o.kandidati(n.receptId, datum)
        .map((id) => ({
          datum,
          id,
          ze: zdaj.get(`${datum}|${id}`) ?? 0,
          prosti,
          gre: deli.every((k) => (zdaj.get(`${k.datum}|${id}`) ?? 0) + minute(k) <= o.maxMin),
        }))
        .sort((a, b) => a.ze - b.ze);
    });
    // nujne in vnaprej določene gredo na prvi primeren dan, ostale na najmanj zaseden dan (enakomeren teden)
    const dan = (datum: string) => [...zdaj].reduce((s, [k, v]) => (k.startsWith(`${datum}|`) ? s + v : s), 0);
    const ugodne = moznosti.filter((m) => m.prosti && m.gre);
    if (!n.nujno && !n.datum) ugodne.sort((a, b) => dan(a.datum) - dan(b.datum)); // stabilno: izenačeni ostanejo po vrsti dni
    const izbira = ugodne[0] ?? [...moznosti].sort((a, b) => Number(b.prosti) - Number(a.prosti) || a.ze - b.ze)[0];
    const datum = izbira?.datum ?? dnevi[0];
    const osebaId = izbira?.id ?? null;
    for (const k of kosi(datum)) {
      opravila.push({ datum: k.datum, min: minute(k), osebe: osebaId ? [osebaId] : [] });
      naloge.push(k);
    }
    return { ...n, datum, osebaId };
  });
}

/** Ključ skupine receptov: obrezano, brez razlike v velikosti črk; prazno = brez skupine. */
export function kljucSkupine(s: string | null | undefined): string | null {
  return s?.trim().toLowerCase() || null;
}

export interface Sprozilec {
  receptId: string;
  datum: string;
  osebaId: string | null;
}

export interface VhodSkupin<T> {
  skupine: ReadonlyMap<string, string>; // receptId → ključ skupine (samo aktivni recepti s skupino)
  obstojece: readonly Sprozilec[]; // nedokončane naloge plana (sprožilci, ki jih v osnutku ni)
  vPlanu: ReadonlySet<string | null>; // recepti, ki so ta teden že v planu
  ciklicni: ReadonlySet<string | null>;
  dnevi: readonly string[];
  meja: number; // dni zaloge, pod katerimi se recept s porabo doda
  /** Dni zaloge zjutraj na dan (null = recept nima vpisane porabe); `naloge` so trenutne naloge osnutka. */
  dniZaloge: (receptId: string, datum: string, naloge: readonly T[]) => number | null;
  /** Nova naloga recepta s porabo na dan (količino izračuna `koncajOkna`). */
  nova: (receptId: string, datum: string, osebaId: string | null) => T;
}

/**
 * Samodejni plan: ko je na dan izdelava recepta iz skupine, se istega dne naredijo tudi drugi recepti skupine,
 * ki so pod mejo zaloge (s porabo) ali pod ciljno zalogo (brez porabe: osnutek jih že ima, a pozneje, zato se premaknejo).
 * Dodane/premaknjene naloge so v seznamu takoj za sprožilno nalogo (pri obstoječem sprožilcu na koncu) in imajo osebo sprožilca.
 */
export function dodajSkupine<T extends { receptId: string; datum: string; osebaId: string | null }>(
  naloge: readonly T[],
  v: VhodSkupin<T>,
): T[] {
  const res = [...naloge];
  const sprozilci = [
    ...naloge.map((n) => ({ receptId: n.receptId, datum: n.datum, osebaId: n.osebaId, naloga: n as T | null })),
    ...v.obstojece.filter((o) => v.dnevi.includes(o.datum)).map((o) => ({ ...o, naloga: null as T | null })),
  ]
    .filter((s) => v.skupine.has(s.receptId))
    .sort((a, b) => a.datum.localeCompare(b.datum));
  // shortcut: recept se v skupino doda največ enkrat na osnutek (dobi ga najzgodnejši sprožilec), ker bi ga sicer ob vsakem sprožilcu podvajali; ko bo treba, dodaj omejitev na en dan
  const uporabljeni = new Set<string>();
  for (const s of sprozilci) {
    if (uporabljeni.has(s.receptId)) continue; // recept je bil sam dodan ali premaknjen
    let dodanih = 0;
    for (const [id, k] of v.skupine) {
      if (k !== v.skupine.get(s.receptId) || id === s.receptId || uporabljeni.has(id) || v.vPlanu.has(id) || v.ciklicni.has(id)) continue;
      const njegove = res.filter((n) => n.receptId === id);
      if (njegove.some((n) => n.datum === s.datum)) continue;
      const dni = v.dniZaloge(id, s.datum, res);
      let kos: T;
      if (dni !== null) {
        if (!(dni < v.meja)) continue;
        kos = v.nova(id, s.datum, s.osebaId);
      } else {
        // brez porabe: premakne se samo, če je njegova prva naloga pozneje (sicer je že na vrsti prej)
        const prvi = njegove.reduce<T | null>((a, n) => (!a || n.datum < a.datum ? n : a), null);
        if (!prvi || prvi.datum < s.datum) continue;
        res.splice(res.indexOf(prvi), 1);
        kos = { ...prvi, datum: s.datum, osebaId: s.osebaId };
      }
      // oseba sprožilca ostane, tudi če za ta recept ta dan ni med kdoLahko: admin jo lahko spremeni
      res.splice(s.naloga ? res.indexOf(s.naloga) + 1 + dodanih : res.length, 0, kos);
      dodanih++;
      uporabljeni.add(id);
    }
  }
  return res;
}

export interface KosZaCas {
  datum: string;
  osebaId: string | null;
  receptId: string | null;
  narocilo: NarociloKolicine | null;
}

/**
 * Minute dela (osebo-minute) po kosih; kosi istega dne, iste osebe in iste skupine so skupina:
 * priprava (najdaljša) šteje samo na prvem kosu, čiščenje (pavšal) samo na zadnjem, vmes samo delo.
 * Deli večdnevnih receptov ("id#1") in recepti brez skupine ostanejo nespremenjeni.
 */
export function minuteSkupin(
  kosi: readonly KosZaCas[],
  recepti: ReadonlyMap<string, ReceptVsebina>,
  skupine: ReadonlyMap<string, string>,
  oprema: readonly Oprema[] = [],
  ciscenjeMin = 0,
): number[] {
  const st = kosi.map((k) => {
    const r = k.receptId ? recepti.get(k.receptId) : undefined;
    return r ? standardIzvedbe(r, k.narocilo, oprema, ciscenjeMin) : null;
  });
  const min = st.map((s) => s?.osebaMin ?? 0);
  const poSkupinah = new Map<string, number[]>();
  kosi.forEach((k, i) => {
    const s = k.receptId && !k.receptId.includes("#") && st[i] ? skupine.get(k.receptId) : undefined;
    if (s) poSkupinah.set(`${k.datum}|${k.osebaId ?? ""}|${s}`, [...(poSkupinah.get(`${k.datum}|${k.osebaId ?? ""}|${s}`) ?? []), i]);
  });
  for (const idx of poSkupinah.values()) {
    // shortcut: priprava in pospravljanje se odštejeta po uri, ne po osebah (minOseb); ko bo treba, računaj osebo-minute po korakih
    const prip = idx.map((i) => st[i]!.faze.priprava ?? 0);
    const pos = idx.map((i) => st[i]!.faze.pospravljanje ?? 0);
    idx.forEach((i, j) => {
      min[i] += (j === 0 ? Math.max(...prip) : 0) - prip[j] + (j === idx.length - 1 ? Math.max(...pos) : 0) - pos[j];
    });
  }
  return min;
}
