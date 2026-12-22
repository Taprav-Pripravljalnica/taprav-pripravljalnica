import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { join } from "node:path";
import type { Podatki } from "./vmesnik";
import { pripraviProdukcijo, vnesiTestnePodatke } from "./zacetni-podatki";

export type { Podatki } from "./vmesnik";
export * from "./tipi";

/**
 * Vrne podatkovno plast. Izbira se z okoljsko spremenljivko PODATKI:
 *  - "lokalno" (privzeto): Postgres na tem računalniku (PGlite), mapa lokalni-podatki/baza/, s testnimi podatki
 *  - "supabase": Supabase Postgres prek DATABASE_URL (glej PREDAJA.md)
 */
let primerek: Promise<Podatki> | undefined;
const transakcija = new AsyncLocalStorage<Podatki>();

export function podatki(): Promise<Podatki> {
  const vToku = transakcija.getStore();
  if (vToku) return Promise.resolve(vToku);
  primerek ??= ustvari().catch((e) => {
    primerek = undefined; // naslednjič poskusi znova
    throw e;
  });
  return primerek;
}

/**
 * Vsi vpisi v `fn` uspejo skupaj ali pa se ne zapiše nobeden. Znotraj `fn` vedno znova pokliči podatki():
 * primerek, dobljen pred transakcijo, piše mimo nje.
 */
export async function vTransakciji<T>(fn: (p: Podatki) => Promise<T>): Promise<T> {
  return (await podatki()).transakcija((p) => transakcija.run(p, () => fn(p)));
}

async function ustvari(): Promise<Podatki> {
  const vir = process.env.PODATKI ?? "lokalno";
  if (vir !== "lokalno" && vir !== "supabase") {
    throw new Error(`Neznan vir podatkov: PODATKI=${vir}. Dovoljeno: lokalno, supabase.`);
  }
  const { PostgresPodatki } = await import("./postgres");
  if (vir === "lokalno") {
    const { lokalniOdjemalec } = await import("./lokalno");
    const pot = process.env.LOKALNA_BAZA ?? join(process.cwd(), "lokalni-podatki", "baza");
    const p = new PostgresPodatki(await lokalniOdjemalec(pot));
    await vnesiTestnePodatke(p);
    return p;
  }
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Manjka DATABASE_URL (glej PREDAJA.md).");
  const { postgresOdjemalec } = await import("./postgres/povezava");
  const p = new PostgresPodatki(postgresOdjemalec(url));
  await pripraviProdukcijo(p, process.env);
  return p;
}
