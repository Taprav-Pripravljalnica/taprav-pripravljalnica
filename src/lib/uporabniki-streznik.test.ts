import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
process.env.LOKALNA_BAZA = ":memory:";

const { podatki } = await import("@/lib/podatki");
const s = await import("./uporabniki-streznik");

describe("uporabniki in PIN-i", () => {
  it("samo admin; dodaj, uredi, PIN, arhiv; zadnji admin ostane", async () => {
    const p = await podatki();
    const u = await p.seznamUporabnikov();
    const jaka = u.find((x) => x.ime === "Jaka")!;
    const vodja = u.find((x) => x.ime === "Vodja izmene")!;
    const ana = u.find((x) => x.ime === "Ana")!;

    await expect(s.dodajUporabnika(ana, { ime: "X", vloga: "uporabnik", pin: "9001" })).rejects.toThrow(/admin/);
    await expect(s.dodajUporabnika(jaka, { ime: "", vloga: "uporabnik", pin: "9001" })).rejects.toThrow(/ime/);
    await expect(s.dodajUporabnika(jaka, { ime: "Nina", vloga: "uporabnik", pin: "12" })).rejects.toThrow(/4 števke/);
    const nina = await s.dodajUporabnika(jaka, { ime: "Nina", vloga: "uporabnik", pin: "9001" });
    expect((await p.uporabnikPoPinu("9001"))?.id).toBe(nina.id);

    await s.zamenjajPin(jaka, nina.id, "9002");
    expect(await p.uporabnikPoPinu("9001")).toBeNull();
    await expect(s.zamenjajPin(jaka, nina.id, "1111")).rejects.toThrow(/že uporablja/);

    expect(await s.urediUporabnika(jaka, nina.id, { ime: "Nina P.", vloga: "admin" })).toMatchObject({ ime: "Nina P.", vloga: "admin" });

    await expect(s.nastaviAktivnost(jaka, jaka.id, false)).rejects.toThrow(/Sebe/);
    await s.nastaviAktivnost(jaka, nina.id, false);
    expect(await p.uporabnikPoPinu("9002")).toBeNull();
    await s.nastaviAktivnost(jaka, nina.id, true);

    // ostaneta Jaka in Vodja izmene (+ Nina): odvzemi admina dvema, zadnji ne gre
    await s.urediUporabnika(jaka, vodja.id, { ime: vodja.ime, vloga: "uporabnik" });
    await s.urediUporabnika(jaka, nina.id, { ime: "Nina P.", vloga: "uporabnik" });
    await expect(s.urediUporabnika(jaka, jaka.id, { ime: "Jaka", vloga: "uporabnik" })).rejects.toThrow(/Vsaj en/);
  });
});
