import { SKLADISCA, VRSTE_NALOG, type Faza, type Recept, type Skaliranje, type Surovina, type TipKoraka } from "./podatki/tipi";
import { novKljucKoraka, samodejnoIme } from "./recept-urejanje";

// --- Stanje urejevalnika (besedila, da se polja lahko prazna urejajo) -------

let stevec = 0;
export const uid = () => `u${++stevec}`;

export type MejaU = { enota: string; min: string; max: string };
export type Vrsta = { uid: string; t: string; meja?: MejaU | null };
export type SestavinaU = { uid: string; kljuc: string; kljucAuto: boolean; surovinaId: string; kolicinaG: string; enota?: "g" | "kos"; korakKljuc: string; skupina?: string | null };
export type MaterialU = { uid: string; surovinaId: string; kolicina: string };
export type EmbalazaU = { uid: string; kljuc: string; kljucAuto: boolean; ime: string; vsebinaG: string; kupec: string; nalepka: boolean; korakKljuc: string; kosov: string; vSkatli: string; material: MaterialU[] };
export type KorakU = {
  uid: string;
  faza: Faza;
  besedilo: string;
  pogoj: string;
  timerMin: string;
  videoUrl: string;
  opremaId: string;
  opremaMin: string;
  opremaKolicina: string;
  kljuc: string;
  tip: TipKoraka;
  minOseb: string;
  stdCasMin: string;
  skaliranje: Skaliranje;
  predTem: string[];
  vzporedno: string[];
  cakanjeDlje: boolean;
  kkt: Vrsta[];
};
export type Stanje = {
  stevilka: string;
  ime: string;
  kategorija: string;
  izgubePct: string;
  rokUporabeDni: string;
  shranjevanje: string;
  alergeni: string;
  stdCasPripravaMin: string;
  stdCasDeloMin: string;
  stdCasPospravljanjeMin: string;
  aktiven: boolean;
  lastnikVlogaId: string;
  skladisce: string;
  vrstaNaloge: string;
  sarzaMinKg: string;
  sarzaMaxKg: string;
  najzgodnejeDan: string;
  skupina: string;
  sestavine: SestavinaU[];
  pripomocki: Vrsta[];
  kktPredZacetkom: Vrsta[];
  embalaza: EmbalazaU[];
  koraki: KorakU[];
};

const s2 = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n));
const vrste = (a: string[]) => a.map((t) => ({ uid: uid(), t }));

export function zacetnoStanje(r: Recept | null): Stanje {
  return {
    stevilka: s2(r?.stevilka),
    ime: r?.ime ?? "",
    kategorija: r?.kategorija ?? "",
    izgubePct: s2(r?.izgubePct ?? 0),
    rokUporabeDni: s2(r?.rokUporabeDni),
    shranjevanje: r?.shranjevanje ?? "",
    alergeni: (r?.alergeni ?? []).join(", "),
    stdCasPripravaMin: s2(r?.stdCasPripravaMin ?? 0),
    stdCasDeloMin: s2(r?.stdCasDeloMin ?? 0),
    stdCasPospravljanjeMin: s2(r?.stdCasPospravljanjeMin ?? 0),
    aktiven: r?.aktiven ?? true,
    lastnikVlogaId: r?.lastnikVlogaId ?? "",
    skladisce: r?.skladisce ?? "",
    vrstaNaloge: r?.vrstaNaloge ?? "",
    sarzaMinKg: s2(r?.sarzaMinKg),
    sarzaMaxKg: s2(r?.sarzaMaxKg),
    najzgodnejeDan: s2(r?.najzgodnejeDan),
    skupina: r?.skupina ?? "",
    sestavine: (r?.sestavine ?? []).map((s) => ({
      uid: uid(),
      kljuc: s.kljuc,
      kljucAuto: false,
      surovinaId: s.surovinaId ?? "",
      kolicinaG: s2(s.kolicinaG),
      enota: s.enota ?? "g",
      korakKljuc: s.korakKljuc ?? "",
      skupina: s.skupina ?? null,
    })),
    pripomocki: vrste(r?.pripomocki ?? []),
    kktPredZacetkom: vrste(r?.kktPredZacetkom ?? []),
    embalaza: (r?.embalaza ?? []).map((e) => ({
      uid: uid(),
      kljuc: e.kljuc,
      kljucAuto: false,
      ime: e.ime === samodejnoIme(e.vsebinaG) ? "" : e.ime, // samodejno ime sledi vsebini
      vsebinaG: s2(e.vsebinaG),
      kupec: e.kupec,
      nalepka: e.nalepka,
      korakKljuc: e.korakKljuc ?? "",
      kosov: s2(e.kosov),
      vSkatli: s2(e.vSkatli),
      material: (e.material ?? []).map((m) => ({ uid: uid(), surovinaId: m.surovinaId, kolicina: s2(m.kolicina) })),
    })),
    koraki: (r?.koraki ?? []).map((k) => ({
      uid: uid(),
      faza: k.faza,
      besedilo: k.besedilo,
      pogoj: k.pogoj ?? "",
      timerMin: s2(k.timerMin),
      videoUrl: k.videoUrl ?? "",
      opremaId: k.opremaId ?? "",
      opremaMin: s2(k.opremaMin),
      opremaKolicina: s2(k.opremaKolicina),
      kljuc: k.kljuc ?? novKljucKoraka(),
      tip: k.tip ?? "aktivno",
      minOseb: s2(k.minOseb || 1),
      stdCasMin: s2(k.stdCasMin),
      skaliranje: k.skaliranje ?? "fiksno",
      predTem: k.predTem ?? [],
      vzporedno: k.vzporedno ?? [],
      cakanjeDlje: k.cakanjeDlje ?? false,
      kkt: vrste(k.kkt).map((x, j) => {
        const m = k.kktMeje?.[j];
        return { ...x, meja: m ? { enota: m.enota, min: s2(m.min), max: s2(m.max) } : null };
      }),
    })),
  };
}

