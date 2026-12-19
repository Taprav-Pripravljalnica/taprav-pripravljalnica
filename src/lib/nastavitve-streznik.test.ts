import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
process.env.LOKALNA_BAZA = ":memory:";

const { podatki } = await import("@/lib/podatki");
const s = await import("./nastavitve-streznik");

describe("nastavitve stroškov (strežnik)", () => {
  it("shrani samo admin, vejica je dovoljena, napačen vnos zavrne, bere pa kdor sme videti cene", async () => {
    const p = await podatki();
    const u = await p.seznamUporabnikov();
    const jaka = u.find((x) => x.ime === "Jaka")!;
    const ana = u.find((x) => x.ime === "Ana")!;

    await expect(s.shraniNastavitve(ana, { urnaPostavkaEur: "10", rezijaPct: "10" })).rejects.toThrow(/admin/);
    await expect(s.shraniNastavitve(jaka, { urnaPostavkaEur: "abc", rezijaPct: "10" })).rejects.toThrow(/Urna/);
    await expect(s.shraniNastavitve(jaka, { urnaPostavkaEur: "10", rezijaPct: "-5" })).rejects.toThrow(/Režijski/);
    expect(await s.shraniNastavitve(jaka, { urnaPostavkaEur: "12,50", rezijaPct: "8" })).toEqual({ urnaPostavkaEur: 12.5, rezijaPct: 8, opozoriloRokDni: 2, maxUrNaDan: 6, delovniDnevi: [1, 2, 3, 4, 5], javiTezavo: true, cikel: null });

    expect(await s.preberiNastavitve(jaka)).toEqual({ urnaPostavkaEur: 12.5, rezijaPct: 8, opozoriloRokDni: 2, maxUrNaDan: 6, delovniDnevi: [1, 2, 3, 4, 5], javiTezavo: true, cikel: null });
    expect(await s.preberiNastavitve(ana)).toBeNull();
    const osnovne = { urnaPostavkaEur: "12,50", rezijaPct: "8" };
    await expect(s.shraniNastavitve(jaka, { ...osnovne, delovniDnevi: [] })).rejects.toThrow(/delovni dan/);
    await expect(s.shraniNastavitve(jaka, { ...osnovne, delovniDnevi: [8] })).rejects.toThrow(/delovni dan/);
    expect((await s.shraniNastavitve(jaka, { ...osnovne, delovniDnevi: [6, 1, 1] })).delovniDnevi).toEqual([1, 6]);
    await s.shraniNastavitve(jaka, { ...osnovne, delovniDnevi: [1, 2, 3, 4, 5] });
    await expect(s.shraniNastavitve(jaka, { ...osnovne, javiTezavo: "ne" })).rejects.toThrow(/Javi težavo/);
    expect((await s.shraniNastavitve(jaka, { ...osnovne, javiTezavo: false })).javiTezavo).toBe(false);
    await s.shraniNastavitve(jaka, { ...osnovne, javiTezavo: true });
    const smeAna = await p.posodobiUporabnika(ana.id, { pravice: ["vidi_cene"] });
    expect(await s.preberiNastavitve(smeAna)).toEqual({ urnaPostavkaEur: 12.5, rezijaPct: 8, opozoriloRokDni: 2, maxUrNaDan: 6, delovniDnevi: [1, 2, 3, 4, 5], javiTezavo: true, cikel: null });
  });
});
