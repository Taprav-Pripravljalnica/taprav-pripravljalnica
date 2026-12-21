import { PRAVICE, type Pravica, type Uporabnik } from "@/lib/podatki/tipi";

// Pravice po osebi (Dopolnilo 2). Admin ima vse pravice vedno,
// uporabnik samo tiste, ki mu jih je vklopil admin. Brez strežniških uvozov,
// da jo lahko uporabijo tudi zasloni v brskalniku (skrivanje gumbov).

/** Obdrži samo znane pravice, brez dvojnikov, v stalnem vrstnem redu. */
export function ocistiPravice(vhod: unknown): Pravica[] {
  const seznam = Array.isArray(vhod) ? vhod : [];
  return PRAVICE.filter((p) => seznam.includes(p));
}

/** Izplen končane naloge z receptom lahko popravi, kdor jo je naredil, in admin (strežnik še enkrat preveri). */
export function smePopravitiIzplen(
  n: { status: string; receptId: string | null; vrsta?: string | null; prevzelId: string | null; koncalId: string | null },
  u: Pick<Uporabnik, "id" | "vloga"> | null | undefined,
): boolean {
  if (!u || n.status !== "koncano" || !n.receptId || n.vrsta) return false;
  return u.vloga === "admin" || n.prevzelId === u.id || n.koncalId === u.id;
}

export function imaPravico(u: Pick<Uporabnik, "vloga" | "pravice"> | null | undefined, pravica: Pravica): boolean {
  if (!u) return false;
  return u.vloga === "admin" || u.pravice.includes(pravica);
}
