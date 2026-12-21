import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PostgresPodatki } from "./index";
import { postgresOdjemalec } from "./povezava";
import { vnesiTestnePodatke } from "../zacetni-podatki";

// Preizkus pravega gonilnika (postgres.js prek omrežja), kot bo tekel na
// Vercelu s Supabase – tu proti Postgresu (PGlite) na tem računalniku.
// Testni strežnik PGlite ne zmore več sočasnih povezav, zato tu max: 1.
const mapa = join(process.cwd(), "supabase", "migrations");
const PORT = 54329;
let streznik: PGLiteSocketServer;

beforeAll(async () => {
  const db = new PGlite();
  for (const f of readdirSync(mapa).filter((x) => x.endsWith(".sql")).sort()) await db.exec(readFileSync(join(mapa, f), "utf8"));
  streznik = new PGLiteSocketServer({ db, port: PORT, host: "127.0.0.1", maxConnections: 10 });
  await streznik.start();
});

afterAll(async () => {
  await streznik?.stop();
});

describe("povezava na Postgres (postgres.js)", () => {
  it("testni podatki, recept s prevodi, transakcija, JSON in seznami", async () => {
    const p = new PostgresPodatki(postgresOdjemalec(`postgres://postgres:postgres@127.0.0.1:${PORT}/postgres`, { max: 1 }));
    await vnesiTestnePodatke(p);
    const u = await p.seznamUporabnikov();
    expect(u).toHaveLength(5);
    const [{ id }] = await p.seznamReceptov();
    const r = (await p.receptPoId(id))!;
    expect(r.alergeni).toEqual(["mleko", "jajca", "gorčica"]);
    expect(r.koraki[1].kkt).toHaveLength(2);
    const v2 = await p.shraniRecept({ ...r, prevodi: { en: { ime: "Herb sauce" } } }, u[0].id, id);
    expect(v2.trenutnaVerzija).toBe(2);
    expect(v2.prevodi?.en?.ime).toBe("Herb sauce");
    expect((await p.uporabnikPoPinu("3333"))?.ime).toBe("Ana");
    // seznam id-jev gre kot JSON (ne dvakrat zavit niz)
    expect((await p.receptiPoIdih([id, id])).get(id)).toEqual(await p.receptPoId(id));
    expect((await p.receptiPoIdih([])).size).toBe(0);
    const n = await p.dodajPlanNalogo({ datum: "2026-12-14", receptId: id, besedilo: null, narocilo: { nacin: "sarze", sarze: 1, kosi: {} }, opomba: null });
    expect(await p.prevzemiNalogo(n, u[0].id)).toBe(true);
    expect((await p.planNaloge("2026-12-14", "2026-12-14"))[0].narocilo).toEqual({ nacin: "sarze", sarze: 1, kosi: {} });
    await p.dodajTezavo({ uporabnikId: u[0].id, opis: "Ne dela", zaslon: "/", element: null, elementPot: null, naprava: "", velikost: "", jezik: "sl", razlicica: "", napake: ["a", 'b "c"'] });
    expect((await p.odprteTezave())[0].napake).toEqual(["a", 'b "c"']);
    await p.dodajNapako({ uporabnikId: u[0].id, zaslon: "/", sporocilo: "Error: Sesuto [abc]", naprava: "", velikost: "", razlicica: "" });
    expect((await p.odprteNapake())[0].sporocilo).toBe("Error: Sesuto [abc]");

    // štetje zaloge (obhod, inventura) se mora vrniti kot seznam, ne kot besedilo
    const vrstica = { receptId: id, embalazaKljuc: r.embalaza[0].kljuc, kolicina: 4 };
    const obhod = await p.dodajPlanNalogo({ datum: "2026-12-14", vrsta: "obhod", receptId: null, besedilo: "Obhod", narocilo: null, opomba: null });
    expect(await p.shraniStetje(obhod, { cas: 1000, vrstice: [vrstica] })).toBe(true);
    expect(await p.stetja()).toEqual([{ cas: 1000, vrstice: [vrstica] }]);
    const vnos = {
      cas: 2000, vrsta: "inventura" as const, potrditevId: null,
      surovine: [{ surovinaId: (await p.seznamSurovin())[0].id, kolicina: 2500, izracunano: null }],
      izdelki: [{ ...vrstica, izracunano: 3 }],
    };
    expect(await p.shraniZalogaVnos(vnos, u[0].id)).toBe(true);
    expect(await p.zalogaVnosi()).toEqual([vnos]);

    const izvedba = await p.ustvariIzvedbo({
      uporabnikId: u[0].id, receptId: id, receptVerzija: 2, planNalogaId: n, faktor: 1,
      narocilo: { nacin: "sarze", sarze: 1, kosi: {} }, planiranoG: 1000, zacetek: 1000,
    });
    await p.razveljaviIzvedbeNaloge(n, u[0].id);
    expect((await p.dogodkiIzvedbe(izvedba))[0].podatki).toEqual({ kdo: u[0].id });

    const fiksna = await p.dodajFiksno({ danVTednu: 1, receptId: id, besedilo: null, narocilo: null, opomba: null });
    await p.dodajIzFiksne((await p.seznamFiksnih())[0], "2031-03-03");
    expect(await p.fiksneNaDneh("2031-03-03", "2031-03-09")).toEqual(new Set([`${fiksna}|2031-03-03`]));
  }, 120_000);
});
