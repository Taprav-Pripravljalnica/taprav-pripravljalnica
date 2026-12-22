import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
process.env.LOKALNA_BAZA = ":memory:";

const { podatki } = await import("@/lib/podatki");
const { TESTNI_UPORABNIKI } = await import("@/lib/podatki/testni-podatki");
const { preveriPrijavo } = await import("./prijava-streznik");

const pravi = TESTNI_UPORABNIKI[0].pin;

describe("prijava: zaklep", () => {
  it("peti poskus s pravim PIN-om uspe, uspeh počisti števec", async () => {
    const p = await podatki();
    for (let i = 0; i < 4; i++) expect(await preveriPrijavo(p, "k1", "0000")).toMatchObject({ napaka: "napacen" });
    expect(await preveriPrijavo(p, "k1", pravi)).toHaveProperty("uporabnik");
    expect(await p.steviloNapacnihPrijav("k1")).toBe(0);
  });

  it("peti napačen zaklene, pravi PIN med zaklepom ne uspe", async () => {
    const p = await podatki();
    const t = Date.now();
    for (let i = 0; i < 4; i++) await preveriPrijavo(p, "k2", "0000", t);
    expect(await preveriPrijavo(p, "k2", "0000", t)).toMatchObject({ napaka: "zaklenjeno" });
    expect(await preveriPrijavo(p, "k2", pravi, t + 1000)).toMatchObject({ napaka: "zaklenjeno" });
    expect(await preveriPrijavo(p, "k2", pravi, t + 61_000)).toHaveProperty("uporabnik");
  });

  it("200 hkratnih napačnih poskusov: PIN se preveri največ petkrat", async () => {
    const p = await podatki();
    const pregled = vi.spyOn(p, "uporabnikPoPinu");
    const r = await Promise.all(Array.from({ length: 200 }, () => preveriPrijavo(p, "k3", "0000")));
    expect(pregled.mock.calls.length).toBeLessThanOrEqual(5);
    expect(r.filter((x) => "napaka" in x && x.napaka === "napacen").length).toBe(4);
  });

  it("naprave so med seboj neodvisne", async () => {
    const p = await podatki();
    for (let i = 0; i < 5; i++) await preveriPrijavo(p, "k4", "0000");
    expect(await preveriPrijavo(p, "k4", pravi)).toMatchObject({ napaka: "zaklenjeno" });
    expect(await preveriPrijavo(p, "k5", pravi)).toHaveProperty("uporabnik");
  });
});
