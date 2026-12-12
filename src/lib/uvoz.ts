// Uvoz iz tabele MERITVE PRIPRAVLJALNICE (Dopolnilo 3, del U). Čista logika:
// listi -> izdelki, meritve in opozorila. V bazo zapiše uvoz-streznik.ts.

import { DRUGI_IZDELKI, type Faza, type Skladisce, type TipKoraka } from "./podatki/tipi";
import type { Listi } from "./xlsx";

export interface UvozSestavina {
  ime: string;
  skupina: string | null;
  g: number; // 0 = količina manjka
  alergeni: string[];
}

export interface UvozKorak {
  kljuc: string; // Korak ID
  faza: Faza;
  besedilo: string;
  tip: TipKoraka;
  stroj: string | null; // ozko grlo iz stolpca Oprema
  minOseb: number;
  predTem: string[];
  vzporedno: string[];
  cakanjeMin: number | null;
  cakanjeDlje: boolean;
  kkt: string[];
  stdCasMin: number | null;
}

export interface UvozIzdelek {
  izdelekId: string;
  ime: string;
  kategorija: string | null;
  rokUporabeDni: number | null;
  shranjevanje: string | null;
  skladisce: Skladisce | null;
  alergeni: string[];
  pripomocki: string[];
  osnovnaSarzaG: number;
  sestavine: UvozSestavina[];
  koraki: UvozKorak[];
}

export interface UvozMeritev {
  meritevId: string;
  izdelekId: string;
  korakKljuc: string;
  datum: string | null;
  minute: number; // neto, za celotno količino te meritve
  faktor: number; // faktor batcha
}

export interface UvozPodatki {
  izdelki: UvozIzdelek[];
  meritve: UvozMeritev[];
  opozorila: string[];
}

/** Ozka grla po seznamu iz dela G2; ostalo je pribor. */
// shortcut: korak dobi samo prvi stroj iz stolpca Oprema; drugega admin doda ročno, ko planer to podpre.
export const OZKO_GRLO = /peči|pečic|konvektomat|šoker|zamrzoval|planetar|pomival|polnil|polnjenje omačnic|varil/i;
const PAKIRNI_MATERIAL = /vrečk|nalepk|peki papir|škatl|lončk|palčke|^gn |kozarc|pokrov/i;
const ID_KORAKA = /[A-Z]{3}-[A-Z]?\d+/g;

const niz = (x: string | undefined) => (x ?? "").trim();
const stevilo = (x: string | undefined) => {
  const s = niz(x).replace(/\s/g, "").replace(",", ".");
  const n = s ? Number(s) : NaN;
  return Number.isFinite(n) ? n : null;
};
const na1 = (n: number) => Math.round(n * 10) / 10;

/** Vrstice lista kot objekti po imenih stolpcev iz prve vrstice. */
function vrstice(listi: Listi, ime: string): Record<string, string>[] {
  const [glava, ...ostale] = listi[ime] ?? [];
  if (!glava) throw new Error(`V datoteki ni lista »${ime}«.`);
  return ostale.map((v) => Object.fromEntries(glava.map((g, i) => [g.trim(), niz(v[i])])));
}

/** »gluten (preveri), mleko« -> ["gluten", "mleko"]; »preveri …« in »brez« izpadejo. */
const alergeniIz = (x: string) => [
  ...new Set(
    x
      .replace(/\([^)]*\)/g, "")
      .split(/[,;]/)
      .map((a) => a.trim().toLocaleLowerCase("sl"))
      .filter((a) => a && a !== "brez" && !a.startsWith("po ") && !a.includes("preveri")),
  ),
];

const seznamOpreme = (x: string) =>
  x.replace(/\([^)]*\)/g, "").split(",").map((a) => a.trim()).filter(Boolean);

function datumIz(x: string): string | null {
  if (/^\d{4}-\d{2}-\d{2}/.test(x)) return x.slice(0, 10);
  const n = stevilo(x); // XLSX hrani datum kot število dni od 30. 12. 1899
  return n !== null && n > 40000 && n < 80000 ? new Date(Date.UTC(1899, 11, 30) + Math.floor(n) * 86_400_000).toISOString().slice(0, 10) : null;
}

/** Vrstni red po »#«, a nikoli pred korakom, ki mora biti končan prej. */
function uredi<T extends { kljuc: string; predTem: string[] }>(koraki: T[]): T[] {
  const ostali = [...koraki];
  const vrsta: T[] = [];
  const narejeni = new Set<string>();
  while (ostali.length) {
    const i = ostali.findIndex((k) => k.predTem.every((p) => narejeni.has(p)));
    const [k] = ostali.splice(Math.max(i, 0), 1); // krog v tabeli: vzemi po vrsti
    narejeni.add(k.kljuc);
    vrsta.push(k);
  }
  return vrsta;
}

