// Bralnik XLSX: samo vrednosti celic po listih (brez oblikovanja in formul).
// XLSX je ZIP z datotekami XML, zato zadošča vgrajeni zlib.

import { inflateRawSync } from "node:zlib";

export type Listi = Record<string, string[][]>;

const NAJVEC_BAJTOV = 20 * 1024 * 1024; // na eno datoteko v ZIP-u

function odzipaj(b: Buffer): Map<string, () => string> {
  let konec = b.length - 22;
  while (konec >= 0 && b.readUInt32LE(konec) !== 0x06054b50) konec--;
  if (konec < 0) throw new Error("Datoteka ni XLSX.");
  const datoteke = new Map<string, () => string>();
  let p = b.readUInt32LE(konec + 16);
  for (let i = b.readUInt16LE(konec + 10); i > 0; i--) {
    const nacin = b.readUInt16LE(p + 10);
    const velikost = b.readUInt32LE(p + 20);
    const dolzinaImena = b.readUInt16LE(p + 28);
    const lokalno = b.readUInt32LE(p + 42);
    const ime = b.toString("utf8", p + 46, p + 46 + dolzinaImena);
    datoteke.set(ime, () => {
      const od = lokalno + 30 + b.readUInt16LE(lokalno + 26) + b.readUInt16LE(lokalno + 28);
      const podatki = b.subarray(od, od + velikost);
      return (nacin === 8 ? inflateRawSync(podatki, { maxOutputLength: NAJVEC_BAJTOV }) : podatki).toString("utf8");
    });
    p += 46 + dolzinaImena + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32);
  }
  return datoteke;
}

const ZNAKI: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const odkodiraj = (s: string) =>
  s.replace(/&(#x?[0-9a-f]+|amp|lt|gt|quot|apos);/gi, (_, z: string) =>
    z[0] === "#" ? String.fromCodePoint(Number.parseInt(z.slice(z[1] === "x" ? 2 : 1), z[1] === "x" ? 16 : 10)) : ZNAKI[z.toLowerCase()],
  );
const atribut = (a: string, ime: string) => odkodiraj(a.match(new RegExp(`(?:^|\\s)${ime}="([^"]*)"`))?.[1] ?? "");
const besedilo = (xml: string) =>
  [...xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, "").matchAll(/<t\b[^>]*?(?:\/>|>([\s\S]*?)<\/t>)/g)].map((m) => odkodiraj(m[1] ?? "")).join("");

export function preberiXlsx(b: Buffer): Listi {
  const zip = odzipaj(b);
  const beri = (ime: string) => zip.get(ime)?.() ?? "";
  const skupni = [...beri("xl/sharedStrings.xml").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => besedilo(m[1]));
  const poti = new Map(
    [...beri("xl/_rels/workbook.xml.rels").matchAll(/<Relationship\b([^>]*?)\/?>/g)].map((m) => [atribut(m[1], "Id"), atribut(m[1], "Target")]),
  );
  const listi: Listi = {};
  for (const m of beri("xl/workbook.xml").matchAll(/<sheet\b([^>]*?)\/?>/g)) {
    const cilj = (poti.get(atribut(m[1], "r:id")) ?? "").replace(/^\/?(xl\/)?/, "");
    const vrstice: string[][] = [];
    for (const c of beri(`xl/${cilj}`).matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const [, crke, st] = atribut(c[1], "r").match(/^([A-Z]+)(\d+)$/) ?? [];
      if (!crke || c[2] === undefined) continue;
      const tip = atribut(c[1], "t");
      const v = odkodiraj(c[2].match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? "");
      const vrednost = tip === "s" ? (skupni[Number(v)] ?? "") : tip === "inlineStr" ? besedilo(c[2]) : tip === "e" ? "" : v;
      const stolpec = [...crke].reduce((a, z) => a * 26 + z.charCodeAt(0) - 64, 0) - 1;
      (vrstice[Number(st) - 1] ??= [])[stolpec] = vrednost;
    }
    listi[atribut(m[1], "name")] = Array.from(vrstice, (v) => Array.from(v ?? [], (x) => x ?? ""));
  }
  return listi;
}
