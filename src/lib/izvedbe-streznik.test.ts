import { randomUUID } from "node:crypto";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { predolgCas } from "./standard";

vi.mock("server-only", () => ({}));
process.env.LOKALNA_BAZA = ":memory:";

const { podatki } = await import("@/lib/podatki");
const s = await import("./izvedbe-streznik");
const { PostgresPodatki } = await import("@/lib/podatki/postgres");
const { rezultati, preberiFilter } = await import("./rezultati-streznik");

const MIN = 60_000;
// izplen, ki ga vpiše oseba (plan ni privzet); recept testa ima embalažo vrecka_kt in omacnica
const VNOS = { izplenKosi: { vrecka_kt: 5, omacnica: 240 } };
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

  it("večdnevni recept: čez noč ga lahko nadaljuje druga oseba, sredi dela pa ne", async () => {
    const p = await podatki();
    const osnova = (await p.receptPoId(receptId))!;
    const k = { ...osnova.koraki[0], pogoj: null, predTem: [], vzporedno: [], tip: "aktivno" as const };
    const { id } = await p.shraniRecept(
      { ...osnova, ime: "Falafel test", stevilka: null, koraki: [{ ...k, kljuc: "namoci", cakanjeDlje: true }, { ...k, kljuc: "peka", cakanjeDlje: false }] },
      ana!.id,
    );
    const nalogaId = await p.dodajPlanNalogo({ datum: "2031-03-03", receptId: id, besedilo: null, opomba: null, narocilo: { nacin: "sarze", sarze: 1, kosi: {} } });
    const izv = await s.zacniIzvedbo(ana!, id, { nacin: "sarze", sarze: 1, kosi: {} }, nalogaId);
    await s.zapisiDogodke(ana!, izv, [dog(Date.now(), { vrsta: "zacni_delo" }), dog(Date.now(), { vrsta: "zacni_korak", korakSt: 0, faza: "delo" })]);
    // navaden premor sredi dneva: recepta ni mogoče prevzeti
    await s.zapisiDogodke(ana!, izv, [dog(Date.now(), { vrsta: "pavza", tip: "pavza" })]);
    expect((await s.nalogeZaNadaljevanje([nalogaId])).size).toBe(0);
    await expect(s.nadaljujCezNoc(marko!, nalogaId)).rejects.toThrow(/medtem/);
    await s.zapisiDogodke(ana!, izv, [dog(Date.now(), { vrsta: "nadaljuj" })]);
    // »Za danes končano«
    await s.zapisiDogodke(ana!, izv, [
      dog(Date.now(), { vrsta: "koncaj_korak", korakSt: 0, kkt: [] }),
      dog(Date.now(), { vrsta: "zacni_korak", korakSt: 1, faza: "delo" }),
      dog(Date.now(), { vrsta: "pavza", tip: "pavza" }),
    ]);
    expect((await s.nalogeZaNadaljevanje([nalogaId])).size).toBe(1);
    expect(await s.nadaljujCezNoc(marko!, nalogaId)).toBe(izv);
    expect((await p.planNalogaPoId(nalogaId))!.prevzelId).toBe(marko!.id);
    await expect(s.naloziIzvedbo(ana!, izv)).rejects.toThrow(/ne obstaja/);
    // Marko nadaljuje in konča
    await s.zapisiDogodke(marko!, izv, [dog(Date.now(), { vrsta: "nadaljuj" })]);
    await expect(s.nadaljujCezNoc(ana!, nalogaId)).rejects.toThrow(/medtem/);
    const konec = await s.zapisiDogodke(marko!, izv, [dog(Date.now(), { vrsta: "zakljucek" }), dog(Date.now(), { vrsta: "koncaj", ...VNOS, izplenG: null, komentar: "" })]);
    expect(konec.stanje).toBe("koncano");
    expect((await p.planNalogaPoId(nalogaId))!.status).toBe("koncano");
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

  it("»Ni OK« zapiše odstopanje z besedilom KKT iz recepta; ponovno pošiljanje ne podvoji", async () => {
    const id = await s.zacniIzvedbo(ana!, receptId, { nacin: "sarze", sarze: 1, kosi: {} });
    const { recept } = await s.naloziIzvedbo(ana!, id);
    const d = [
      dog(Date.now(), { vrsta: "odstopanje", korakSt: null, kktSt: 0, vrednost: null, narobe: "Umazano", ukrep: "Pomito" }),
      dog(Date.now(), { vrsta: "odstopanje", korakSt: 1, kktSt: 1, vrednost: 8, narobe: "Slano", ukrep: "Popravljeno" }),
    ];
    await s.zapisiDogodke(ana!, id, d);
    await s.zapisiDogodke(ana!, id, [...d, dog(Date.now(), { vrsta: "preklici" })]);
    const vsa = (await (await podatki()).odstopanjaObdobja("2020-01-01T00:00:00Z", "2100-01-01T00:00:00Z")).filter((o) => o.izvedbaId === id);
    expect(vsa.map((o) => o.kkt).sort()).toEqual([recept.kktPredZacetkom[0], recept.koraki[1].kkt[1]].sort());
    expect(vsa.every((o) => o.uporabnikIme === "Ana")).toBe(true);
    // brez opisa ukrepa zapis ni mogoč
    expect(s.preveriDogodek(dog(1, { vrsta: "odstopanje", korakSt: 1, kktSt: 0, vrednost: null, narobe: "x", ukrep: " " }))).toBeNull();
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
      s.dodajOdpisIzvedbe(ana!, id, { vrsta: "drugo", id: null, ime: "Majoneza", kolicina: 0, enota: "g", razlog: "napaka", opomba: "" }),
    ).rejects.toThrow();
    const o = await s.dodajOdpisIzvedbe(ana!, id, {
      vrsta: "drugo",
      id: null,
      ime: "Majoneza",
      kolicina: 120,
      enota: "g",
      razlog: "napaka",
      opomba: "",
    });
    expect(o.izvedbaId).toBe(id);
    expect((await s.naloziIzvedbo(ana!, id)).odpisi).toHaveLength(1);
  });

  it("ena aktivna naloga: druga šele, ko je prva na čakanju; med premorom ni aktivna", async () => {
    const narocilo = { nacin: "sarze", sarze: 1, kosi: {} } as const;
    const a = await s.zacniIzvedbo(marko!, receptId, narocilo);
    await s.zapisiDogodke(marko!, a, [dog(Date.now(), { vrsta: "pavza", tip: "pavza" })]);
    expect(await s.aktivnaIzvedba(marko!)).toBeNull();
    await s.zapisiDogodke(marko!, a, [dog(Date.now(), { vrsta: "nadaljuj" })]);
    await expect(s.zacniIzvedbo(marko!, receptId, narocilo)).rejects.toThrow(/Že delaš/);
    await s.zapisiDogodke(marko!, a, [dog(Date.now(), { vrsta: "pavza", tip: "pavza" })]);

    await s.zapisiDogodke(marko!, a, [
      dog(Date.now(), { vrsta: "nadaljuj" }),
      dog(Date.now(), { vrsta: "na_cakanje", minut: 30, razlog: "hlajenje" }),
    ]);
    const b = await s.zacniIzvedbo(marko!, receptId, narocilo);
    expect((await s.aktivnaIzvedba(marko!, a))?.id).toBe(b); // a ne sme naprej, dokler teče b
    await s.zapisiDogodke(marko!, b, [dog(Date.now(), { vrsta: "na_cakanje", minut: 10, razlog: "" })]);
    expect(await s.aktivnaIzvedba(marko!, a)).toBeNull();
  });

  it("premor za nazaj se začne ob zadnjem dogodku na strežniku, ne po uri naprave", async () => {
    const sara = (await (await podatki()).seznamUporabnikov()).find((x) => x.ime === "Sara")!;
    const id = await s.zacniIzvedbo(sara, receptId, { nacin: "sarze", sarze: 1, kosi: {} });
    await s.zapisiDogodke(sara, id, [dog(Date.now(), { vrsta: "zacni_delo" })]);
    const zadnji = (await s.naloziIzvedbo(sara, id)).dnevnik.at(-1)!.cas;
    // naprava pošlje lažen čas (3 ure naprej)
    await s.zapisiDogodke(sara, id, [dog(Date.now() + 180 * MIN, { vrsta: "pavza", tip: "pavza", zaNazaj: true }), dog(Date.now(), { vrsta: "nadaljuj" })]);
    const { dnevnik } = await s.naloziIzvedbo(sara, id);
    expect(dnevnik.find((d) => d.vrsta === "pavza")).toMatchObject({ zaNazaj: true, cas: zadnji });
    await expect(s.zapisiDogodke(marko!, id, [dog(Date.now(), { vrsta: "pavza", tip: "pavza", zaNazaj: true })])).rejects.toThrow();
    await s.zapisiDogodke(sara, id, [dog(Date.now(), { vrsta: "preklici" })]);
  });

  it("količina iz plana velja, tudi če naprava pošlje drugo", async () => {
    const p = await podatki();
    const sara = (await p.seznamUporabnikov()).find((x) => x.ime === "Sara")!;
    const nalogaId = await p.dodajPlanNalogo({
      datum: "2031-03-03",
      receptId,
      besedilo: null,
      narocilo: { nacin: "sarze", sarze: 2, kosi: {} },
      opomba: null,
    });
    const id = await s.zacniIzvedbo(sara, receptId, { nacin: "sarze", sarze: 1, kosi: {} }, nalogaId);
    expect((await p.izvedbaPoId(id))!.planiranoG).toBe(2 * 17220);

    // količina v planu, ki da 0 (embalaža, ki je v receptu ni več): velja izbrana
    const nic = await p.dodajPlanNalogo({
      datum: "2031-03-04",
      receptId,
      besedilo: null,
      narocilo: { nacin: "embalaza", kosi: { stara: 10 } },
      opomba: null,
    });
    await s.zapisiDogodke(sara, id, [dog(Date.now(), { vrsta: "pavza", tip: "pavza" })]);
    const druga = await s.zacniIzvedbo(sara, receptId, { nacin: "sarze", sarze: 1, kosi: {} }, nic);
    expect((await p.izvedbaPoId(druga))!.planiranoG).toBe(17220);
  });

  it("pozabljen »Končaj«: čas ne šteje – brez korakov, dnevnik in izplen ostaneta", async () => {
    const p = await podatki();
    const vodja = (await p.seznamUporabnikov()).find((x) => x.ime === "Vodja izmene")!;
    const id = await s.zacniIzvedbo(vodja, receptId, { nacin: "sarze", sarze: 1, kosi: {} });
    await s.zapisiDogodke(vodja, id, [
      dog(Date.now(), { vrsta: "zacni_korak", korakSt: 0, faza: "delo" }),
      dog(Date.now(), { vrsta: "zakljucek" }),
      dog(Date.now(), { vrsta: "koncaj", izplenKosi: { omacnica: 10 }, izplenG: null, komentar: "", casNeStej: true }),
    ]);
    const v = (await p.koncaneIzvedbe({ od: "2000-01-01T00:00:00Z", do_: "2100-01-01T00:00:00Z", uporabnikId: vodja.id, receptId: null }))[0];
    expect(v.koraki).toEqual([]);
    expect(v.izvedba.izplenG).toBeGreaterThan(0);
    expect(await p.dogodkiIzvedbe(id)).toHaveLength(3);
  });

  it("meja za predolg čas: 2× standard in vsaj 30 min čez, brez standarda 4 ure", () => {
    const M = 60_000;
    expect(predolgCas(50 * M, 20)).toBe(false); // 2× da, 30 min čez še ne
    expect(predolgCas(51 * M, 20)).toBe(true);
    expect(predolgCas(120 * M, 60)).toBe(false);
    expect(predolgCas(121 * M, 60)).toBe(true);
    expect(predolgCas(240 * M, null)).toBe(false);
    expect(predolgCas(241 * M, null)).toBe(true);
  });

  it("odprte izvedbe uporabnika", async () => {
    const p = await podatki();
    const odprte = await p.odprteIzvedbeUporabnika(ana!.id);
    expect(odprte.every((i) => i.status !== "koncano")).toBe(true);
    expect(odprte.length).toBeGreaterThan(0);
  });

  it("»Narejeno« brez aplikacije: v zalogo na dan iz plana, strošek dela po standardu, ni v Rezultatih", async () => {
    const p = await podatki();
    const nalogaId = await p.dodajPlanNalogo({
      vrsta: null, datum: "2026-01-05", receptId, besedilo: null, opomba: null,
      narocilo: { nacin: "sarze", sarze: 1, kosi: { vrecka_kt: 5 } },
    });
    await p.shraniNastavitve({ ...(await p.nastavitve()), urnaPostavkaEur: 12 }, ana!.id);
    const id = await s.narejenoBrezAplikacije(ana!, nalogaId, VNOS);

    const i = (await p.izvedbaPoId(id))!;
    expect(i).toMatchObject({ status: "koncano", izplenG: 17000 });
    expect(new Date(i.konec!).toISOString().slice(0, 10)).toBe("2026-01-05");
    expect((await p.planNalogaPoId(nalogaId))!.status).toBe("koncano");
    const posnetek = (await p.posnetkiStroskov([id]))[id].strosek as { planiran: { delo: number }; dejanski: { delo: number } };
    expect(posnetek.dejanski.delo).toBeGreaterThan(0);
    expect(posnetek.dejanski.delo).toBe(posnetek.planiran.delo);
    const r = await rezultati(ana!, preberiFilter({ od: "2026-01-01", do: "2026-01-31" }));
    expect(r.vrstice.map((v) => v.id)).not.toContain(id);
    await expect(s.narejenoBrezAplikacije(marko!, nalogaId, VNOS)).rejects.toThrow("končana");
  });

  it("izplen se vpiše: zaključek in »Narejeno« brez izplena strežnik zavrne, vpisan 0 velja", async () => {
    const p = await podatki();
    const nalogaId = await p.dodajPlanNalogo({
      vrsta: null, datum: "2026-01-09", receptId, besedilo: null, opomba: null,
      narocilo: { nacin: "sarze", sarze: 1, kosi: { vrecka_kt: 5 } },
    });
    await expect(s.narejenoBrezAplikacije(ana!, nalogaId, {})).rejects.toThrow(/Vpiši izplen/);
    await expect(s.narejenoBrezAplikacije(ana!, nalogaId, { izplenKosi: { vrecka_kt: 5 } })).rejects.toThrow(/Vpiši izplen/);
    expect((await p.planNalogaPoId(nalogaId))!.status).toBe("odprto");
    const id = await s.narejenoBrezAplikacije(ana!, nalogaId, { izplenKosi: { vrecka_kt: 0, omacnica: 0 } });
    expect((await p.izvedbaPoId(id))!).toMatchObject({ status: "koncano", izplenG: 0 });
  });

  it("zaključek izvedbe brez izplena je zavrnjen, nič se ne zapiše", async () => {
    const p = await podatki();
    const id = await p.ustvariIzvedbo({
      uporabnikId: ana!.id, receptId, receptVerzija: (await p.receptPoId(receptId))!.trenutnaVerzija, planNalogaId: null,
      faktor: 1, narocilo: { nacin: "sarze", sarze: 1, kosi: {} }, planiranoG: 17000, zacetek: Date.now(),
    });
    const brez = [dog(Date.now(), { vrsta: "koncaj", izplenKosi: null, izplenG: null, komentar: "" })];
    await expect(s.zapisiDogodke(ana!, id, brez)).rejects.toThrow(/Vpiši izplen/);
    expect((await p.dogodkiIzvedbe(id)).map((d) => d.vrsta)).not.toContain("koncaj");
    const nic = [dog(Date.now(), { vrsta: "koncaj", izplenKosi: { vrecka_kt: 0, omacnica: 0 }, izplenG: null, komentar: "" })];
    expect((await s.zapisiDogodke(ana!, id, nic)).stanje).toBe("koncano");
    expect((await p.izvedbaPoId(id))!.izplenG).toBe(0);
  });

  it("popravek izplena po koncu: nov vnos v dnevniku, izplen in strošek se preračunata; tuj ne sme, admin sme", async () => {
    const p = await podatki();
    const vodja = (await p.seznamUporabnikov()).find((x) => x.ime === "Vodja izmene")!;
    const nalogaId = await p.dodajPlanNalogo({
      vrsta: null, datum: "2026-01-07", receptId, besedilo: null, opomba: null,
      narocilo: { nacin: "sarze", sarze: 1, kosi: { vrecka_kt: 5 } },
    });
    const id = await s.narejenoBrezAplikacije(ana!, nalogaId, { izplenKosi: { vrecka_kt: 5, omacnica: 200 } });
    const prej = (await p.izvedbaPoId(id))!;
    const strosekPrej = (await p.posnetkiStroskov([id]))[id];

    await expect(s.popraviIzplen(marko!, nalogaId, { izplenKosi: { vrecka_kt: 5 } })).rejects.toThrow(/ne obstaja/);
    await expect(s.popraviIzplen(ana!, nalogaId, {})).rejects.toThrow(/Vpiši izplen/);

    await s.popraviIzplen(ana!, nalogaId, { izplenKosi: { vrecka_kt: 5, omacnica: 240, smet: 7 } });
    const potem = (await p.izvedbaPoId(id))!;
    expect(potem).toMatchObject({ status: "koncano", izplenG: 17000, izplenPct: 98.7 });
    expect(potem.izplenG).not.toBe(prej.izplenG);
    expect(potem.izplenKosi).toEqual({ vrecka_kt: 5, omacnica: 240 }); // samo embalaža iz recepta
    // dnevnik: stari »koncaj« ostane, popravek je nov vnos
    expect((await p.dogodkiIzvedbe(id)).map((d) => d.vrsta)).toEqual(["koncaj", "popravi_izplen"]);
    // strošek: nov posnetek z novim izplenom
    expect((await p.posnetkiStroskov([id]))[id]).not.toEqual(strosekPrej);
    // »Narejeno« ostane brez korakov: v Rezultatih še vedno ni
    const r = await rezultati(ana!, preberiFilter({ od: "2026-01-01", do: "2026-01-31" }));
    expect(r.vrstice.map((v) => v.id)).not.toContain(id);

    // admin popravi tuj izplen; nov izplen se dvakrat zapored ne podvoji
    await s.popraviIzplen(vodja, nalogaId, { izplenKosi: { vrecka_kt: 4, omacnica: 200 } });
    expect((await p.dogodkiIzvedbe(id)).map((d) => d.zapSt)).toEqual([1, 2, 3]);
    expect((await p.izvedbaPoId(id))!.izplenKosi).toEqual({ vrecka_kt: 4, omacnica: 200 });

    // razveljavljene izvedbe ni več mogoče popraviti
    await p.razveljaviIzvedbeNaloge(nalogaId, vodja.id);
    await expect(s.popraviIzplen(ana!, nalogaId, { izplenKosi: { vrecka_kt: 1 } })).rejects.toThrow(/ne obstaja/);
  });
});

