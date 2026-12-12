import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
process.env.LOKALNA_BAZA = ":memory:";

const { podatki } = await import("@/lib/podatki");
const zs = await import("./zaloga-streznik");
const iz = await import("./izdaje-streznik");
const plan = await import("./plan-streznik");
const { danes } = await import("./datum");

describe("obhod in naloga izdaje (strežnik)", () => {
  it("naročilo naredi nalogo, izdaja jo zapre; obhod popravi zalogo", async () => {
    const p = await podatki();
    const u = await p.seznamUporabnikov();
    const jaka = u.find((x) => x.vloga === "admin")!;
    const ana = u.find((x) => x.ime === "Ana")!;
    const recept = (await p.receptPoId((await p.seznamReceptov())[0].id))!;
    const emb = recept.embalaza[1].kljuc;
    const kljuc = `${recept.id}|${emb}`;
    const stanje = async () => (await zs.zalogaZdaj()).find((i) => i.kljuc === kljuc)!.stanje;

    const obhod = await plan.dodaj(jaka, { datum: danes(), vrsta: "obhod", receptId: null, besedilo: "", narocilo: null, opomba: "" });
    await expect(plan.koncaj(jaka, obhod)).rejects.toThrow(/obhod/i);
    await expect(zs.shraniObhod(ana, obhod, { [kljuc]: "40" })).rejects.toThrow(/pravice/);
    await expect(zs.shraniObhod(jaka, obhod, { [kljuc]: "-1" })).rejects.toThrow(/cela števila/);
    await zs.shraniObhod(jaka, obhod, { [kljuc]: "40" });
    expect(await stanje()).toBe(40);
    expect((await p.planNalogaPoId(obhod))!.status).toBe("koncano");
    await expect(zs.shraniObhod(jaka, obhod, { [kljuc]: "1" })).rejects.toThrow(/že shranjen/);

    const kupec = await p.dodajKupca({ ime: "Kavarna", opomba: null });
    const n = await iz.dodajNarocilo(jaka, { kupecId: kupec.id, receptId: recept.id, embalazaKljuc: emb, kolicina: 10 });
    const naloga = (await p.nalogaNarocila(n.id))!;
    expect(naloga).toMatchObject({ vrsta: "izdaja", status: "odprto", datum: danes() });
    await expect(iz.koncajIzdajo(ana, naloga.id, 10)).rejects.toThrow(/prevzemi/);

    await plan.prevzemi(ana, naloga.id);
    await new Promise((r) => setTimeout(r, 5)); // izdaja mora biti po štetju
    await iz.koncajIzdajo(ana, naloga.id, 6);
    expect((await p.nalogaNarocila(n.id))!.status).toBe("prevzeto"); // delna izdaja
    await iz.koncajIzdajo(ana, naloga.id, 4);
    expect((await p.nalogaNarocila(n.id))!.status).toBe("koncano");
    expect(await stanje()).toBe(30);

    await iz.stornirajIzdajo(jaka, (await p.seznamIzdaj()).find((i) => i.kolicina === 4)!.id);
    expect((await p.nalogaNarocila(n.id))!.status).toBe("prevzeto");
    await iz.nastaviStatusNarocila(jaka, n.id, "preklicano");
    expect(await p.nalogaNarocila(n.id)).toBeNull();
  });
});
