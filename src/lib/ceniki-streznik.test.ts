import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
process.env.LOKALNA_BAZA = ":memory:";

const { podatki } = await import("@/lib/podatki");
const c = await import("./ceniki-streznik");

describe("kupci in ceniki (strežnik)", () => {
  it("samo admin ureja; kupec, cena z vejico, arhiv, kaj če; vidi, kdor sme videti cene", async () => {
    const p = await podatki();
    const u = await p.seznamUporabnikov();
    const jaka = u.find((x) => x.ime === "Jaka")!;
    const ana = u.find((x) => x.ime === "Ana")!;
    const recept = (await p.receptPoId((await p.seznamReceptov())[0].id))!;
    const emb = recept.embalaza[1].kljuc; // omačnica

    await expect(c.dodajKupca(ana, { ime: "X" })).rejects.toThrow(/admin/);
    await expect(c.dodajKupca(jaka, { ime: " " })).rejects.toThrow(/ime/);
    const kt = await c.dodajKupca(jaka, { ime: " Kavarna Tiskarna ", opomba: "B2B" });
    expect(kt).toMatchObject({ ime: "Kavarna Tiskarna", opomba: "B2B", aktiven: true });
    await expect(c.dodajKupca(jaka, { ime: "kavarna tiskarna" })).rejects.toThrow(/že obstaja/);

    const v1 = await c.nastaviCeno(jaka, { kupecId: kt.id, receptId: recept.id, embalazaKljuc: emb, cena: "2,50", veljaOd: "2026-12-01" });
    expect(v1).toMatchObject({ cenaEur: 2.5, veljaOd: "2026-12-01", kajCe: false, vnesel: "Jaka" });
    await c.nastaviCeno(jaka, { kupecId: kt.id, receptId: recept.id, embalazaKljuc: emb, cena: "2,80" });
    await expect(c.nastaviCeno(jaka, { kupecId: kt.id, receptId: recept.id, embalazaKljuc: emb, cena: "abc" })).rejects.toThrow(/ceno/);
    await expect(c.nastaviCeno(jaka, { kupecId: kt.id, receptId: recept.id, embalazaKljuc: "ni", cena: "1" })).rejects.toThrow(/Embalaža/);
    await expect(c.nastaviCeno(jaka, { kupecId: "ni", receptId: recept.id, embalazaKljuc: emb, cena: "1" })).rejects.toThrow(/Kupec/);
    await expect(c.nastaviCeno(ana, { kupecId: kt.id, receptId: recept.id, embalazaKljuc: emb, cena: "1" })).rejects.toThrow(/admin/);

    const kajCe = await c.nastaviCeno(jaka, { kupecId: null, receptId: recept.id, embalazaKljuc: emb, cena: 5 });
    expect(kajCe).toMatchObject({ kajCe: true, kupecId: null });

    await c.nastaviAktivnostKupca(jaka, kt.id, false);
    await expect(c.nastaviCeno(jaka, { kupecId: kt.id, receptId: recept.id, embalazaKljuc: emb, cena: "1" })).rejects.toThrow(/arhiv/);
    expect((await p.seznamKupcev()).find((k) => k.id === kt.id)?.aktiven).toBe(false);

    const d = (await c.podatkiCenikov(jaka))!;
    expect(d.vnosi.length).toBe(3); // nič se ne briše
    expect(d.vrstice.map((x) => x.embalazaKljuc)).toEqual(recept.embalaza.map((e) => e.kljuc));
    expect(d.vrstice[0].strosekNepopoln).toBe(true); // cen surovin še ni
    expect(await c.podatkiCenikov(ana)).toBeNull();
    const sme = await p.posodobiUporabnika(ana.id, { pravice: ["vidi_cene"] });
    expect(await c.podatkiCenikov(sme)).not.toBeNull();
  });
});