const st = (x: string) => (x.trim() === "" ? null : Number(x.replace(",", ".")));
const besedila = (a: Vrsta[]) => a.map((x) => x.t.trim()).filter(Boolean);

/** Stanje -> podatki, kot jih pričakuje strežnik. */
export function vVsebino(s: Stanje, surovine: Surovina[]) {
  return {
    stevilka: st(s.stevilka),
    ime: s.ime,
    kategorija: s.kategorija,
    izgubePct: st(s.izgubePct) ?? 0,
    rokUporabeDni: st(s.rokUporabeDni),
    shranjevanje: s.shranjevanje,
    alergeni: s.alergeni.split(",").map((x) => x.trim()).filter(Boolean),
    stdCasPripravaMin: st(s.stdCasPripravaMin) ?? 0,
    stdCasDeloMin: st(s.stdCasDeloMin) ?? 0,
    stdCasPospravljanjeMin: st(s.stdCasPospravljanjeMin) ?? 0,
    aktiven: s.aktiven,
    lastnikVlogaId: s.lastnikVlogaId || null,
    skladisce: SKLADISCA.find((x) => x === s.skladisce) ?? null,
    vrstaNaloge: VRSTE_NALOG.find((x) => x === s.vrstaNaloge) ?? null,
    sarzaMinKg: st(s.sarzaMinKg),
    sarzaMaxKg: st(s.sarzaMaxKg),
    najzgodnejeDan: st(s.najzgodnejeDan),
    skupina: s.skupina,
    sestavine: s.sestavine.map((x) => ({
      kljuc: x.kljuc,
      surovinaId: x.surovinaId || null,
      ime: surovine.find((y) => y.id === x.surovinaId)?.ime ?? "",
      kolicinaG: st(x.kolicinaG) ?? 0,
      ...(x.enota === "kos" ? { enota: "kos" as const } : {}),
      skupina: x.skupina ?? null,
      korakKljuc: x.korakKljuc || null,
    })),
    pripomocki: besedila(s.pripomocki),
    kktPredZacetkom: besedila(s.kktPredZacetkom),
    embalaza: s.embalaza.map((e) => ({
      kljuc: e.kljuc,
      ime: e.ime,
      vsebinaG: st(e.vsebinaG) ?? 0,
      kupec: e.kupec,
      nalepka: e.nalepka,
      korakKljuc: e.korakKljuc || null,
      kosov: e.kosov.trim(), // besedilo; strežnik preveri celo število
      vSkatli: e.vSkatli.trim(),
      material: e.material.map((m) => ({ surovinaId: m.surovinaId, kolicina: st(m.kolicina) ?? 0 })),
    })),
    koraki: s.koraki.map((k) => ({
      faza: k.faza,
      besedilo: k.besedilo,
      pogoj: k.pogoj || null,
      timerMin: st(k.timerMin),
      videoUrl: k.videoUrl || null,
      stdCasMin: st(k.stdCasMin),
      opremaId: k.opremaId || null,
      opremaMin: st(k.opremaMin),
      opremaKolicina: st(k.opremaKolicina),
      kljuc: k.kljuc,
      tip: k.tip,
      minOseb: st(k.minOseb) ?? 1,
      skaliranje: k.skaliranje,
      predTem: k.predTem,
      vzporedno: k.vzporedno,
      cakanjeDlje: k.cakanjeDlje,
      kkt: k.kkt.map((x) => x.t),
      kktMeje: k.kkt.map((x) => (x.meja ? { enota: x.meja.enota, min: st(x.meja.min), max: st(x.meja.max) } : null)),
    })),
  };
}
