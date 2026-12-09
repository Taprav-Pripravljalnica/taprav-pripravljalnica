import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
process.env.LOKALNA_BAZA = ":memory:";

const { podatki } = await import("@/lib/podatki");
const s = await import("./izvedbe-streznik");

const MIN = 60_000;
let zap = 0;
const dog = (cas: number, v: Record<string, unknown>) => ({ id: randomUUID(), zapSt: ++zap, cas, ...v });

describe("izvedba na strežniku (lokalna baza)", () => {
  let ana: Awaited<ReturnType<Awaited<ReturnType<typeof podatki>>["uporabnikPoId"]>>;
  let marko: typeof ana;
  let receptId: string;

  beforeAll(async () => {
    const p = await podatki();
    const u = await p.seznamUporabnikov();
    ana = u.find((x) => x.ime === "Ana")!;
    marko = u.find((x) => x.ime === "Marko")!;
    receptId = (await p.seznamReceptov())[0].id;
  });

  it("cel recept: začetek, koraki, zaključek z izplenom", async () => {
    const id = await s.zacniIzvedbo(ana!, receptId, { nacin: "sarze", sarze: 1, kosi: { vrecka_kt: 5 } });
    const { izvedba, recept } = await s.naloziIzvedbo(ana!, id);
    expect(izvedba.planiranoG).toBe(17220);
    expect(recept.koraki).toHaveLength(6);

    // dogodki, ki so čakali (naprava brez povezave): obdržijo čas naprave
    const t = izvedba.zacetek;
    await s.zapisiDogodke(ana!, id, [
      dog(t + 5 * MIN - 60 * MIN, { vrsta: "zacni_delo" }), // pred začetkom -> popravljeno na začetek
    ]);
    const ostali = [
      dog(Date.now(), { vrsta: "zacni_korak", korakSt: 0, faza: "delo" }),
      dog(Date.now(), { vrsta: "koncaj_korak", korakSt: 0, kkt: [] }),
      dog(Date.now(), { vrsta: "zakljucek" }),
      dog(Date.now(), { vrsta: "koncaj", izplenKosi: { vrecka_kt: 5, omacnica: 240 }, izplenG: null, komentar: "Vse OK" }),
    ];
    expect((await s.zapisiDogodke(ana!, id, ostali)).stanje).toBe("koncano");
    // ponovno pošiljanje istih dogodkov ne podvoji ničesar
    await s.zapisiDogodke(ana!, id, ostali);

    const p = await podatki();
    const koncana = (await p.izvedbaPoId(id))!;
    expect(koncana.status).toBe("koncano");
    expect(koncana.izplenG).toBe(17000);
    expect(koncana.izplenPct).toBe(98.7);
    expect(koncana.komentar).toBe("Vse OK");
    expect(await p.dogodkiIzvedbe(id)).toHaveLength(5);
    expect((await p.zadnjaIzvedbaRecepta(receptId))?.id).toBe(id);
  });

  it("drug uporabnik ne more pisati v tujo izvedbo", async () => {
    const id = await s.zacniIzvedbo(ana!, receptId, { nacin: "sarze", sarze: 1, kosi: {} });
    await expect(s.zapisiDogodke(marko!, id, [])).rejects.toThrow(/ne obstaja/);
    await expect(s.naloziIzvedbo(marko!, id)).rejects.toThrow();
    // naenkrat je aktivna samo ena naloga – to izvedbo prekličemo
    await s.zapisiDogodke(ana!, id, [dog(Date.now(), { vrsta: "preklici" })]);
  });

  it("zavrne neveljavne dogodke in odpise", async () => {
    const id = await s.zacniIzvedbo(ana!, receptId, { nacin: "sarze", sarze: 1, kosi: {} });
    await expect(s.zapisiDogodke(ana!, id, [{ vrsta: "zbrisi_vse" }])).rejects.toThrow(/Neveljaven/);
    await expect(
      s.dodajOdpisIzvedbe(ana!, id, { izdelekAliSurovina: "Majoneza", kolicina: 0, enota: "g", razlog: "napaka", opomba: "" }),
    ).rejects.toThrow();
    const o = await s.dodajOdpisIzvedbe(ana!, id, {
      izdelekAliSurovina: "Majoneza",
      kolicina: 120,
      enota: "g",
      razlog: "napaka",
      opomba: "",
    });
    expect(o.izvedbaId).toBe(id);
    expect((await s.naloziIzvedbo(ana!, id)).odpisi).toHaveLength(1);
  });

  it("odprte izvedbe uporabnika", async () => {
    const p = await podatki();
    const odprte = await p.odprteIzvedbeUporabnika(ana!.id);
    expect(odprte.every((i) => i.status !== "koncano")).toBe(true);
    expect(odprte.length).toBeGreaterThan(0);
  });
});
