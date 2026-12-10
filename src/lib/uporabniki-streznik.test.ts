import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
process.env.LOKALNA_BAZA = ":memory:";

const { podatki } = await import("@/lib/podatki");
const s = await import("./uporabniki-streznik");
const { imaPravico } = await import("./pravice");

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

  it("pravice po osebi: nastavi samo admin; admin ima vse, uporabnik samo vklopljene", async () => {
    const p = await podatki();
    const u = await p.seznamUporabnikov();
    const jaka = u.find((x) => x.ime === "Jaka")!;
    const ana = u.find((x) => x.ime === "Ana")!;

    expect(imaPravico(ana, "vidi_cene")).toBe(false);
    expect(imaPravico(jaka, "vidi_cene")).toBe(true);
    expect(imaPravico(null, "vidi_cene")).toBe(false);

    await expect(s.nastaviPravice(ana, ana.id, ["vidi_cene"])).rejects.toThrow(/admin/);
    const nova = await s.nastaviPravice(jaka, ana.id, ["vidi_cene", "nekaj"]);
    expect(nova.pravice).toEqual(["vidi_cene"]);
    expect(imaPravico(nova, "vidi_cene")).toBe(true);
    expect(imaPravico(nova, "potrdi_plan")).toBe(false);
    await expect(s.nastaviPravice(jaka, "ni-takega", [])).rejects.toThrow(/ne obstaja/);
  });
});
