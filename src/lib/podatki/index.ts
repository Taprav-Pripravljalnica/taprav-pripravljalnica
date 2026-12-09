import "server-only";
import { join } from "node:path";
import type { Podatki } from "./vmesnik";
import { pripraviProdukcijo, vnesiTestnePodatke } from "./zacetni-podatki";

export type { Podatki } from "./vmesnik";
export * from "./tipi";

/**
 * Vrne podatkovno plast. Izbira se z okoljsko spremenljivko PODATKI:
 *  - "lokalno" (privzeto): SQLite datoteka v mapi lokalni-podatki/ s testnimi podatki
 *  - "supabase": Supabase Postgres prek DATABASE_URL (glej PREDAJA.md)
 */
let primerek: Promise<Podatki> | undefined;

export function podatki(): Promise<Podatki> {
  primerek ??= ustvari().catch((e) => {
    primerek = undefined; // naslednjič poskusi znova
    throw e;
  });
  return primerek;
}

async function ustvari(): Promise<Podatki> {
  const vir = process.env.PODATKI ?? "lokalno";
  if (vir === "lokalno") {
    const { LokalniPodatki } = await import("./lokalno");
    const pot = process.env.LOKALNA_BAZA ?? join(process.cwd(), "lokalni-podatki", "pripravljalnica.db");
    const p = new LokalniPodatki(pot);
    await vnesiTestnePodatke(p);
    return p;
  }
  if (vir === "supabase") {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("Manjka DATABASE_URL (glej PREDAJA.md).");
    const [{ PostgresPodatki }, { postgresOdjemalec }] = await Promise.all([
      import("./postgres"),
      import("./postgres/povezava"),
    ]);
    const p = new PostgresPodatki(postgresOdjemalec(url));
    await pripraviProdukcijo(p, process.env);
    return p;
  }
  throw new Error(`Neznan vir podatkov: PODATKI=${vir}. Dovoljeno: lokalno, supabase.`);
}
