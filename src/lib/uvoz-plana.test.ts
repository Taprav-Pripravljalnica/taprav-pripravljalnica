import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
process.env.LOKALNA_BAZA = ":memory:";

const { podatki } = await import("@/lib/podatki");
const plan = await import("./plan-streznik");
const { danes, dodajDni, zacetekTedna } = await import("./datum");
const { tedenCikla } = await import("./vrste-nalog");

describe("uvoz plana", () => {
  it("doda stalne in ciklične naloge, ne podvoji, nastavi naslednji teden cikla", async () => {
    const p = await podatki();
    const uporabniki = await p.seznamUporabnikov();
    const jaka = uporabniki.find((x) => x.vloga === "admin")!;
    const ana = uporabniki.find((x) => x.ime === "Ana")!;
    const recept = (await p.seznamReceptov())[0];
    const d = `﻿cikel_naslednji_teden;1\r\nteden_cikla;dan;ime;kg\r\n;3;${recept.ime.toUpperCase()};20\r\n2;2;Falafel brez recepta;\r\n`;

    await expect(plan.uvoziPlan(ana, d)).rejects.toThrow(/admin/);
    await expect(plan.uvoziPlan(jaka, "kar nekaj")).rejects.toThrow(/plan-uvoz/);
    await expect(plan.uvoziPlan(jaka, d + "9;1;Napaka;\r\n")).rejects.toThrow(/teden cikla/);
    expect(await p.seznamFiksnih()).toEqual([]);

    expect(await plan.uvoziPlan(jaka, d)).toEqual({ dodanih: 2, preskocenih: 0, brezRecepta: ["Falafel brez recepta"] });
    expect(await plan.uvoziPlan(jaka, d)).toMatchObject({ dodanih: 0, preskocenih: 2 });
    const fiksne = await p.seznamFiksnih();
    expect(fiksne.find((f) => f.receptId === recept.id)).toMatchObject({ danVTednu: 3, narocilo: { nacin: "kg", kg: 20 } });
    expect(tedenCikla(dodajDni(zacetekTedna(danes()), 7), await plan.preberiCikel())).toBe(1);
  });
});