describe("premor in zaključek", () => {
  it("med premorom se lahko začne druga naloga", async () => {
    const p = await podatki();
    const u = (await p.seznamUporabnikov()).find((x) => x.ime === "Jaka")!;
    const receptId = (await p.seznamReceptov())[0].id;
    const prva = await s.zacniIzvedbo(u, receptId, { nacin: "sarze", sarze: 1, kosi: {} });
    await expect(s.zacniIzvedbo(u, receptId, { nacin: "sarze", sarze: 1, kosi: {} })).rejects.toThrow(/premor/);
    await s.zapisiDogodke(u, prva, [dog(Date.now(), { vrsta: "pavza", tip: "pavza" })]);
    const druga = await s.zacniIzvedbo(u, receptId, { nacin: "sarze", sarze: 1, kosi: {} });
    // prva je še vedno na premoru, zato druge ne ovira; druga pa ovira prvo
    expect((await s.aktivnaIzvedba(u, prva))?.id).toBe(druga);
    expect(await s.aktivnaIzvedba(u, druga)).toBeNull();
  });

  it("zapuščena priprava istega recepta se ob novem začetku prekliče; začeto delo in druga naloga ostaneta", async () => {
    const p = await podatki();
    const u = (await p.seznamUporabnikov()).find((x) => x.ime === "Sara")!;
    const receptId = (await p.seznamReceptov())[0].id;
    const n = { nacin: "sarze", sarze: 1, kosi: {} } as const;
    const premor = () => dog(Date.now(), { vrsta: "pavza", tip: "pavza" });
    const status = async (id: string) => (await p.izvedbaPoId(id))!.status;
    for (const i of await p.odprteIzvedbeUporabnika(u.id)) await s.zapisiDogodke(u, i.id, [dog(Date.now(), { vrsta: "preklici" })]);

    const ogled = await s.zacniIzvedbo(u, receptId, n);
    await s.zapisiDogodke(u, ogled, [premor()]);
    const delo = await s.zacniIzvedbo(u, receptId, n);
    expect(await status(ogled)).toBe("preklicano");
    expect((await p.dogodkiIzvedbe(ogled)).map((d) => d.vrsta)).toEqual(["pavza", "preklici"]);

    await s.zapisiDogodke(u, delo, [dog(Date.now(), { vrsta: "zacni_delo" }), premor()]);
    const nova = await s.zacniIzvedbo(u, receptId, n);
    expect(await status(delo)).toBe("delo");

    // ista naloga iz plana: po vrnitvi nazaj se začne znova, naloga ostane moja
    await s.zapisiDogodke(u, nova, [premor()]);
    const nalogaId = await p.dodajPlanNalogo({ datum: "2031-04-04", receptId, besedilo: null, narocilo: null, opomba: null });
    const prva = await s.zacniIzvedbo(u, receptId, n, nalogaId);
    expect(await status(nova)).toBe("priprava");
    await s.zapisiDogodke(u, prva, [premor()]);
    const druga = await s.zacniIzvedbo(u, receptId, n, nalogaId);
    expect(await status(prva)).toBe("preklicano");
    expect(await status(druga)).toBe("priprava");
    expect((await p.planNalogaPoId(nalogaId))!.status).toBe("v_delu");
  });

  it("preveri pomočnike in odsotnost v zaključku", () => {
    const v = s.preveriDogodek(dog(1, {
      vrsta: "koncaj", izplenKosi: null, izplenG: 1, komentar: "",
      pomocniki: [{ id: "a", ime: "Marko", min: 20 }, { id: "b", ime: "Ana", min: null }, { id: "c", ime: "X", min: -5 }, "smet"],
      odsoten: { min: -1, korakSt: 0 },
    })) as { pomocniki?: unknown[]; odsoten?: unknown };
    expect(v.pomocniki).toEqual([{ id: "a", ime: "Marko", min: 20 }, { id: "b", ime: "Ana", min: null }]);
    expect(v.odsoten).toBeUndefined();
  });
});

