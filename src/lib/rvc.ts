import { enostavno, isci } from "@/lib/iskanje";
import type { RvcPredlog, Surovina } from "@/lib/podatki/tipi";
import { razrezi } from "@/lib/prodaja";

// Uvoz tabele RVC, pretvorjene v CSV (scripts/rvc-v-csv.py):
//   normativi: vir;izdelek;sestavina;kolicina;enota     cene: artikel;mera;dobavitelj;cena
// Čas dela se ne uvaža. Enote: kg, lit in l štejejo kot kg (1 ml = 1 g), kom in kos kot kos.

export const GLAVA_NORMATIVOV = ["vir", "izdelek", "sestavina", "kolicina", "enota"];
export const GLAVA_CEN = ["artikel", "mera", "dobavitelj", "cena"];

export type NovPredlog = Omit<RvcPredlog, "stanje">;

const stevilo = (s: string) => {
  const t = s.trim().replace(",", ".");
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : null;
};

/** Enota in faktor za pretvorbo količine v kg ali kos; neznana enota ostane, kot je. */
export function enotaRvc(e: string): { enota: string; faktor: number } {
  const x = e.trim().toLowerCase();
  if (["kg", "lit", "l", "lt"].includes(x)) return { enota: "kg", faktor: 1 };
  if (x === "g") return { enota: "kg", faktor: 0.001 };
  if (["kom", "kos", "kos."].includes(x)) return { enota: "kos", faktor: 1 };
  return { enota: x, faktor: 1 };
}

export interface PripravljenRvc {
  vrsta: "normativ" | "cena" | null;
  predlogi: NovPredlog[];
  napake: string[];
}

export function pripraviRvc(besedilo: string): PripravljenRvc {
  const r = razrezi(besedilo);
  const glava = (r[0] ?? []).map((x) => x.trim().toLowerCase());
  const je = (g: string[]) => g.every((x, i) => glava[i] === x);
  const napake: string[] = [];
  const zdruzeno = new Map<string, NovPredlog>();
  if (je(GLAVA_NORMATIVOV)) {
    r.slice(1).forEach((v, i) => {
      const [vir, izdelek, sestavina, kol, e] = v.map((x) => x.trim());
      const k = stevilo(kol ?? "");
      if (!vir || !izdelek || !sestavina || k === null || !e) return void napake.push(`Vrstica ${i + 2}: manjka podatek ali število.`);
      const en = enotaRvc(e);
      const kljuc = `norm|${enostavno(vir)}|${enostavno(izdelek)}|${enostavno(sestavina)}`;
      const prej = zdruzeno.get(kljuc);
      if (prej) prej.vrednost += k * en.faktor;
      else zdruzeno.set(kljuc, { kljuc, vrsta: "normativ", vir, ime: izdelek, sestavina, vrednost: k * en.faktor, enota: en.enota, dobavitelj: null });
    });
    return { vrsta: "normativ", predlogi: zaokrozi([...zdruzeno.values()]), napake };
  }
  if (je(GLAVA_CEN)) {
    r.slice(1).forEach((v, i) => {
      const [artikel, mera, dobavitelj, cena] = v.map((x) => x.trim());
      const c = stevilo(cena ?? "");
      if (!artikel || !mera || c === null || c <= 0) return void napake.push(`Vrstica ${i + 2}: manjka artikel, mera ali cena.`);
      const en = enotaRvc(mera);
      const kljuc = `cena|${enostavno(artikel)}`;
      zdruzeno.set(kljuc, { kljuc, vrsta: "cena", vir: "Cene osnovne hrane", ime: artikel, sestavina: null, vrednost: c / en.faktor, enota: en.enota, dobavitelj: dobavitelj || null });
    });
    return { vrsta: "cena", predlogi: zaokrozi([...zdruzeno.values()]), napake };
  }
  return { vrsta: null, predlogi: [], napake: [`Prva vrstica mora biti: ${GLAVA_NORMATIVOV.join(";")} ali ${GLAVA_CEN.join(";")}`] };
}

const zaokrozi = (p: NovPredlog[]) => p.map((x) => ({ ...x, vrednost: Math.round(x.vrednost * 1e6) / 1e6 }));

/** Surovina z istim imenom, sicer najboljši zadetek iskanja (predlog; admin potrdi). */
export function najdiSurovino(ime: string, surovine: Surovina[]): { surovina: Surovina; natancno: boolean } | null {
  const aktivne = surovine.filter((s) => s.aktivna);
  const t = enostavno(ime);
  const enaka = aktivne.find((s) => enostavno(s.ime) === t);
  if (enaka) return { surovina: enaka, natancno: true };
  const zadetek = isci(aktivne, ime, (s) => s.ime)[0];
  return zadetek ? { surovina: zadetek, natancno: false } : null;
}

/** Enota surovine v aplikaciji (g, kos) proti enoti RVC (kg, kos). */
export const enotaUstreza = (s: Surovina, enotaRvc: string) => (s.enota === "g" ? enotaRvc === "kg" : enotaRvc === "kos");
