import { enostavno, isci } from "@/lib/iskanje";
import type { ProdajaVrstica, ReceptPovzetek } from "@/lib/podatki/tipi";

// Uvoz prodaje iz Mikrograma (»Prodaja po artiklih«), pretvorjene v CSV:
// ločilo ";", decimalna vejica, glava mesec;artikel;enota;kolicina;vrednost_brez_ddv, mesec kot LLLL-MM.

export const GLAVA_PRODAJE = ["mesec", "artikel", "enota", "kolicina", "vrednost_brez_ddv"];
/** Predpona stranke v imenu artikla: PR = KT, MP in CT = drugi dve stranki B2B. */
const STRANKE: Record<string, string> = { PR: "KT", MP: "MP", CT: "CT" };

/** Razreže CSV z ločilom ";" (narekovaji, BOM, \r\n). */
export function razrezi(besedilo: string): string[][] {
  const vrstice: string[][] = [];
  let v: string[] = [];
  let c = "";
  let vNarekovajih = false;
  const t = besedilo.replace(/^\uFEFF/, "");
  for (let i = 0; i < t.length; i++) {
    const z = t[i];
    if (vNarekovajih) {
      if (z === '"' && t[i + 1] === '"') {
        c += '"';
        i++;
      }
      else if (z === '"') vNarekovajih = false;
      else c += z;
    } else if (z === '"') vNarekovajih = true;
    else if (z === ";") {
      v.push(c);
      c = "";
    }
    else if (z === "\n" || z === "\r") {
      if (z === "\r" && t[i + 1] === "\n") i++;
      v.push(c);
      c = "";
      if (v.some((x) => x.trim() !== "")) vrstice.push(v);
      v = [];
    } else c += z;
  }
  v.push(c);
  if (v.some((x) => x.trim() !== "")) vrstice.push(v);
  return vrstice;
}

const dodatki = / - (dodatek|dod|menjava|ostalo|meni)$| meni$/;

/** Ime artikla brez predpone stranke in brez dodatkov (»- DODATEK«, »- MENJAVA«, »meni«), da se različice združijo. */
export function kljucArtikla(artikel: string): string {
  let k = enostavno(artikel.replace(/^(PR|MP|CT)\s+/, "")).replace(/\s+/g, " ").trim();
  while (dodatki.test(k)) k = k.replace(dodatki, "").trim();
  return k.replace(/^menjava /, "");
}

/** Predpona stranke (PR, MP, CT) ali brez nje (direktna prodaja v lokalih). */
export function razclenjenArtikel(artikel: string): Pick<ProdajaVrstica, "artikel" | "kanal" | "stranka"> {
  const m = /^(PR|MP|CT)\s+(.+)$/.exec(artikel.trim());
  return m ? { artikel: m[2], kanal: "b2b", stranka: STRANKE[m[1]] } : { artikel: artikel.trim(), kanal: "direktno", stranka: null };
}

const stevilo = (s: string) => {
  const t = s.trim().replace(",", ".");
  return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null;
};

export interface MesecPovzetek {
  mesec: string;
  vrstic: number;
  vrednost: number;
  direktno: number;
  b2b: number;
}

export interface PripravljenaProdaja {
  vrstice: ProdajaVrstica[];
  meseci: MesecPovzetek[];
  napake: string[];
  /** Artikli, ki so se po seštevanju (z odštetim stornom) iztekli na 0 € in se ne štejejo kot prodaja. */
  izpuscenihNicelnih: number;
  stornoVrstic: number;
}

/** Prebere CSV in združi vrstice istega artikla, kanala in stranke v mesecu (lokal/zunaj, storno se odšteje). */
export function pripraviProdajo(besedilo: string): PripravljenaProdaja {
  const r = razrezi(besedilo);
  const napake: string[] = [];
  if (r.length === 0 || GLAVA_PRODAJE.some((g, i) => (r[0][i] ?? "").trim().toLowerCase() !== g)) {
    return { vrstice: [], meseci: [], napake: [`Prva vrstica mora biti: ${GLAVA_PRODAJE.join(";")}`], izpuscenihNicelnih: 0, stornoVrstic: 0 };
  }
  const zdruzeno = new Map<string, ProdajaVrstica>();
  let stornoVrstic = 0;
  r.slice(1).forEach((v, i) => {
    const vrstica = i + 2;
    const [mesec, artikel, enota, kol, vred] = v.map((x) => x.trim());
    const k = stevilo(kol ?? ""), w = stevilo(vred ?? "");
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mesec ?? "") || !artikel || k === null || w === null) {
      napake.push(`Vrstica ${vrstica}: napačen mesec, artikel ali število.`);
      return;
    }
    if (k < 0 || w < 0) stornoVrstic++;
    const a = razclenjenArtikel(artikel);
    const kljuc = `${mesec}|${a.kanal}|${a.stranka}|${a.artikel}|${enota}`;
    const prej = zdruzeno.get(kljuc);
    if (prej) Object.assign(prej, { kolicina: prej.kolicina + k, vrednost: prej.vrednost + w });
    else zdruzeno.set(kljuc, { mesec, ...a, kljuc: kljucArtikla(artikel), enota, kolicina: k, vrednost: w });
  });
  const vse = [...zdruzeno.values()].map((v) => ({ ...v, kolicina: Math.round(v.kolicina * 1000) / 1000, vrednost: Math.round(v.vrednost * 100) / 100 }));
  const vrstice = vse.filter((v) => v.vrednost !== 0);
  const meseci = new Map<string, MesecPovzetek>();
  for (const v of vrstice) {
    const m = meseci.get(v.mesec) ?? { mesec: v.mesec, vrstic: 0, vrednost: 0, direktno: 0, b2b: 0 };
    m.vrstic++;
    m.vrednost += v.vrednost;
    m[v.kanal] += v.vrednost;
    meseci.set(v.mesec, m);
  }
  const zaokrozi = (m: MesecPovzetek) => ({ ...m, vrednost: Math.round(m.vrednost * 100) / 100, direktno: Math.round(m.direktno * 100) / 100, b2b: Math.round(m.b2b * 100) / 100 });
  return {
    vrstice,
    meseci: [...meseci.values()].sort((a, b) => a.mesec.localeCompare(b.mesec)).map(zaokrozi),
    napake,
    izpuscenihNicelnih: vse.length - vrstice.length,
    stornoVrstic,
  };
}

/** Prostih (vrednost) vnosov brez artikla, ki ne spadajo k nobenemu receptu; privzeto izločeni iz porabe. */
export const PROST_VNOS = "hrana skupaj (eur)";

/** Najboljši predlog recepta za ime artikla; potrdi admin. */
export function predlagajRecept(ime: string, recepti: ReceptPovzetek[]): ReceptPovzetek | null {
  if (enostavno(ime) === PROST_VNOS) return null;
  return isci(recepti.filter((r) => r.aktiven), ime, (r) => r.ime)[0] ?? null;
}