describe("vpisi, ki sodijo skupaj, so atomarni", () => {
  const sarza = { nacin: "sarze", sarze: 1, kosi: {} } as const;
  afterEach(() => vi.restoreAllMocks());

  async function oseba(ime: string) {
    const p = await podatki();
    const u = (await p.seznamUporabnikov()).find((x) => x.ime === ime)!;
    for (const i of await p.odprteIzvedbeUporabnika(u.id)) await s.zapisiDogodke(u, i.id, [dog(Date.now(), { vrsta: "preklici" })]);
    return { p, u, receptId: (await p.seznamReceptov())[0].id };
  }
  const nalogaZa = (p: Awaited<ReturnType<typeof podatki>>, receptId: string, datum: string) =>
    p.dodajPlanNalogo({ vrsta: null, datum, receptId, besedilo: null, opomba: null, narocilo: sarza });
  const koncane = async (p: Awaited<ReturnType<typeof podatki>>, nalogaId: string) =>
    (await p.koncaneIzvedbe({ od: "2000-01-01T00:00:00Z", do_: "2100-01-01T00:00:00Z", uporabnikId: null, receptId: null })).filter(
      (v) => v.izvedba.planNalogaId === nalogaId,
    );

  it("zaključek: izpad pri nalogi v planu razveljavi tudi izvedbo; ponovna pošiljka popravi nalogo", async () => {
    const { p, u, receptId } = await oseba("Sara");
    const nalogaId = await nalogaZa(p, receptId, "2031-05-05");
    const id = await s.zacniIzvedbo(u, receptId, sarza, nalogaId);
    const dogodki = [
      dog(Date.now(), { vrsta: "zacni_delo" }),
      dog(Date.now(), { vrsta: "zakljucek" }),
      dog(Date.now(), { vrsta: "koncaj", izplenKosi: { omacnica: 10 }, izplenG: null, komentar: "" }),
    ];
    vi.spyOn(PostgresPodatki.prototype, "posodobiNalogo").mockRejectedValueOnce(new Error("povezava padla"));
    await expect(s.zapisiDogodke(u, id, dogodki)).rejects.toThrow("povezava padla");
    expect((await p.izvedbaPoId(id))!.status).toBe("priprava");
    expect((await p.planNalogaPoId(nalogaId))!.status).toBe("v_delu");

    expect((await s.zapisiDogodke(u, id, dogodki)).stanje).toBe("koncano");
    expect((await p.planNalogaPoId(nalogaId))!.status).toBe("koncano");
    expect(await p.dogodkiIzvedbe(id)).toHaveLength(3);
  });

  it("»Narejeno«: izpad pri zapisu izvedbe ne pusti končane naloge brez zaloge", async () => {
    const { p, u } = await oseba("Ana");
    const receptId = (await p.seznamReceptov())[0].id;
    const nalogaId = await nalogaZa(p, receptId, "2026-02-02");
    vi.spyOn(PostgresPodatki.prototype, "ustvariIzvedbo").mockRejectedValueOnce(new Error("povezava padla"));
    await expect(s.narejenoBrezAplikacije(u, nalogaId, VNOS)).rejects.toThrow("povezava padla");
    expect((await p.planNalogaPoId(nalogaId))!.status).toBe("odprto");
    expect(await koncane(p, nalogaId)).toHaveLength(0);

    const id = await s.narejenoBrezAplikacije(u, nalogaId, VNOS);
    expect((await p.planNalogaPoId(nalogaId))!.status).toBe("koncano");
    expect((await koncane(p, nalogaId)).map((v) => v.izvedba.id)).toEqual([id]);
  });

  it("»Narejeno« hkrati z dveh naprav pri prevzeti nalogi: ena končana izvedba", async () => {
    const { p, u, receptId } = await oseba("Marko");
    const nalogaId = await nalogaZa(p, receptId, "2026-02-03");
    expect(await p.prevzemiNalogo(nalogaId, u.id)).toBe(true);
    const r = await Promise.allSettled([s.narejenoBrezAplikacije(u, nalogaId, VNOS), s.narejenoBrezAplikacije(u, nalogaId, VNOS)]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    const napaka = r.find((x) => x.status === "rejected") as PromiseRejectedResult;
    expect(String(napaka.reason)).toMatch(/že/);
    expect(await koncane(p, nalogaId)).toHaveLength(1);
  });

  it("začetek: izpad pri ustvarjanju izvedbe ne pusti naloge v delu", async () => {
    const { p, u, receptId } = await oseba("Jaka");
    const nalogaId = await nalogaZa(p, receptId, "2031-05-06");
    vi.spyOn(PostgresPodatki.prototype, "ustvariIzvedbo").mockRejectedValueOnce(new Error("povezava padla"));
    await expect(s.zacniIzvedbo(u, receptId, sarza, nalogaId)).rejects.toThrow("povezava padla");
    expect((await p.planNalogaPoId(nalogaId))!.status).toBe("odprto");
    await s.zacniIzvedbo(u, receptId, sarza, nalogaId);
    expect((await p.planNalogaPoId(nalogaId))!.status).toBe("v_delu");
  });

  it("začetek hkrati z dveh naprav: ena izvedba", async () => {
    const { p, u, receptId } = await oseba("Vodja izmene");
    const nalogaId = await nalogaZa(p, receptId, "2031-05-07");
    const r = await Promise.allSettled([s.zacniIzvedbo(u, receptId, sarza, nalogaId), s.zacniIzvedbo(u, receptId, sarza, nalogaId)]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect((await p.odprteIzvedbeUporabnika(u.id)).filter((i) => i.planNalogaId === nalogaId)).toHaveLength(1);
  });

  it("popravek izplena: izpad ne pusti dnevnika brez izračuna", async () => {
    const { p, u, receptId } = await oseba("Ana");
    const nalogaId = await nalogaZa(p, receptId, "2026-02-04");
    const id = await s.narejenoBrezAplikacije(u, nalogaId, VNOS);
    const prej = (await p.izvedbaPoId(id))!;
    vi.spyOn(PostgresPodatki.prototype, "shraniIzracunIzvedbe").mockRejectedValueOnce(new Error("povezava padla"));
    await expect(s.popraviIzplen(u, nalogaId, { izplenKosi: { vrecka_kt: 1, omacnica: 1 } })).rejects.toThrow("povezava padla");
    expect(await p.dogodkiIzvedbe(id)).toHaveLength(1);
    expect((await p.izvedbaPoId(id))!.izplenG).toBe(prej.izplenG);
  });
});
