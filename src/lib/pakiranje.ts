import type { Besedila } from "./besedila";

// Škatle in vrečke so samo vnos in prikaz; zaloga, baza in izračuni ostanejo v kosih (osnovna enota).
type BesedilaSkatel = Besedila["skatle"];

/** Kako se kosi združujejo: kosov v škatli in/ali kosov v vrečki (vrečka je lahko tudi brez škatle). */
export type Pak = { vSkatli?: number | null; vVrecki?: number | null };

/** Vnos po stopnjah: polne škatle, polne vrečke, posamezni kosi. */
export type Vnos = { skatle: string; vrecke: string; ostanek: string };
export const PRAZEN_VNOS: Vnos = { skatle: "", vrecke: "", ostanek: "" };

/** Pakiranje iz embalaže recepta (`kosov` = kosov v vrečki). */
export const pakOd = (e: { vSkatli?: number | null; kosov?: number | null }): Pak => ({ vSkatli: e.vSkatli, vVrecki: e.kosov });

const velja = (n: number | null | undefined): n is number => !!n && n >= 1;

/** Ali ima izdelek kakšno stopnjo nad kosom (škatlo ali vrečko). */
export const imaStopnje = (p: Pak) => velja(p.vSkatli) || velja(p.vVrecki);

/** Kosi → polne škatle, polne vrečke in posamezni kosi. */
export function razdeli(n: number, p: Pak) {
  const skatel = velja(p.vSkatli) ? Math.floor(n / p.vSkatli) : 0;
  const po = velja(p.vSkatli) ? n % p.vSkatli : n;
  const vrecek = velja(p.vVrecki) ? Math.floor(po / p.vVrecki) : 0;
  const ostanek = velja(p.vVrecki) ? po % p.vVrecki : po;
  return { skatel, vrecek, ostanek };
}

/** Vnos po stopnjah → skupno število kosov (kot besedilo, ki ga preveri strežnik). Vse prazno = "". */
export function sestavi(v: Vnos, p: Pak): string {
  const [s, r, o] = [v.skatle.trim(), v.vrecke.trim(), v.ostanek.trim()];
  if (!s && !r && !o) return "";
  // neveljaven vnos ostane neštevilo, da ga strežnik zavrne (ne postane tiho 0)
  if (![s, r, o].every((x) => /^\d*$/.test(x))) return `${s}+${r}+${o}`;
  return String(Number(s || 0) * (p.vSkatli ?? 0) + Number(r || 0) * (p.vVrecki ?? 0) + Number(o || 0));
}

/** »2 škatli + 1 vrečka + 3«, »1 škatla«, »3« (manj kot vrečka); brez stopenj null. */
export function zapisSkatel(n: number, p: Pak, S: BesedilaSkatel): string | null {
  if (!imaStopnje(p)) return null;
  const { skatel, vrecek, ostanek } = razdeli(n, p);
  if (skatel === 0 && vrecek === 0) return String(n);
  return [skatel && S.stevilo(skatel), vrecek && S.steviloVrecek(vrecek), ostanek && String(ostanek)].filter(Boolean).join(" + ");
}

/** Dodatek k obstoječemu številu: » (2 škatli + 3)«; prazen, če ni stopenj ali je manj kot ena vrečka/škatla. */
export function vOklepaju(n: number, p: Pak, S: BesedilaSkatel): string {
  const najmanj = Math.min(...[p.vSkatli, p.vVrecki].filter(velja));
  return imaStopnje(p) && n >= najmanj ? ` (${zapisSkatel(n, p, S)})` : "";
}

/** Začetni vnos iz shranjenega števila (ničelne stopnje ostanejo prazne). */
export function vnosOd(n: number, p: Pak): Vnos {
  const { skatel, vrecek, ostanek } = razdeli(n, p);
  return { skatle: String(skatel || ""), vrecke: String(vrecek || ""), ostanek: String(ostanek || "") };
}

/** Velikost vrečke, če se škatla vpisuje v vrečkah (shranjeno ostane v kosih); sicer null. */
export function vrecaZaSkatlo(kosov: string, vSkatli: string): number | null {
  const v = Number(kosov.trim());
  return Number.isInteger(v) && v > 0 && Number(vSkatli.trim() || 0) % v === 0 ? v : null;
}
