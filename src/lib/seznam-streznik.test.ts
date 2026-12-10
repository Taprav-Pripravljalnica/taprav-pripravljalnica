import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
process.env.LOKALNA_BAZA = ":memory:";

const { podatki } = await import("@/lib/podatki");
const sz = await import("./seznam-streznik");

describe("tedenski seznam surovin (strežnik)", () => {
  it("seštevek, zaloga, pakiranje, potrditev, opozorilo ob spremembi plana, pravice", async () => {
    const p = await podatki();
    const u = await p.seznamUporabnikov();
    const jaka = u.find((x) => x.ime === "Jaka")!;
    const ana = u.find((x) => x.ime === "Ana")!;
    const recept = (await p.receptPoId((await p.seznamReceptov())[0].id))!;
    const teden = "2026-12-07";

    // pravice: brez pravic ne vidi; samo »ureja zalogo« vidi in vnaša zalogo, ne potrjuje
    expect(await sz.pripraviTeden(ana, teden)).toBeNull();
    await expect(sz.pripraviTeden(jaka, "2026-12-09")).rejects.toThrow(/ponedeljek/);
    const skladisce = await p.posodobiUporabnika(ana.id, { pravice: ["ureja_zalogo"] });
    await expect(sz.potrdiTeden(skladisce, teden)).rejects.toThrow(/pravice/);

    // prazen teden
    const prazen = (await sz.pripraviTeden(jaka, teden))!;
    expect(prazen.stanje).toBe("nepotrjen");
    expect(prazen.vrstice.length).toBe(0);

    // dve nalogi (3 šarže skupaj) + ena brez količine + ena prosta
    await p.dodajPlanNalogo({ datum: "2026-12-08", receptId: recept.id, besedilo: null, narocilo: { nacin: "sarze", sarze: 2, kosi: {} }, opomba: null });
    await p.dodajPlanNalogo({ datum: "2026-12-09", receptId: recept.id, besedilo: null, narocilo: { nacin: "sarze", sarze: 1, kosi: {} }, opomba: null });
    await p.dodajPlanNalogo({ datum: "2026-12-09", receptId: recept.id, besedilo: null, narocilo: null, opomba: null });
    await p.dodajPlanNalogo({ datum: "2026-12-10", receptId: null, besedilo: "Pospravi hladilnico", narocilo: null, opomba: null });
    const d = (await sz.pripraviTeden(jaka, teden))!;
    expect(d.steviloNalog).toBeGreaterThanOrEqual(4);
    expect(d.brezKolicine.length).toBe(1);
    expect(d.brezRecepta).toEqual(["Pospravi hladilnico"]);
    const prva = recept.sestavine[0];
    const vrs = d.vrstice.find((v) => v.surovinaId === prva.surovinaId)!;
    expect(vrs.kolicina).toBeCloseTo(prva.kolicinaG * 3, 2); // 3 šarže

    // zaloga (kg) in pakiranje: naročilo je zaokroženo navzgor
    await p.posodobiSurovino(prva.surovinaId!, { pakiranje: 2500 });
    await sz.nastaviZalogo(skladisce, teden, prva.surovinaId!, "1,5"); // 1,5 kg
    await expect(sz.nastaviZalogo(skladisce, teden, prva.surovinaId!, "abc")).rejects.toThrow(/količino/);
    await sz.nastaviZalogo(skladisce, teden, prva.surovinaId!, "1,5");
    const d2 = (await sz.pripraviTeden(skladisce, teden))!;
    const v2 = d2.vrstice.find((v) => v.surovinaId === prva.surovinaId)!;
    expect(v2).toMatchObject({ zaloga: 1500, pakiranje: 2500 });
    expect(v2.manjka).toBeCloseTo(vrs.kolicina - 1500, 2);
    expect(v2.naroci).toBe(Math.ceil(v2.manjka / 2500) * 2500);
    expect(d2.smePotrditi).toBe(false);

    // potrditev: potrjen, nato sprememba plana -> spremenjen, ponovna potrditev -> potrjen; zgodovina ostane
    const pot = await sz.potrdiTeden(jaka, teden);
    expect(pot).toMatchObject({ teden, potrdil: "Jaka" });
    expect((await sz.pripraviTeden(jaka, teden))!.stanje).toBe("potrjen");
    await p.dodajPlanNalogo({ datum: "2026-12-11", receptId: recept.id, besedilo: null, narocilo: { nacin: "sarze", sarze: 1, kosi: {} }, opomba: null });
    expect((await sz.pripraviTeden(jaka, teden))!.stanje).toBe("spremenjen");
    await sz.potrdiTeden(jaka, teden);
    const zdaj = (await sz.pripraviTeden(jaka, teden))!;
    expect(zdaj.stanje).toBe("potrjen");
    expect(zdaj.potrditve.length).toBe(2); // nič se ne briše
    expect((zdaj.potrditve[1].posnetek as { vrstice: unknown[] }).vrstice.length).toBe(d2.vrstice.length);
  });
});
