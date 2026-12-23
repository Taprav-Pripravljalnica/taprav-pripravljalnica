import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
process.env.LOKALNA_BAZA = ":memory:";

const { podatki } = await import("@/lib/podatki");
const os = await import("./osnutek-streznik");
const zs = await import("./zaloga-streznik");
const { danes, dodajDni, zacetekTedna } = await import("./datum");

describe("osnutek plana (strežnik)", () => {
  it("sestavi iz manjka, uredi, potrdi; pred potrditvijo ni nič v planu", async () => {
    const p = await podatki();
    const uporabniki = await p.seznamUporabnikov();
    const jaka = uporabniki.find((x) => x.vloga === "admin")!;
    const ana = uporabniki.find((x) => x.ime === "Ana")!;
    const recept = (await p.receptPoId((await p.seznamReceptov())[0].id))!;
    const teden = dodajDni(zacetekTedna(danes()), 7);
    const vPlanu = async () => (await p.planNaloge(teden, dodajDni(teden, 6))).filter((n) => n.receptId === recept.id);
    await zs.shraniCilj(jaka, `${recept.id}|${recept.embalaza[1].kljuc}`, { cilj: "20", minimum: "5", poraba: "" });

    await expect(os.sestaviOsnutek(ana, teden)).rejects.toThrow(/admin/);
    await expect(os.sestaviOsnutek(jaka, dodajDni(teden, 7))).rejects.toThrow(/tekoči ali naslednji/);
    await os.sestaviOsnutek(jaka, teden);
    const [naloga] = (await p.osnutek(teden))!.naloge;
    expect(naloga).toMatchObject({ receptId: recept.id, nujno: true, razlog: { vrsta: "obhod", zaporedna: 1 } });
    expect(naloga.osebaId).not.toBeNull();
    expect(await vPlanu()).toEqual([]);

    const torek = dodajDni(teden, 1);
    await os.urediOsnutek(jaka, teden, { vrsta: "premakni", kljuc: naloga.kljuc, datum: torek });
    await os.urediOsnutek(jaka, teden, { vrsta: "oseba", kljuc: naloga.kljuc, osebaId: ana.id });
    await os.urediOsnutek(jaka, teden, { vrsta: "dodaj", receptId: recept.id, datum: torek });
    const dodana = (await p.osnutek(teden))!.naloge[1];
    await os.urediOsnutek(jaka, teden, { vrsta: "odstrani", kljuc: dodana.kljuc });
    const pogled = await os.pogledOsnutka(jaka, teden, async (r) => r);
    expect(pogled.dnevi[1].nove).toHaveLength(1);
    expect(pogled.dnevi[1].ure[0]).toMatchObject({ ime: "Ana" });

    await os.potrdiOsnutek(jaka, teden);
    expect(await vPlanu()).toMatchObject([{ datum: torek, status: "prevzeto", prevzelId: ana.id }]);
    expect(await p.potrditveTedna(teden)).toHaveLength(1);
    await expect(os.potrdiOsnutek(jaka, teden)).rejects.toThrow(/Osnutka ni več/);
    // recept je zdaj v planu: nov osnutek ga ne podvoji
    await os.sestaviOsnutek(jaka, teden);
    expect((await p.osnutek(teden))!.naloge).toEqual([]);

    // čakanje, ki lahko traja dlje: ista naloga se pokaže še naslednji dan
    const korak = recept.koraki[0];
    await p.shraniRecept(
      {
        ...recept,
        koraki: [
          { ...korak, kljuc: "cakaj", tip: "cakanje", cakanjeDlje: true, predTem: [], vzporedno: [] },
          { ...korak, kljuc: "potem", tip: "aktivno", cakanjeDlje: false, predTem: ["cakaj"], vzporedno: [] },
        ],
      },
      jaka.id,
      recept.id,
    );
    const dva = await os.pogledOsnutka(jaka, teden, async (r) => r);
    expect(dva.dnevi[1].obstojece.map((n) => n.danRecepta)).toEqual([null]);
    expect(dva.dnevi[2].obstojece).toMatchObject([{ danRecepta: 2, oseba: "Ana" }]);
    // tudi razdeljeni recept šteje v ure (dela "id#1"/"id#2" nista v seznamu celih receptov)
    expect(dva.dnevi[2].obstojece[0].min).toBeGreaterThan(0);
    expect(dva.dnevi[2].ure).toMatchObject([{ ime: "Ana" }]);
    // dela "id#1"/"id#2" se ne iščejo v bazi (na Postgresu to ni uuid in zrušijo stran)
    const iskani = vi.spyOn(p, "receptPoId");
    const iskaniVec = vi.spyOn(p, "receptiPoIdih");
    await os.pogledOsnutka(jaka, teden, async (r) => r);
    expect(iskani.mock.calls.filter(([id]) => String(id).includes("#"))).toEqual([]);
    expect(iskaniVec.mock.calls.flatMap(([ids]) => [...ids]).filter((id) => id.includes("#"))).toEqual([]);
  });
});

