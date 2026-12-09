// CSV za Excel s slovenskimi nastavitvami: ločilo ";", decimalna vejica,
// na začetku BOM, da Excel pravilno prebere šumnike.

export type Celica = string | number | null | undefined;

function celica(v: Celica): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "number") return Number.isFinite(v) ? String(v).replace(".", ",") : "";
  // Besedilo, ki se začne z =, +, -, @, bi Excel prebral kot formulo – dodamo '
  const varno = /^[=+\-@]/.test(v) ? `'${v}` : v;
  return /[";\r\n]/.test(varno) || varno !== v ? `"${varno.replace(/"/g, '""')}"` : varno;
}

export function vCsv(glava: string[], vrstice: Celica[][]): string {
  return "﻿" + [glava, ...vrstice].map((v) => v.map(celica).join(";")).join("\r\n") + "\r\n";
}
