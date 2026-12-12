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
    expect(await s.shraniNastavitve(jaka, { urnaPostavkaEur: "12,50", rezijaPct: "8" })).toEqual({ urnaPostavkaEur: 12.5, rezijaPct: 8, opozoriloRokDni: 2, maxUrNaDan: 6, cikel: null });

    expect(await s.preberiNastavitve(jaka)).toEqual({ urnaPostavkaEur: 12.5, rezijaPct: 8, opozoriloRokDni: 2, maxUrNaDan: 6, cikel: null });
    expect(await s.preberiNastavitve(ana)).toBeNull();
    const smeAna = await p.posodobiUporabnika(ana.id, { pravice: ["vidi_cene"] });
    expect(await s.preberiNastavitve(smeAna)).toEqual({ urnaPostavkaEur: 12.5, rezijaPct: 8, opozoriloRokDni: 2, maxUrNaDan: 6, cikel: null });
  });
});
