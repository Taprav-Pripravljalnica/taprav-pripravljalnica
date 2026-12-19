import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
process.env.LOKALNA_BAZA = ":memory:";

const { podatki } = await import("@/lib/podatki");
const s = await import("./tezave-streznik");

describe("javi težavo (strežnik)", () => {
  it("shrani prijavo, skrajša predolgo, zavrne neveljavno in upošteva stikalo", async () => {
    const p = await podatki();
    const u = await p.seznamUporabnikov();
    const jaka = u.find((x) => x.ime === "Jaka")!;
    const ana = u.find((x) => x.ime === "Ana")!;

    for (const v of [null, "x", {}, { opis: "" }, { opis: "  \n " }, { opis: 5 }]) expect(await s.javiTezavo(ana, v)).toBe(false);
    expect(await p.odprteTezave()).toEqual([]);

    expect(await s.javiTezavo(ana, { opis: " Gumb ne dela ", zaslon: "/recepti?x=1", uporabnikId: jaka.id })).toBe(true);
    expect((await p.odprteTezave())[0]).toMatchObject({
      uporabnikId: ana.id, opis: "Gumb ne dela", zaslon: "/recepti?x=1", element: null, elementPot: null, jezik: "sl", razlicica: "lokalno", napake: [],
    });

    const dolg = "a".repeat(5000);
    const napake = ["n1", "n2", 3, "n4", "n5", null, "n7", "n8", dolg];
    expect(await s.javiTezavo(ana, { opis: dolg, zaslon: "https://drugje.si", element: dolg, elementPot: dolg, naprava: dolg, napake })).toBe(true);
    const t = (await p.odprteTezave())[1];
    expect(t.opis).toHaveLength(2000);
    expect(t.zaslon).toBe("/");
    for (const x of [t.element, t.elementPot, t.naprava]) expect(x).toHaveLength(300);
    expect(t.napake).toEqual(["n4", "n5", "n7", "n8", "a".repeat(300)]);

    expect(await s.smeJavitiTezavo(null)).toBe(false);
    expect(await s.smeJavitiTezavo(ana)).toBe(true);
    await p.shraniNastavitve({ urnaPostavkaEur: 0, rezijaPct: 0, javiTezavo: false }, jaka.id);
    expect(await s.smeJavitiTezavo(ana)).toBe(false);
    expect(await s.javiTezavo(ana, { opis: "Še ena" })).toBe(false);
    expect(await p.odprteTezave()).toHaveLength(2);
  });
});
