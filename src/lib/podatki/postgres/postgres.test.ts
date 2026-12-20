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

describe("število poizvedb", () => {
  it("receptiPoIdih porabi enako poizvedb za 1 in za več receptov", async () => {
    const db = new PGlite();
    for (const m of migracije) await db.exec(m);
    let stevilo = 0;
    const odjemalec = ovij(db);
    const p = new PostgresPodatki({ ...odjemalec, q: (sql, params) => (stevilo++, odjemalec.q(sql, params)) });
    await vnesiTestnePodatke(p);
    const u = (await p.seznamUporabnikov())[0];
    const prvi = (await p.receptPoId((await p.seznamReceptov())[0].id))!;
    const ostali = [];
    for (let i = 0; i < 2; i++) ostali.push((await p.shraniRecept({ ...prvi, ime: `Kopija ${i}`, stevilka: 900 + i }, u.id)).id);
    const poizvedb = async (ids: string[]) => {
      stevilo = 0;
      await p.receptiPoIdih(ids);
      return stevilo;
    };
    const ena = await poizvedb([prvi.id]);
    expect(ena).toBeLessThanOrEqual(7);
    expect(await poizvedb([prvi.id, ...ostali])).toBe(ena);
    expect(await poizvedb([])).toBe(0);
  });
});

describe("migracija surovin", () => {
  it("obstoječe sestavine poveže s surovinami po imenu", async () => {
    const db = new PGlite();
    const [m1, m2, m3, ...ostale] = migracije;
    await db.exec(m1);
    await db.exec(m2);
    await db.exec(`
      insert into recepti (id, ime, osnovna_sarza_g) values ('00000000-0000-4000-8000-000000000001', 'Test', 1000);
      insert into sestavine (recept_id, kljuc, ime, kolicina_g) values
        ('00000000-0000-4000-8000-000000000001', 'sol', 'Sol', 10),
        ('00000000-0000-4000-8000-000000000001', 'sol2', 'SOL', 5),
        ('00000000-0000-4000-8000-000000000001', 'poper', 'Poper', 2);
    `);
    await db.exec(m3);
    for (const m of ostale) await db.exec(m);
    const sur = await db.query<{ ime: string }>("select ime from surovine order by ime");
    expect(sur.rows.map((r) => r.ime.toLowerCase())).toEqual(["poper", "sol"]);
    const brez = await db.query("select * from sestavine where surovina_id is null");
    expect(brez.rows).toHaveLength(0);
  });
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
