import type { Besedila } from "./besedila";

// Škatle so samo vnos in prikaz; zaloga, baza in izračuni ostanejo v pakiranjih.
type BesedilaSkatel = Besedila["skatle"];

/** Pakiranja → polne škatle in ostanek. */
export function razdeli(n: number, vSkatli: number) {
  return { skatel: Math.floor(n / vSkatli), ostanek: n % vSkatli };
}

/** Vnos »škatle + posamezno« → skupno število (kot besedilo, ki ga preveri strežnik). Prazno + prazno = "". */
export function sestavi(skatle: string, ostanek: string, vSkatli: number): string {
  const s = skatle.trim();
  const o = ostanek.trim();
  if (!s && !o) return "";
  // neveljaven vnos ostane neštevilo, da ga strežnik zavrne (ne postane tiho 0)
  if (!/^\d*$/.test(s) || !/^\d*$/.test(o)) return `${s}+${o}`;
  return String(Number(s || 0) * vSkatli + Number(o || 0));
}

/** »2 škatli + 30«, »1 škatla«, »30« (manj kot škatla); brez `vSkatli` null. */
export function zapisSkatel(n: number, vSkatli: number | null | undefined, S: BesedilaSkatel): string | null {
  if (!vSkatli || vSkatli < 1) return null;
  const { skatel, ostanek } = razdeli(n, vSkatli);
  if (skatel === 0) return String(n);
  return ostanek ? `${S.stevilo(skatel)} + ${ostanek}` : S.stevilo(skatel);
}

/** Dodatek k obstoječemu številu: » (2 škatli + 30)«; prazen, če ni škatle ali je manj kot ena. */
export function vOklepaju(n: number, vSkatli: number | null | undefined, S: BesedilaSkatel): string {
  return vSkatli && n >= vSkatli ? ` (${zapisSkatel(n, vSkatli, S)})` : "";
}
