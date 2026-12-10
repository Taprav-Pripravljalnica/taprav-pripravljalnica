import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
process.env.LOKALNA_BAZA = ":memory:";

const { podatki } = await import("@/lib/podatki");
const iz = await import("./izdaje-streznik");

describe("naročila in izdaje (strežnik)", () => {
  it("pravica, preverjanja, delna izdaja, samodejno zapiranje, storno", async () => {
    const p = await podatki();
    const u = await p.seznamUporabnikov();
    const ana = u.find((x) => x.ime === "Ana")!;
    const recept = (await p.receptPoId((await p.seznamReceptov())[0].id))!;
    const emb = recept.embalaza[1].kljuc;
    const kupec = await p.dodajKupca({ ime: "Kavarna Tiskarna", opomba: null });
    const osnova = { kupecId: kupec.id, receptId: recept.id, embalazaKljuc: emb };

    // brez pravice ne gre; s pravico »ureja zalogo« gre
    await expect(iz.dodajNarocilo(ana, { ...osnova, kolicina: 20 })).rejects.toThrow(/pravice/);
    expect(await iz.podatkiIzdaj(ana)).toBeNull();
    const ureja = await p.posodobiUporabnika(ana.id, { pravice: ["ureja_zalogo"] });

    await expect(iz.dodajNarocilo(ureja, { ...osnova, kolicina: 0 })).rejects.toThrow(/Količina/);
    await expect(iz.dodajNarocilo(ureja, { ...osnova, kolicina: 2.5 })).rejects.toThrow(/Količina/);
    await expect(iz.dodajNarocilo(ureja, { ...osnova, embalazaKljuc: "ni", kolicina: 5 })).rejects.toThrow(/Embalaža/);
    await expect(iz.dodajNarocilo(ureja, { ...osnova, kolicina: 5, rok: "ne" })).rejects.toThrow(/Rok/);

    const n = await iz.dodajNarocilo(ureja, { ...osnova, kolicina: "20", rok: "2026-12-20", opomba: " hitro " });
    expect(n).toMatchObject({ kolicina: 20, status: "odprto", izdano: 0, rok: "2026-12-20", opomba: "hitro", ustvaril: "Ana" });

    // izdaja ne sme biti za drugega kupca ali v prihodnosti
    const drug = await p.dodajKupca({ ime: "Drug", opomba: null });
    await expect(iz.izdaj(ureja, { ...osnova, kupecId: drug.id, kolicina: 5, narociloId: n.id })).rejects.toThrow(/ne ujema/);
    await expect(iz.izdaj(ureja, { ...osnova, kolicina: 5, datum: "2999-01-01" })).rejects.toThrow(/prihodnost/);

    // delna izdaja: naročilo ostane odprto
    const i1 = await iz.izdaj(ureja, { ...osnova, kolicina: 12, narociloId: n.id });
    expect(i1).toMatchObject({ kolicina: 12, narociloId: n.id, vnesel: "Ana" });
    expect((await p.seznamNarocil())[0]).toMatchObject({ izdano: 12, status: "odprto" });

    // polna izdaja zapre naročilo
    const i2 = await iz.izdaj(ureja, { ...osnova, kolicina: 8, narociloId: n.id });
    expect((await p.seznamNarocil())[0]).toMatchObject({ izdano: 20, status: "zaprto" });
    await expect(iz.izdaj(ureja, { ...osnova, kolicina: 1, narociloId: n.id })).rejects.toThrow(/ni odprto/);

    // storno ponovno odpre naročilo, nič se ne briše; dvojni storno ni mogoč
    const s = await iz.stornirajIzdajo(ureja, i2.id);
    expect(s).toMatchObject({ kolicina: -8, stornoOd: i2.id });
    expect((await p.seznamNarocil())[0]).toMatchObject({ izdano: 12, status: "odprto" });
    await expect(iz.stornirajIzdajo(ureja, i2.id)).rejects.toThrow(/že stornirana/);
    await expect(iz.stornirajIzdajo(ureja, s.id)).rejects.toThrow(/Storno/);
    expect((await p.seznamIzdaj()).length).toBe(3);

    // izdaja brez naročila (prosta); preklic naročila
    const prosta = await iz.izdaj(ureja, { ...osnova, kolicina: 3 });
    expect(prosta.narociloId).toBeNull();
    expect((await iz.nastaviStatusNarocila(ureja, n.id, "preklicano")).status).toBe("preklicano");
    await expect(iz.izdaj(ureja, { ...osnova, kolicina: 1, narociloId: n.id })).rejects.toThrow(/ni odprto/);

    // arhiviran kupec ne dobi izdaj
    await p.posodobiKupca(drug.id, { aktiven: false });
    await expect(iz.izdaj(ureja, { ...osnova, kupecId: drug.id, kolicina: 1 })).rejects.toThrow(/arhiv/);

    const d = (await iz.podatkiIzdaj(ureja))!;
    expect(d.izdelki.length).toBe(recept.embalaza.length);
    expect(d.izdaje.length).toBe(4);
  });
});
