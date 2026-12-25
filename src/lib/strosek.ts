// Strošek izdelka (Dopolnilo 2): čista logika brez baze, deluje na strežniku in v brskalniku.
// Cene so v evrih na osnovno enoto surovine (g ali kos); glej CenaSurovine.

import type { Nastavitve, ReceptVsebina } from "./podatki/tipi";
import type { Preracun } from "./preracun";

/** Cena na osnovno enoto (g ali kos) po id-ju surovine; manjkajoče = cena ni vnesena. */
export type CeneMapa = ReadonlyMap<string, number>;

export interface VrsticaStroska {
  ime: string;
  kolicina: number; // g ali kos
  enota: "g" | "kos";
  cena: number | null; // € na enoto, null = ni cene
  znesek: number; // € (0, če cene ni)
}

export interface StrosekEmbalaze {
  kljuc: string;
  ime: string;
  kupec: string;
  vsebinaG: number;
  kosi: number;
  materialNaKos: number; // € materiala na 1 enoto embalaže
  naKos: number; // € celotnega stroška izdelka na 1 enoto embalaže (vsebina + material + režija)
}

export interface Strosek {
  surovine: number;
  embalaza: number; // embalaža in nalepke
  delo: number;
  odpis: number;
  rezija: number;
  skupaj: number;
  skupajG: number;
  naKg: number | null;
  naEnoto: StrosekEmbalaze[];
  vrstice: { surovine: VrsticaStroska[]; embalaza: VrsticaStroska[] };
  /** Imena surovin/materiala brez cene: strošek je v tem primeru nepopoln. */
  manjka: string[];
  /** Odpisi, ki jih ni bilo mogoče ovrednotiti (ni ujemanja s surovino ali izdelkom). */
  neovrednotenOdpis: string[];
  nepopoln: boolean;
}

export interface VhodStroska {
  recept: ReceptVsebina;
  preracun: Preracun;
  cene: CeneMapa;
  nastavitve: Nastavitve;
  imenaSurovin: ReadonlyMap<string, { ime: string; enota: "g" | "kos" }>;
  /** Delo v osebo-minutah: pri planiranem standard, pri dejanskem dejanski čas. */
  delovniMin: number;
  /** Za del izvedbe ni standardnega časa: strošek dela je nepopoln. */
  brezCasa?: boolean;
  /** Vrednost odpisa v tej izvedbi (€); pri planiranem 0. */
  odpisEur?: number;
  neovrednotenOdpis?: string[];
  /** Dejanski izplen v g (pri dejanskem stroških): podlaga za strošek na kg in na enoto. */
  izplenG?: number;
}

const zaokrozi = (n: number) => Math.round(n * 10000) / 10000;

/**
 * Strošek za izbrano količino. Režija je pribitek v % na surovine, embalažo in delo
 * (odpis se ne obremeni z režijo). Pri embalaži je material (npr. omačnica + nalepka)
 * pomnožen s številom kosov; embalaža brez vpisanega materiala dobi pavšal iz nastavitev. Manjkajoča cena se ne šteje kot 0 € tiho: surovina pride
 * na seznam »manjka« in strošek je označen kot nepopoln.
 */
