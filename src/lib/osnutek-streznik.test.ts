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
    expect(dva.dnevi[1].obstojece.map((n) => n.drugiDan)).toEqual([false]);
    expect(dva.dnevi[2].obstojece).toMatchObject([{ drugiDan: true, oseba: "Ana" }]);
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
