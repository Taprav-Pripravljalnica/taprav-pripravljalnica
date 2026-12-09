import { describe, expect, it } from "vitest";
import { LokalniPodatki } from "./index";
import { SMETANOVA_OMAKA, TESTNI_UPORABNIKI } from "../testni-podatki";
import { MAKS_NAPACNIH_PRIJAV } from "../vmesnik";

const nova = () => new LokalniPodatki(":memory:");

describe("testni podatki", () => {
  it("vnese 2 admina in 3 uporabnike", async () => {
    const u = await nova().seznamUporabnikov();
    expect(u.filter((x) => x.vloga === "admin")).toHaveLength(2);
    expect(u.filter((x) => x.vloga === "uporabnik")).toHaveLength(3);
  });

  it("vnese recept Smetanova omaka z vsemi deli", async () => {
    const p = nova();
    const [povzetek] = await p.seznamReceptov();
    const r = (await p.receptPoId(povzetek.id))!;
    expect(r.ime).toBe("Smetanova omaka z zelišči");
    expect(r.osnovnaSarzaG).toBe(17220);
    expect(r.sestavine.map((s) => s.kljuc)).toEqual(SMETANOVA_OMAKA.sestavine.map((s) => s.kljuc));
    expect(r.embalaza.map((e) => e.kljuc)).toEqual(["vrecka_kt", "omacnica"]);
    expect(r.koraki).toHaveLength(6);
    expect(r.koraki[2].pogoj).toBe("st_vrecka_kt > 0");
    expect(r.koraki[1].kkt).toHaveLength(2);
    expect(r.koraki[5].faza).toBe("pospravljanje");
    expect(r.alergeni).toEqual(["mleko", "jajca", "gorčica"]);
    expect(r.trenutnaVerzija).toBe(1);
  });
});

describe("prijava s PIN-om", () => {
  it("najde uporabnika po pravem PIN-u, ne po napačnem", async () => {
    const p = nova();
    const { ime, pin } = TESTNI_UPORABNIKI[2];
    expect((await p.uporabnikPoPinu(pin))?.ime).toBe(ime);
    expect(await p.uporabnikPoPinu("9999")).toBeNull();
    expect(await p.uporabnikPoPinu("abc")).toBeNull();
  });

  it("zavrne podvojen ali neveljaven PIN", async () => {
    const p = nova();
    await expect(
      p.ustvariUporabnika({ ime: "X", vloga: "uporabnik", pin: TESTNI_UPORABNIKI[0].pin }),
    ).rejects.toThrow(/že uporablja/);
    await expect(p.ustvariUporabnika({ ime: "X", vloga: "uporabnik", pin: "12" })).rejects.toThrow();
    const novi = await p.ustvariUporabnika({ ime: "Nina", vloga: "uporabnik", pin: "8080" });
    expect((await p.uporabnikPoPinu("8080"))?.id).toBe(novi.id);
  });

  it("po 5 napačnih poskusih zaklene prijavo", async () => {
    const p = nova();
    for (let i = 0; i < MAKS_NAPACNIH_PRIJAV - 1; i++) await p.zabeleziNapacnoPrijavo("naprava-1");
    expect(await p.prijavaZaklenjenaDo("naprava-1")).toBeNull();
    expect(await p.steviloNapacnihPrijav("naprava-1")).toBe(MAKS_NAPACNIH_PRIJAV - 1);
    await p.zabeleziNapacnoPrijavo("naprava-1");
    expect(await p.prijavaZaklenjenaDo("naprava-1")).not.toBeNull();
    expect(await p.prijavaZaklenjenaDo("naprava-2")).toBeNull();
    await p.pocistiPoskusePrijave("naprava-1");
    expect(await p.prijavaZaklenjenaDo("naprava-1")).toBeNull();
  });
});

describe("verzije receptov", () => {
  it("vsako shranjevanje ustvari novo verzijo, stara ostane v zgodovini", async () => {
    const p = nova();
    const [{ id }] = await p.seznamReceptov();
    const [jaka] = await p.seznamUporabnikov();
    const r = (await p.receptPoId(id))!;
    const spremenjen = await p.shraniRecept({ ...r, izgubePct: 2 }, jaka.id, id);
    expect(spremenjen.trenutnaVerzija).toBe(2);
    expect(spremenjen.izgubePct).toBe(2);
    expect(spremenjen.koraki).toHaveLength(6);
    const verzije = await p.verzijeRecepta(id);
    expect(verzije.map((v) => v.verzija)).toEqual([2, 1]);
    expect(verzije[1].vsebina.izgubePct).toBe(0);
    expect(verzije[0].spremenilId).toBe(jaka.id);
  });
});