export function pripraviUvoz(listi: Listi): UvozPodatki {
  const opozorila: string[] = [];
  const std = new Map(vrstice(listi, "Standardi").map((s) => [s["Korak ID"], stevilo(s["Mediana (min)"])]));
  const sestavine = vrstice(listi, "Sestavine");
  const koraki = vrstice(listi, "Koraki").filter((k) => k["Korak ID"]);
  const izlocen = (k: Record<string, string>) => /^(OPUŠČENO|Združeno \()/i.test(k["Korak"]) || k["Tip"] === "OPUŠČENO";
  // Opuščeni korak: sklici nanj gredo na korak, v katerega je bil združen.
  const zamenjave = new Map(
    koraki.filter(izlocen).map((k) => [k["Korak ID"], k["Korak"].match(/(?:združeno v|nadomeščeno [sz])\s+([A-Z]{3}-[A-Z]?\d+)/i)?.[1]]),
  );
  const brezCasa: string[] = [];

  const izdelki: UvozIzdelek[] = [];
  for (const v of vrstice(listi, "Izdelki")) {
    const izdelekId = v["Izdelek ID"];
    const ime = v["Izdelek"];
    if (!izdelekId || !ime) continue;
    const pripomocki = seznamOpreme(v["Oprema"]);
    const manjka: string[] = [];
    const brezTeze: string[] = [];

    const moje: UvozSestavina[] = [];
    for (const s of sestavine.filter((x) => x["Izdelek ID"] === izdelekId && x["Sestavina"])) {
      const naziv = s["Sestavina"];
      const enota = s["Enota"].toLowerCase();
      const kolicina = stevilo(s["Količina (1x)"]);
      const priblizno = stevilo(s["Opomba"].match(/cca\s*([\d\s,]+?)\s*g\b/i)?.[1]);
      const utezna = enota === "g" || enota === "kg";
      const g = na1(kolicina === null ? 0 : enota === "g" ? kolicina : enota === "kg" ? kolicina * 1000 : (priblizno ?? 0));
      // Embalaža in kosovne stvari brez teže niso sestavine – gredo med pripomočke.
      if (!g && (PAKIRNI_MATERIAL.test(naziv) || (kolicina !== null && !utezna))) {
        pripomocki.push(`${naziv}${kolicina === null ? "" : ` – ${s["Količina (1x)"]} ${s["Enota"]}`}`);
        if (!PAKIRNI_MATERIAL.test(naziv)) brezTeze.push(naziv);
        continue;
      }
      if (!g) manjka.push(naziv);
      moje.push({ ime: naziv, skupina: s["Komponenta"] || null, g, alergeni: alergeniIz(s["Alergen"]) });
    }
    if (v["Pakiranje"]) pripomocki.push(`Pakiranje: ${v["Pakiranje"]}`);
    if (!moje.length) opozorila.push(`${ime}: nima sestavin.`);
    if (manjka.length) opozorila.push(`${ime}: manjka količina – ${manjka.join(", ")}.`);
    if (brezTeze.length) opozorila.push(`${ime}: v kosih brez teže (vpisano med pripomočke, ne med sestavine) – ${brezTeze.join(", ")}.`);
    if (/preveri/i.test(v["Alergeni"])) opozorila.push(`${ime}: alergene preveri (»${v["Alergeni"]}«).`);

    let osnovna = Math.round(moje.reduce((a, s) => a + s.g, 0));
    if (!osnovna) {
      const batch = stevilo(v["Osnovni batch"]);
      osnovna = batch && /^kg/i.test(v["Enota batcha"]) ? Math.round(batch * 1000) : 1000;
      opozorila.push(`${ime}: osnovna šarža ni znana iz sestavin, vpisano ${osnovna} g.`);
    }

    const mojiVsi = koraki.filter((k) => k["Izdelek ID"] === izdelekId && !izlocen(k));
    const vsiKljuci = new Set(mojiVsi.map((k) => k["Korak ID"]));
    const sklici = (x: string, svoj: string) => [
      ...new Set((x.match(ID_KORAKA) ?? []).map((id) => zamenjave.get(id) ?? id).filter((id) => id !== svoj && vsiKljuci.has(id))),
    ];
    const urejeni = uredi(
      mojiVsi
        .sort((a, b) => (stevilo(a["#"]) ?? 0) - (stevilo(b["#"]) ?? 0))
        .map((k): UvozKorak => {
          const id = k["Korak ID"];
          const tip: TipKoraka = /^ČAKANJE/i.test(k["Tip"]) ? "cakanje" : "aktivno";
          const stdCas = std.get(id) ?? null;
          const vzporedno = sklici(k["Lahko vzporedno z"], id);
          if (/drugi izdelki/i.test(k["Lahko vzporedno z"])) vzporedno.push(DRUGI_IZDELKI);
          const cakanje = stevilo(k["Čakanje min. (min)"]);
          return {
            kljuc: id,
            faza: /^([A-D]\d\s+)?Či[sš][cč]enje/i.test(k["Korak"]) ? "pospravljanje" : "delo",
            besedilo: k["Korak"].replace(/[{}]/g, ""),
            tip,
            stroj: seznamOpreme(k["Oprema"]).find((o) => OZKO_GRLO.test(o)) ?? null,
            minOseb: tip === "cakanje" ? 0 : Math.max(1, Math.round(stevilo(k["Min. oseb"]) ?? 1)),
            predTem: sklici(k["Pred tem končano"], id),
            vzporedno,
            cakanjeMin: cakanje && cakanje > 0 ? na1(cakanje) : null,
            cakanjeDlje: tip === "cakanje" && /^da/i.test(k["Čakanje lahko dlje"]),
            kkt: k["KKT"].split(";").map((x) => x.trim()).filter(Boolean),
            stdCasMin: stdCas && stdCas > 0 ? na1(stdCas) : null,
          };
        }),
    );
    const mesto = new Map(urejeni.map((k, i) => [k.kljuc, i]));
    for (const [i, k] of urejeni.entries()) k.predTem = k.predTem.filter((p) => mesto.get(p)! < i);
    const n = urejeni.filter((k) => k.stdCasMin === null).length;
    if (!urejeni.length) opozorila.push(`${ime}: nima korakov.`);
    else if (n) brezCasa.push(`${ime} (${n}/${urejeni.length})`);

    const rok = stevilo(v["Rok uporabe (dni)"]);
    const shranjevanje = v["Shranjevanje"] || null;
    const kam = shranjevanje ?? "";
    izdelki.push({
      izdelekId,
      ime,
      kategorija: v["Kategorija"] || null,
      rokUporabeDni: rok && rok > 0 ? Math.round(rok) : null,
      shranjevanje,
      skladisce: /zamrzov/i.test(kam) ? "zamrzovalnik" : /hladil/i.test(kam) ? "hladilnica" : /suho/i.test(kam) ? "suho" : null,
      alergeni: alergeniIz(v["Alergeni"]),
      pripomocki: [...new Set(pripomocki)],
      osnovnaSarzaG: osnovna,
      sestavine: moje,
      koraki: urejeni,
    });
  }
  if (brezCasa.length) opozorila.push(`Koraki brez izmerjenega časa: ${brezCasa.join(", ")}.`);

  // Meritve: »ni za standard« izpade (cela meritev ali samo navedeni korak).
  const glave = new Map(vrstice(listi, "Meritve").map((m) => [m["Meritev ID"], m]));
  const znani = new Set(izdelki.flatMap((i) => i.koraki.map((k) => k.kljuc)));
  const meritve = new Map<string, UvozMeritev>();
  let izpuscene = 0;
  for (const m of vrstice(listi, "Meritve_koraki")) {
    const meritevId = m["Meritev ID"];
    const korakKljuc = m["Korak ID"];
    if (!meritevId || !korakKljuc) continue;
    const glava = glave.get(meritevId) ?? {};
    const opombe = `${glava["Opombe / predlog"] ?? ""} ${glava["Preveriti"] ?? ""} ${m["Opomba"] ?? ""} ${m["Preveriti"] ?? ""}`;
    const prepoved = opombe.match(/(?:ni|ne uporabiti) za standard(?: pri ([A-Z]{3}-[A-Z]?\d+))?/i);
    const minute = stevilo(m["Neto (min)"]);
    if (!znani.has(korakKljuc) || !minute || minute <= 0 || (prepoved && (!prepoved[1] || prepoved[1] === korakKljuc))) {
      izpuscene++;
      continue;
    }
    const faktor = stevilo(glava["Faktor batcha"]);
    meritve.set(`${meritevId}|${korakKljuc}`, {
      meritevId,
      korakKljuc,
      minute,
      izdelekId: m["Izdelek ID"],
      datum: datumIz(glava["Datum"] ?? ""),
      faktor: faktor && faktor > 0 ? faktor : 1,
    });
  }
  if (izpuscene) opozorila.push(`${izpuscene} vrstic meritev ni uvoženih (opuščen ali združen korak, brez časa ali »ni za standard«).`);
  opozorila.push("Embalaže (teža na enoto, kupec) v tabeli ni – vpiši jo v urejevalniku recepta.");

  return { izdelki, meritve: [...meritve.values()], opozorila };
}
