import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { PostgresPodatki } from "./index";
import { lokalniOdjemalec } from "../lokalno";
import { pogodbaPodatkov } from "../pogodba";
import { pripraviProdukcijo, vnesiTestnePodatke } from "../zacetni-podatki";

// Testi tečejo na pravem Postgresu (PGlite v pomnilniku) z istimi
// migracijami, kot jih bo programer zagnal v Supabase.
const mapa = join(process.cwd(), "supabase", "migrations");
const migracije = readdirSync(mapa)
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .map((f) => readFileSync(join(mapa, f), "utf8"));

const prazna = async () => new PostgresPodatki(await lokalniOdjemalec(":memory:"));

pogodbaPodatkov("Postgres", async () => {
  const p = await prazna();
  await vnesiTestnePodatke(p);
  return p;
});

describe("število poizvedb", () => {
  it("receptiPoIdih porabi enako poizvedb za 1 in za več receptov", async () => {
    let stevilo = 0;
    const odjemalec = await lokalniOdjemalec(":memory:");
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

describe("obremenitev osveževanja plana", () => {
  it("podpis je kratek, branje zaloge pa lažje od branja rezultatov (60 receptov, 500 izvedb)", async () => {
    let bajtov = 0;
    let poizvedb = 0;
    const odjemalec = await lokalniOdjemalec(":memory:");
    const p = new PostgresPodatki({
      ...odjemalec,
      q: (async (sql: string, params?: unknown[]) => {
        const r = await odjemalec.q(sql, params);
        poizvedb++;
        bajtov += JSON.stringify(r).length;
        return r;
      }) as typeof odjemalec.q,
    });
    await vnesiTestnePodatke(p);
    const u = (await p.seznamUporabnikov())[0];
    const prvi = (await p.receptPoId((await p.seznamReceptov())[0].id))!;
    const idji = [prvi.id];
    for (let i = 0; i < 59; i++) idji.push((await p.shraniRecept({ ...prvi, ime: `Kopija ${i}`, stevilka: 900 + i }, u.id)).id);
    const zacetek = Date.now() - 86_400_000 * 100;
    for (let i = 0; i < 500; i++) {
      const id = await p.ustvariIzvedbo({
        uporabnikId: u.id, receptId: idji[i % idji.length], receptVerzija: 1, planNalogaId: null, faktor: 1,
        narocilo: { nacin: "sarze", sarze: 1, kosi: {} }, planiranoG: 1000, zacetek: zacetek + i * 60_000,
      });
      await p.shraniIzracunIzvedbe(id, {
        uporabnikId: u.id, status: "koncano", konec: zacetek + i * 60_000 + 600_000, izplenKosi: { omacnica: 10 }, izplenG: 900, izplenPct: 90,
        komentar: null, koraki: [{ korakSt: null, faza: "priprava", zacetek: zacetek + i * 60_000, konec: zacetek + i * 60_000 + 1000, kkt: null }],
        pavze: [], odstopanja: [],
      });
    }
    const izmeri = async (fn: () => Promise<unknown>) => {
      bajtov = 0;
      poizvedb = 0;
      await fn();
      return { bajtov, poizvedb };
    };
    const vse = { od: "1970-01-01T00:00:00.000Z", do_: "9999-01-01T00:00:00.000Z", uporabnikId: null, receptId: null };
    const podpis = await izmeri(() => p.podpisPlana("2026-12-14"));
    const prej = await izmeri(() => p.koncaneIzvedbe(vse));
    const potem = await izmeri(() => p.izvedbeZaZalogo());
    console.log("izmerjeno (preverjanje podpisa | zaloga prej | zaloga potem):", podpis, prej, potem);
    expect(podpis.poizvedb).toBe(1);
    expect(podpis.bajtov).toBeLessThan(100);
    expect(await p.izvedbeZaZalogo()).toHaveLength(500);
    expect(potem.bajtov).toBeLessThan(prej.bajtov / 3);
  }, 120_000);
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

describe("embalaža, vpisana mimo aplikacije", () => {
  it("verzija recepta brez embalaže jo vzame iz tabele (sicer so količine po embalaži 0)", async () => {
    const odjemalec = await lokalniOdjemalec(":memory:");
    const p = new PostgresPodatki(odjemalec);
    await vnesiTestnePodatke(p);
    const r = (await p.receptPoId((await p.seznamReceptov())[0].id))!;
    await odjemalec.q("update recept_verzije set vsebina = vsebina - 'embalaza' where recept_id = $1", [r.id]);
    expect((await p.receptVerzija(r.id, r.trenutnaVerzija))!.embalaza).toEqual(r.embalaza);
  });
});