describe("okna izdelav: osnutek in predlogi po štetju", () => {
  // četrtek 17. 12. 2026; osnutek za teden od 21. 12.; poraba 10 kosov na dan, cilj 120 (rok 14 dni − 2)
  it("izdelava v oknu s količino za izbrani dan; planirano delo se upošteva; brez porabe kot prej", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-17T10:00:00+01:00"));
    try {
      const p = await podatki();
      const jaka = (await p.seznamUporabnikov()).find((x) => x.vloga === "admin")!;
      const prvi = (await p.receptPoId((await p.seznamReceptov())[0].id))!;
      const korak = { ...prvi.koraki[0], tip: "aktivno" as const, cakanjeDlje: false, predTem: [], vzporedno: [] };
      const e0 = prvi.embalaza[0].kljuc;
      let st = 900;
      const nov = async (stanje: number, poraba: string) => {
        const r = await p.shraniRecept({ ...prvi, ime: `Okno ${st}`, stevilka: st++, koraki: [korak], prevodi: {} }, jaka.id);
        const kljuc = `${r.id}|${e0}`;
        await zs.shraniInventuro(jaka, {}, { [kljuc]: String(stanje) });
        await zs.shraniCilj(jaka, kljuc, poraba ? { cilj: "0", minimum: "0", poraba } : { cilj: "20", minimum: "5", poraba: "" });
        return r;
      };
      const sredina = await nov(50, "70"); // zmanjka sredi tedna: okno 18.–22. 12.
      const pred = await nov(0, "70"); // zmanjka že jutri: okno konča pred tednom
      const planirano = await nov(50, "70"); // stalna/planirana naloga pokrije porabo
      const brez = await nov(0, ""); // brez porabe: do cilja
      await p.dodajPlanNalogo({ datum: "2026-12-18", receptId: planirano.id, besedilo: null, narocilo: { nacin: "embalaza", kosi: { [e0]: 200 } }, opomba: null });

      await os.sestaviOsnutek(jaka, "2026-12-21");
      const naloge = (await p.osnutek("2026-12-21"))!.naloge;
      const za = (id: string) => naloge.filter((n) => n.receptId === id);
      // okno 21.–22.: izbere razporeditev; količina je za izbrani dan (cilj 120 − zaloga zjutraj)
      expect(za(sredina.id)).toHaveLength(1);
      const [a] = za(sredina.id);
      expect(["2026-12-21", "2026-12-22"]).toContain(a.datum);
      expect(a.narocilo).toEqual({ nacin: "embalaza", kosi: { [e0]: a.datum === "2026-12-21" ? 100 : 110 } });
      expect(a.razlog).toMatchObject({ vrsta: "obhod", zaporedna: 1, sarz: 1 });
      // okno pred tednom: prvi dan, nujno; zaloga do ponedeljka že porabljena (−30), zato 150
      expect(za(pred.id)).toMatchObject([{ datum: "2026-12-21", nujno: true, narocilo: { nacin: "embalaza", kosi: { [e0]: 150 } } }]);
      expect(za(planirano.id)).toEqual([]);
      // brez porabe: kot doslej (do cilja 20, nujno pod minimumom)
      expect(za(brez.id)).toMatchObject([{ nujno: true, razlog: { vrsta: "obhod" } }]);

      // po štetju: recept je že v planu (5 kosov), a zaloga ne zdrži: predlog za petek s količino za ta dan
      const delno = await nov(50, "70");
      await p.dodajPlanNalogo({ datum: "2026-12-18", receptId: delno.id, besedilo: null, narocilo: { nacin: "embalaza", kosi: { [e0]: 5 } }, opomba: null });
      const predlogi = await zs.predlogiPlana();
      expect(predlogi.get(delno.id)).toMatchObject({ vPlanu: null, serije: [{ datum: "2026-12-18", narocilo: { nacin: "embalaza", kosi: { [e0]: 65 } } }] });
      expect(predlogi.has(planirano.id)).toBe(false); // zdrži
      await zs.dodajPredlog(jaka, delno.id);
      expect((await p.planNaloge("2026-12-18", "2026-12-18")).filter((n) => n.receptId === delno.id)).toHaveLength(2);
    } finally {
      vi.useRealTimers();
    }
  });
});
