import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
process.env.LOKALNA_BAZA = ":memory:";

const { podatki, vTransakciji } = await import("@/lib/podatki");

describe("vTransakciji", () => {
  it("ob napaki na sredini ne ostane noben vpis", async () => {
    const p = await podatki();
    const pred = (await p.seznamKupcev()).length;
    await expect(
      vTransakciji(async () => {
        await (await podatki()).dodajKupca({ ime: "Prvi", opomba: null });
        await (await podatki()).dodajKupca({ ime: "Drugi", opomba: null });
        throw new Error("napaka");
      }),
    ).rejects.toThrow("napaka");
    expect((await p.seznamKupcev()).length).toBe(pred);
  });

  it("podatki() znotraj vidi nepotrjene vpise, gnezden klic deluje, ob uspehu se zapiše", async () => {
    const p = await podatki();
    const pred = (await p.seznamKupcev()).length;
    await vTransakciji(async () => {
      await (await podatki()).dodajKupca({ ime: "Notranji", opomba: null });
      expect((await (await podatki()).seznamKupcev()).length).toBe(pred + 1);
      await vTransakciji(async () => {
        await (await podatki()).dodajKupca({ ime: "Gnezden", opomba: null });
      });
      expect((await (await podatki()).seznamKupcev()).length).toBe(pred + 2);
    });
    expect((await p.seznamKupcev()).length).toBe(pred + 2);
  });
});