export function izracunajStrosek(v: VhodStroska): Strosek {
  const { recept, preracun: p, cene, nastavitve, imenaSurovin } = v;
  const manjka = new Set<string>(v.brezCasa ? ["standardni čas"] : []);
  const imeS = (id: string, rezerva: string) => imenaSurovin.get(id)?.ime ?? rezerva;
  const cenaZa = (id: string | null, ime: string) => {
    const c = id ? cene.get(id) : undefined;
    if (c === undefined) manjka.add(ime);
    return c ?? null;
  };

  const surovine: VrsticaStroska[] = recept.sestavine.map((s, i) => {
    const kolicina = p.sestavine[i]?.g ?? 0;
    const ime = imeS(s.surovinaId ?? "", s.ime);
    const cena = cenaZa(s.surovinaId ?? null, ime);
    if (!(s.kolicinaG > 0)) manjka.add(ime); // manjkajoča količina ni 0, strošek je nepopoln
    return { ime, kolicina, enota: s.enota ?? "g", cena, znesek: cena === null ? 0 : kolicina * cena };
  });

  const pavsal = Math.max(0, nastavitve.embalazaPavsalEur ?? 0);
  const material = (e: ReceptVsebina["embalaza"][number]) => {
    if (!e.material?.length && pavsal > 0) {
      const kolicina = 1 / (e.kosov || 1); // pakiranje je vrečka, brez nje kos
      return [{ ime: "Pavšal", kolicina, enota: "kos" as const, cena: pavsal, znesek: kolicina * pavsal }];
    }
    return (e.material ?? []).map((m) => {
      const ime = imeS(m.surovinaId, m.surovinaId);
      const cena = cenaZa(m.surovinaId, ime);
      return { ime, kolicina: m.kolicina, enota: "kos" as const, cena, znesek: cena === null ? 0 : m.kolicina * cena };
    });
  };

  const embalazaVrstice: VrsticaStroska[] = [];
  const materialNaKos = new Map<string, number>();
  for (const e of recept.embalaza) {
    const kosi = p.embalaza.find((x) => x.kljuc === e.kljuc)?.kosi ?? 0;
    const naKos = material(e);
    materialNaKos.set(e.kljuc, naKos.reduce((a, m) => a + m.znesek, 0));
    for (const m of naKos) {
      embalazaVrstice.push({ ...m, ime: `${m.ime} (${e.ime})`, kolicina: m.kolicina * kosi, znesek: m.znesek * kosi });
    }
  }

  const sum = (a: VrsticaStroska[]) => a.reduce((x, y) => x + y.znesek, 0);
  const surovineEur = sum(surovine);
  const embalazaEur = sum(embalazaVrstice);
  const deloEur = (Math.max(0, v.delovniMin) / 60) * Math.max(0, nastavitve.urnaPostavkaEur);
  const rezijaPct = Math.max(0, nastavitve.rezijaPct) / 100;
  const rezija = (surovineEur + embalazaEur + deloEur) * rezijaPct;
  const odpis = Math.max(0, v.odpisEur ?? 0);
  const skupaj = surovineEur + embalazaEur + deloEur + rezija + odpis;
  const skupajG = v.izplenG !== undefined ? v.izplenG : p.skupajG;

  // Na enoto embalaže: delež surovin in dela po teži + material (z režijo) + delež odpisa po teži.
  const naEnoto = p.embalaza.map((e) => {
    const mat = materialNaKos.get(e.kljuc) ?? 0;
    const osnova = skupajG > 0 ? ((surovineEur + deloEur) / skupajG) * e.vsebinaG : 0;
    const odpisDelez = skupajG > 0 ? (odpis / skupajG) * e.vsebinaG : 0;
    return {
      kljuc: e.kljuc,
      ime: e.ime,
      kupec: e.kupec,
      vsebinaG: e.vsebinaG,
      kosi: e.kosi,
      materialNaKos: zaokrozi(mat),
      naKos: zaokrozi((osnova + mat) * (1 + rezijaPct) + odpisDelez),
    };
  });

  return {
    surovine: zaokrozi(surovineEur),
    embalaza: zaokrozi(embalazaEur),
    delo: zaokrozi(deloEur),
    odpis: zaokrozi(odpis),
    rezija: zaokrozi(rezija),
    skupaj: zaokrozi(skupaj),
    skupajG,
    naKg: skupajG > 0 ? zaokrozi(skupaj / (skupajG / 1000)) : null,
    naEnoto,
    vrstice: { surovine, embalaza: embalazaVrstice },
    manjka: [...manjka],
    neovrednotenOdpis: v.neovrednotenOdpis ?? [],
    nepopoln: manjka.size > 0 || (v.neovrednotenOdpis?.length ?? 0) > 0,
  };
}

// --- Dejanski strošek izvedbe ------------------------------------------------

export interface OdpisZaStrosek {
  ime: string; // kar je vpisano pri odpisu
  vrsta?: "surovina" | "izdelek" | "drugo" | null;
  surovinaId?: string | null;
  kolicina: number;
  enota: "g" | "kos";
}

const kljucIme = (s: string) => s.trim().toLocaleLowerCase("sl");

