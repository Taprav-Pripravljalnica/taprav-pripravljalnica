import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
process.env.LOKALNA_BAZA = ":memory:";

const { podatki } = await import("@/lib/podatki");
const r = await import("./recepti-streznik");

type U = NonNullable<Awaited<ReturnType<Awaited<ReturnType<typeof podatki>>["uporabnikPoId"]>>>;
let jaka: U, ana: U;

beforeAll(async () => {
  const u = await (await podatki()).seznamUporabnikov();
  jaka = u.find((x) => x.ime === "Jaka")!;
  ana = u.find((x) => x.ime === "Ana")!;
});

describe("urejanje receptov in surovin", () => {
  it("samo admin ureja", async () => {
    await expect(r.shraniRecept(ana, null, {})).rejects.toThrow(/admin/);
    await expect(r.dodajSurovino(ana, { ime: "Med" })).rejects.toThrow(/admin/);
  });

  it("surovine: dodaj, uredi, arhiviraj; podvojeno ime zavrne", async () => {
    const med = await r.dodajSurovino(jaka, { ime: " Med ", enota: "g", alergeni: ["", "Mleko", "mleko"] });
    expect(med).toMatchObject({ ime: "Med", alergeni: ["mleko"], aktivna: true });
    await expect(r.dodajSurovino(jaka, { ime: "MED" })).rejects.toThrow(/že obstaja/);
    expect(await r.posodobiSurovino(jaka, med.id, { ime: "Med cvetlični", kategorija: "Sladila" })).toMatchObject({
      ime: "Med cvetlični",
      kategorija: "Sladila",
    });
    expect((await r.nastaviAktivnostSurovine(jaka, med.id, false)).aktivna).toBe(false);
  });

  it("spremeni recept: nova verzija, stara ostane, osnovna šarža = vsota", async () => {
    const p = await podatki();
    const [{ id }] = await p.seznamReceptov();
    const stari = (await p.receptPoId(id))!;
    const dolgo = "Pakiranje: ".padEnd(250, "a"); // dolg opis se ob shranjevanju ne sme odrezati
    const novId = await r.shraniRecept(jaka, id, {
      ...stari,
      pripomocki: [...stari.pripomocki, dolgo],
      sestavine: stari.sestavine.map((s, i) => (i === 0 ? { ...s, kolicinaG: 9000 } : s)),
    });
    expect(novId).toBe(id);
    const nov = (await p.receptPoId(id))!;
    expect(nov.trenutnaVerzija).toBe(2);
    expect(nov.osnovnaSarzaG).toBe(16220);
    expect(nov.pripomocki.at(-1)).toBe(dolgo);
    expect((await p.receptVerzija(id, 1))?.osnovnaSarzaG).toBe(17220);
    await expect(r.shraniRecept(jaka, id, { ...stari, koraki: [] })).rejects.toThrow(/vsaj en korak/);
  });

  it("podvoji: kopija je neaktivna in ima enako vsebino, izvirnik ostane", async () => {
    const p = await podatki();
    const [{ id }] = await p.seznamReceptov();
    const izvirnik = (await p.receptPoId(id))!;
    await expect(r.podvojiRecept(ana, id, "Kopija")).rejects.toThrow(/admin/);
    await expect(r.podvojiRecept(jaka, id, "  ")).rejects.toThrow(/ime recepta/);
    await expect(r.podvojiRecept(jaka, id, izvirnik.ime.toUpperCase())).rejects.toThrow(/že obstaja/);
    const novId = await r.podvojiRecept(jaka, id, " Kopija omake ");
    expect(novId).not.toBe(id);
    const brezId = (koraki: typeof izvirnik.koraki) => koraki.map(({ id: _id, ...k }) => (void _id, k));
    const kopija = (await p.receptPoId(novId))!;
    expect({ ...kopija, koraki: brezId(kopija.koraki), prevodi: null }).toEqual({
      ...izvirnik, id: novId, ime: "Kopija omake", stevilka: null, aktiven: false, trenutnaVerzija: 1, koraki: brezId(izvirnik.koraki), prevodi: null,
    });
    expect(await p.receptPoId(id)).toEqual(izvirnik);
  });

  it("prevodi: shranijo se kot nova verzija, urejanje slovenščine jih ohrani", async () => {
    const p = await podatki();
    const [{ id }] = await p.seznamReceptov();
    await expect(r.shraniPrevode(ana, id, "en", {})).rejects.toThrow(/admin/);
    await expect(
      r.shraniPrevode(jaka, id, "en", { koraki: [{ besedilo: "Weigh everything." }] }),
    ).rejects.toThrow(/Korak 1: manjka/);
    await r.shraniPrevode(jaka, id, "en", { ime: "Herb sauce", koraki: [{}, { besedilo: "Mix." }] });
    let rec = (await p.receptPoId(id))!;
    expect(rec.prevodi?.en?.ime).toBe("Herb sauce");
    const v = rec.trenutnaVerzija;
    await r.shraniRecept(jaka, id, { ...rec, prevodi: undefined, stdCasDeloMin: 31 });
    rec = (await p.receptPoId(id))!;
    expect(rec.trenutnaVerzija).toBe(v + 1);
    expect(rec.prevodi?.en?.koraki?.[1].besedilo).toBe("Mix.");
    // zamenjan vrstni red: prevod gre za besedilom, ne za mestom; spremenjeno besedilo ostane brez prevoda
    const [k0, k1, ...ostali] = rec.koraki;
    await r.shraniRecept(jaka, id, { ...rec, koraki: [k1, k0, ...ostali] });
    rec = (await p.receptPoId(id))!;
    expect(rec.prevodi?.en?.koraki?.map((k) => k.besedilo).slice(0, 2)).toEqual(["Mix.", ""]);
    await r.shraniRecept(jaka, id, { ...rec, koraki: [{ ...k1, besedilo: `${k1.besedilo} Dobro.` }, k0, ...ostali] });
    expect((await p.receptPoId(id))!.prevodi?.en?.koraki?.[0].besedilo).toBe("");

    const sol = (await p.seznamSurovin()).find((x) => x.ime === "Sol")!;
    expect((await r.posodobiSurovino(jaka, sol.id, { ime: "Sol", enota: "g", prevodi: { en: "Salt", xx: "?" } })).prevodi).toEqual({ en: "Salt" });
  });

  it("besedilo koraka med delom: samo s pravico »ureja recepte«, nova verzija", async () => {
    const p = await podatki();
    const [{ id }] = await p.seznamReceptov();
    const stari = (await p.receptPoId(id))!;
    await expect(r.shraniBesediloKoraka(ana, id, 0, stari.koraki[0].besedilo, "Novo")).rejects.toThrow(/pravice/);
    const smeAna = await p.posodobiUporabnika(ana.id, { pravice: ["ureja_recepte"] });
    await expect(r.shraniBesediloKoraka(smeAna, id, 0, stari.koraki[0].besedilo, "  ")).rejects.toThrow(/obvezno/);
    await expect(r.shraniBesediloKoraka(smeAna, id, 0, "staro besedilo", "Novo")).rejects.toThrow(/medtem/);
    await r.shraniBesediloKoraka(smeAna, id, 0, stari.koraki[0].besedilo, " Novo besedilo ");
    const nov = (await p.receptPoId(id))!;
    expect(nov.trenutnaVerzija).toBe(stari.trenutnaVerzija + 1);
    expect(nov.koraki[0].besedilo).toBe("Novo besedilo");
    expect((await p.receptVerzija(id, stari.trenutnaVerzija))!.koraki[0].besedilo).toBe(stari.koraki[0].besedilo);
    await p.posodobiUporabnika(ana.id, { pravice: [] });
  });

  it("nov recept", async () => {
    const p = await podatki();
    const sol = (await p.seznamSurovin()).find((s) => s.ime === "Sol")!;
    const id = await r.shraniRecept(jaka, null, {
      ime: "Slana voda",
      sestavine: [{ kljuc: "sol", surovinaId: sol.id, kolicinaG: 10 }],
      koraki: [{ faza: "delo", besedilo: "Raztopi {sol}.", kkt: [] }],
    });
    expect((await p.receptPoId(id))).toMatchObject({ ime: "Slana voda", osnovnaSarzaG: 10, trenutnaVerzija: 1 });
  });

  it("samodejni prevod: seznam manjkajočega, zavrnitve, dopolnitev", async () => {
    const p = await podatki();
    const m = await r.manjkajociPrevodi(jaka);
    expect(m.recepti.length).toBeGreaterThan(0);
    await expect(r.manjkajociPrevodi(ana)).rejects.toThrow(/admin/);
    await expect(r.dopolniPrevodRecepta(ana, "x", 1, {})).rejects.toThrow(/admin/);
    await expect(r.dopolniPrevodeSurovin(ana, {})).rejects.toThrow(/admin/);

    const { id, verzija, nizi } = m.recepti[0];
    await expect(r.dopolniPrevodRecepta(jaka, id, verzija + 5, {})).rejects.toThrow(/medtem/);
    await expect(r.dopolniPrevodRecepta(jaka, id, verzija, [])).rejects.toThrow(/slovar/);
    // nič se ne zapolni: nova verzija se ne naredi
    const ostalo0 = await r.dopolniPrevodRecepta(jaka, id, verzija, { neznano: "x" });
    expect(ostalo0).toBe(nizi.length);
    expect((await p.receptPoId(id))!.trenutnaVerzija).toBe(verzija);
    // zapolni eno besedilo
    const ostalo = await r.dopolniPrevodRecepta(jaka, id, verzija, { [nizi[0]]: nizi[0] });
    expect(ostalo).toBe(nizi.length - 1);
    expect((await p.receptPoId(id))!.trenutnaVerzija).toBe(verzija + 1);

    const sur = m.surovine[0];
    expect(await r.dopolniPrevodeSurovin(jaka, { [sur.id]: sur.ime + " en" })).toBe(1);
    expect((await p.seznamSurovin()).find((x) => x.id === sur.id)!.prevodi.en).toBe(sur.ime + " en");
    expect(await r.dopolniPrevodeSurovin(jaka, { [sur.id]: "Drugo" })).toBe(0); // obstoječi ostane
  });
});
