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

describe("samodejno poročilo o zrušitvi (strežnik)", () => {
  it("shrani skrajšano, zavrne neveljavno, ne zapiše vpisanih vrednosti", async () => {
    const p = await podatki();
    const ana = (await p.seznamUporabnikov()).find((x) => x.ime === "Ana")!;

    for (const v of [null, "x", {}, { sporocilo: "" }, { sporocilo: "  \n " }, { sporocilo: 5 }]) expect(await s.zapisiNapako(ana, v)).toBe(false);
    expect(await p.odprteNapake()).toEqual([]);

    expect(await s.zapisiNapako(ana, { sporocilo: " Error: Sesuto [abc] ", zaslon: "/recepti?x=1", naprava: "Brskalnik", velikost: "390x844", pin: "1234" })).toBe(true);
    expect(await s.zapisiNapako(ana, { sporocilo: "a".repeat(5000), zaslon: "https://drugje.si", naprava: "b".repeat(5000), velikost: "c".repeat(100) })).toBe(true);
    const [a, b] = await p.odprteNapake();
    expect(a).toMatchObject({ uporabnikId: ana.id, sporocilo: "Error: Sesuto [abc]", zaslon: "/recepti?x=1", razlicica: "lokalno" });
    expect(JSON.stringify(a)).not.toContain("1234");
    expect(b.sporocilo).toHaveLength(300);
    expect(b.zaslon).toBe("/");
    expect(b.naprava).toHaveLength(300);
    expect(b.velikost).toHaveLength(20);
  });
});