/**
 * Vrednost odpisov v izvedbi. Odpis surovine/embalaže (povezava na šifrant, pri starih vpisih ime; enaka enota)
 * = količina × cena. Odpis izdelka iz te izvedbe (po imenu recepta, v g) = količina × strošek
 * izdelka na gram (brez odpisa). Vse drugo (tudi vpis pod »drugo«) je neovrednoteno in se izpiše posebej.
 */
export function vrednostOdpisov(
  odpisi: OdpisZaStrosek[],
  imenaSurovin: ReadonlyMap<string, { ime: string; enota: "g" | "kos" }>,
  cene: CeneMapa,
  imeRecepta: string,
  strosekIzdelkaNaG: number,
): { eur: number; neovrednoteni: string[] } {
  const poImenu = new Map<string, { id: string; enota: "g" | "kos" }>();
  for (const [id, s] of imenaSurovin) poImenu.set(kljucIme(s.ime), { id, enota: s.enota });
  let eur = 0;
  const neovrednoteni: string[] = [];
  for (const o of odpisi) {
    const s = o.surovinaId ? imenaSurovin.get(o.surovinaId) : undefined;
    // »drugo« in izdelek se ne iščeta med surovinami
    const su = s ? { id: o.surovinaId!, enota: s.enota } : !o.vrsta ? poImenu.get(kljucIme(o.ime)) : undefined;
    const cena = su ? cene.get(su.id) : undefined;
    if (su && cena !== undefined && su.enota === o.enota) eur += o.kolicina * cena;
    else if (!su && o.vrsta !== "drugo" && kljucIme(o.ime) === kljucIme(imeRecepta) && o.enota === "g") eur += o.kolicina * strosekIzdelkaNaG;
    else neovrednoteni.push(`${o.ime} (${o.kolicina} ${o.enota})`);
  }
  return { eur, neovrednoteni };
}

export interface VhodDejanskega {
  recept: ReceptVsebina;
  /** Preračun za naročeno količino (iz izvedbe): koliko surovin je bilo porabljenih. */
  preracun: Preracun;
  /** Dejanski izplen po embalaži (kosi) in v g. */
  izplenKosi: Record<string, number> | null;
  izplenG: number | null;
  /** Dejanski čas dela v osebo-minutah (brez pavz in čakanja). */
  delovniMin: number;
  odpisi: OdpisZaStrosek[];
  cene: CeneMapa;
  nastavitve: Nastavitve;
  imenaSurovin: VhodStroska["imenaSurovin"];
}

/**
 * Dejanski strošek: surovine po naročeni količini, embalaža po dejansko napolnjenih kosih,
 * delo po dejanskem času, odpis ovrednoten po cenah, režija; na kg in na enoto po dejanskem izplenu.
 */
export function izracunajDejanskiStrosek(v: VhodDejanskega): Strosek {
  const kosi = v.izplenKosi ?? {};
  const dejanski: Preracun = {
    ...v.preracun,
    embalaza: v.preracun.embalaza.map((e) => ({ ...e, kosi: Math.max(0, Math.floor(kosi[e.kljuc] ?? 0)) })),
  };
  const izplenG = v.izplenG ?? dejanski.embalaza.reduce((a, e) => a + e.kosi * e.vsebinaG, 0);
  const skupno = (odpisEur: number, neovrednoten: string[]) =>
    izracunajStrosek({
      recept: v.recept,
      preracun: dejanski,
      cene: v.cene,
      nastavitve: v.nastavitve,
      imenaSurovin: v.imenaSurovin,
      delovniMin: v.delovniMin,
      odpisEur,
      neovrednotenOdpis: neovrednoten,
      izplenG,
    });
  // Strošek izdelka na gram brez odpisa (po naročeni količini) za ovrednotenje odpisa izdelka.
  const brezOdpisa = skupno(0, []);
  const naGram = v.preracun.skupajG > 0 ? brezOdpisa.skupaj / v.preracun.skupajG : 0;
  const { eur, neovrednoteni } = vrednostOdpisov(v.odpisi, v.imenaSurovin, v.cene, v.recept.ime, naGram);
  return skupno(eur, neovrednoteni);
}
