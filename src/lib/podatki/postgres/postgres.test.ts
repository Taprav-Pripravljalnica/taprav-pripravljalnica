import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PGlite, type Transaction } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { PostgresPodatki, type SqlOdjemalec } from "./index";
import { pogodbaPodatkov } from "../pogodba";
import { pripraviProdukcijo, vnesiTestnePodatke } from "../zacetni-podatki";

// Testi tečejo na pravem Postgresu (PGlite v pomnilniku) z istimi
// migracijami, kot jih bo programer zagnal v Supabase.
const mapa = join(process.cwd(), "supabase", "migrations");
const migracije = readdirSync(mapa)
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .map((f) => readFileSync(join(mapa, f), "utf8"));

function ovij(db: PGlite | Transaction): SqlOdjemalec {
  return {
    q: async (sql, params = []) => (await db.query(sql, params)).rows as never,
    transakcija: async (fn) => ("transaction" in db ? db.transaction((tx) => fn(ovij(tx))) : fn(ovij(db))),
  };
}

async function prazna() {
  const db = new PGlite();
  for (const m of migracije) await db.exec(m);
  return new PostgresPodatki(ovij(db));
}

pogodbaPodatkov("supabase (Postgres)", async () => {
  const p = await prazna();
  await vnesiTestnePodatke(p);
  return p;
});

describe("prvi zagon v produkciji", () => {
  it("ustvari prvega admina iz okoljskih spremenljivk in po želji testni recept", async () => {
    const p = await prazna();
    const env = { ZACETNI_ADMIN_IME: "Jaka", ZACETNI_ADMIN_PIN: "4321", VNESI_TESTNI_RECEPT: "da" };
    await pripraviProdukcijo(p, env);
    await pripraviProdukcijo(p, env); // drugič se nič ne zgodi
    const u = await p.seznamUporabnikov();
    expect(u).toHaveLength(1);
    expect(u[0]).toMatchObject({ ime: "Jaka", vloga: "admin" });
    expect((await p.uporabnikPoPinu("4321"))?.id).toBe(u[0].id);
    expect(await p.seznamReceptov()).toHaveLength(1);
  });

  it("brez nastavitev ne ustvari ničesar", async () => {
    const p = await prazna();
    await pripraviProdukcijo(p, {});
    expect(await p.seznamUporabnikov()).toHaveLength(0);
    expect(await p.seznamReceptov()).toHaveLength(0);
  });
});
