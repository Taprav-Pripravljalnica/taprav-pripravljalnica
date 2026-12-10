import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
process.env.LOKALNA_BAZA = ":memory:";

const { podatki } = await import("@/lib/podatki");
const s = await import("./cene-streznik");

describe("cene surovin (strežnik)", () => {
  it("pretvori vpis s cene na kg v ceno na g, vejica je dovoljena, napačen vnos zavrne", async () => {
    const p = await podatki();
    const u = await p.seznamUporabnikov();
    const jaka = u.find((x) => x.ime === "Jaka")!;
    const ana = u.find((x) => x.ime === "Ana")!;
    const smetana = (await p.seznamSurovin()).find((x) => x.ime === "Kisla smetana")!;

    const c = await s.dodajCenoSurovine(jaka, smetana.id, { cena: "12,50", dobavitelj: " Mlekarna " });
    expect(c.cenaNaEnoto).toBeCloseTo(0.0125, 8); // 12,50 €/kg
    expect(c.dobavitelj).toBe("Mlekarna");
    expect(c.veljaOd).toMatch(/^\d{4}-\d{2}-\d{2}$/); // brez datuma = danes

    await expect(s.dodajCenoSurovine(jaka, smetana.id, { cena: "abc" })).rejects.toThrow(/ceno/);
    await expect(s.dodajCenoSurovine(jaka, smetana.id, { cena: "-1" })).rejects.toThrow(/ceno/);
    await expect(s.dodajCenoSurovine(jaka, smetana.id, { cena: "1", veljaOd: "včeraj" })).rejects.toThrow(/Datum/);
    await expect(s.dodajCenoSurovine(jaka, "ni-takega", { cena: "1" })).rejects.toThrow(/ne obstaja/);
    await expect(s.dodajCenoSurovine(ana, smetana.id, { cena: "1" })).rejects.toThrow(/admin/);
  });

  it("cene vidi samo, kdor ima pravico »vidi_cene« (admin vedno)", async () => {
    const p = await podatki();
    const u = await p.seznamUporabnikov();
    const jaka = u.find((x) => x.ime === "Jaka")!;
    const marko = u.find((x) => x.ime === "Marko")!;
    expect((await s.ceneSurovin(jaka)).length).toBeGreaterThan(0);
    expect(await s.ceneSurovin(marko)).toEqual([]);
    const smeMarko = await p.posodobiUporabnika(marko.id, { pravice: ["vidi_cene"] });
    expect((await s.ceneSurovin(smeMarko)).length).toBeGreaterThan(0);
  });
});
