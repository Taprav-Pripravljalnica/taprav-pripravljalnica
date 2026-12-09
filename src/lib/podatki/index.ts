import "server-only";
import { join } from "node:path";
import type { Podatki } from "./vmesnik";

export type { Podatki } from "./vmesnik";
export * from "./tipi";

/**
 * Vrne podatkovno plast. Izbira se z okoljsko spremenljivko PODATKI:
 *  - "lokalno" (privzeto): SQLite datoteka v mapi lokalni-podatki/
 *  - "supabase": Supabase (doda programer, glej PREDAJA.md)
 */
let primerek: Promise<Podatki> | undefined;

export function podatki(): Promise<Podatki> {
  primerek ??= ustvari();
  return primerek;
}

async function ustvari(): Promise<Podatki> {
  const vir = process.env.PODATKI ?? "lokalno";
  if (vir === "lokalno") {
    const { LokalniPodatki } = await import("./lokalno");
    const pot = process.env.LOKALNA_BAZA ?? join(process.cwd(), "lokalni-podatki", "pripravljalnica.db");
    return new LokalniPodatki(pot);
  }
  throw new Error(`Neznan vir podatkov: PODATKI=${vir}. Supabase izvedba še ni dodana.`);
}
