// CSV za Excel s slovenskimi nastavitvami: ločilo ";", decimalna vejica,
// na začetku BOM, da Excel pravilno prebere šumnike.

export type Celica = string | number | null | undefined;

function celica(v: Celica): string {
  if (v === null || v === undefined) return "";
  const s = typeof v === "number" ? String(v).replace(".", ",") : v;
  return /[";\r\n]/.test(s) || /^[=+\-@]/.test(s) ? `"${(/^[=+\-@]/.test(s) ? "'" : "") + s.replace(/"/g, '""')}"` : s;
}

export function vCsv(glava: string[], vrstice: Celica[][]): string {
  return "﻿" + [glava, ...vrstice].map((v) => v.map(celica).join(";")).join("\r\n") + "\r\n";
}
