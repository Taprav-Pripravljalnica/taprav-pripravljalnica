import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
process.env.LOKALNA_BAZA = ":memory:";

const { podatki } = await import("@/lib/podatki");
const zs = await import("./zaloga-streznik");
const iz = await import("./izdaje-streznik");
const plan = await import("./plan-streznik");
const sz = await import("./seznam-streznik");
const { danes, dodajDni, zacetekTedna } = await import("./datum");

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

describe("zaloga surovin: inventura, poraba, odpis, prejem (strežnik)", () => {
  it("stanje in tedenski seznam", async () => {
    const p = await podatki();
    const jaka = (await p.seznamUporabnikov()).find((x) => x.vloga === "admin")!;
    const recept = (await p.receptPoId((await p.seznamReceptov())[0].id))!;
    const sest = recept.sestavine[0];
    const id = sest.surovinaId!;
    const ime = (await p.seznamSurovin()).find((s) => s.id === id)!.ime;
    const stanje = async () => (await zs.zalogaSurovinZdaj()).get(id);
    const pocakaj = () => new Promise((r) => setTimeout(r, 5));
    const narocilo = { nacin: "sarze" as const, sarze: 1, kosi: {} };
    const izvedi = async () => {
      const izvedba = await p.ustvariIzvedbo({
        uporabnikId: jaka.id, receptId: recept.id, receptVerzija: recept.trenutnaVerzija, planNalogaId: null,
        faktor: 1, narocilo, planiranoG: recept.osnovnaSarzaG, zacetek: Date.now(),
      });
      await p.shraniIzracunIzvedbe(izvedba, {
        uporabnikId: jaka.id, status: "koncano", konec: Date.now(), izplenKosi: {}, izplenG: 0, izplenPct: 0,
        komentar: null, koraki: [], pavze: [], odstopanja: [],
      });
    };

    await izvedi(); // pred prvo inventuro: stanja ni
    expect(await stanje()).toBeUndefined();

    await pocakaj();
    await expect(zs.shraniInventuro(jaka, {}, {})).rejects.toThrow(/Nič/);
    await expect(zs.shraniInventuro(jaka, { [id]: "abc" }, {})).rejects.toThrow(/količino/);
    await zs.shraniInventuro(jaka, { [id]: "100" }, {}); // 100 kg
    expect(await stanje()).toBe(100_000);

    await pocakaj();
    await izvedi();
    await p.dodajOdpis({ uporabnikId: jaka.id, izvedbaId: null, izdelekAliSurovina: ime.toUpperCase(), vrsta: null, surovinaId: null, kolicina: 500, enota: "g", razlog: "pokvarjeno", opomba: null });
    const po = 100_000 - sest.kolicinaG - 500;
    expect(await stanje()).toBeCloseTo(po, 1);

    // seznam tedna: »imamo« je izračunan, prejem po potrditvi prišteje, a samo enkrat
    const teden = zacetekTedna(dodajDni(danes(), 7));
    await p.dodajPlanNalogo({ datum: teden, receptId: recept.id, besedilo: null, narocilo: { ...narocilo, sarze: 50 }, opomba: null });
    await p.dodajPlanNalogo({ datum: danes(), receptId: recept.id, besedilo: null, narocilo, opomba: null });
    const vrstica = async () => (await sz.pripraviTeden(jaka, teden))!.vrstice.find((v) => v.surovinaId === id)!;
    expect((await vrstica()).zaloga).toBeCloseTo(po, 1);
    expect((await vrstica()).prej).toBeCloseTo(sest.kolicinaG, 1); // današnja odprta naloga

    const potrditev = await sz.potrdiTeden(jaka, teden);
    await pocakaj();
    await zs.shraniPrejem(jaka, teden, potrditev.id, { [id]: "20" });
    expect(await stanje()).toBeCloseTo(po + 20_000, 1);
    await expect(zs.shraniPrejem(jaka, teden, potrditev.id, { [id]: "20" })).rejects.toThrow(/že prejet/);
    expect((await sz.pripraviTeden(jaka, teden))!.prejem!.prejeto).not.toBeNull();
  });
});

describe("ciljna zaloga (strežnik)", () => {
  it("vnos, manjko in pravice", async () => {
    const p = await podatki();
    const u = await p.seznamUporabnikov();
    const jaka = u.find((x) => x.vloga === "admin")!;
    const ana = u.find((x) => x.ime === "Ana")!;
    const { kljuc, stanje } = (await zs.cilji())[0];
    const vnos = { cilj: String(stanje + 10), minimum: String(stanje + 1), poraba: "7,5" };

    await expect(zs.shraniCilj(ana, kljuc, vnos)).rejects.toThrow(/admin/);
    await expect(zs.shraniCilj(jaka, kljuc, { ...vnos, cilj: "0" })).rejects.toThrow(/večja/);
    await zs.shraniCilj(jaka, kljuc, vnos);
    expect((await zs.cilji()).find((i) => i.kljuc === kljuc)).toMatchObject({ manjka: 10, nujno: true, cilj: { poraba: 7.5 } });
    await expect(zs.odgovoriNaPredlog(jaka, kljuc, true)).rejects.toThrow(/Predloga ni/);
  });
});

describe("predlogi nalog po obhodu (Dopolnilo 3 F)", () => {
  it("manjko do cilja gre v plan v šaržah; drugič ne več; količino se da spremeniti", async () => {
    const p = await podatki();
    const u = await p.seznamUporabnikov();
    const jaka = u.find((x) => x.vloga === "admin")!;
    const ana = u.find((x) => x.ime === "Ana")!;
    const recept = (await p.receptPoId((await p.seznamReceptov())[0].id))!;
    // odstrani morebitne odprte naloge recepta iz prejšnjih testov
    for (const n of await p.planNaloge("2000-01-01", "2100-01-01")) {
      if (n.receptId === recept.id && n.status !== "koncano") await p.arhivirajPlanNalogo(n.id, jaka.id);
    }
    const e = recept.embalaza[0];
    const stanje = (await zs.zalogaZdaj()).find((i) => i.kljuc === `${recept.id}|${e.kljuc}`)!.stanje;
    await zs.shraniCilj(jaka, `${recept.id}|${e.kljuc}`, { cilj: String(stanje + 100), minimum: "0", poraba: "" });

    const predlog = (await zs.predlogiPlana()).get(recept.id)!;
    expect(predlog.vPlanu).toBeNull();
    expect(predlog.serije.length).toBeGreaterThan(0);
    await expect(zs.dodajPredlog(ana, recept.id)).rejects.toThrow(/admin/);
    await zs.dodajPredlog(jaka, recept.id);
    await expect(zs.dodajPredlog(jaka, recept.id)).rejects.toThrow(/že v planu/);

    const naloga = (await p.planNaloge(predlog.serije[0].datum, predlog.serije[0].datum)).find((n) => n.receptId === recept.id)!;
    expect(naloga.narocilo).toEqual(predlog.serije[0].narocilo);
    await expect(plan.spremeniKolicino(ana, naloga.id, { nacin: "kg", kg: 2, kosi: {} })).rejects.toThrow(/admin/);
    await plan.spremeniKolicino(jaka, naloga.id, { nacin: "kg", kg: 2, kosi: {} });
    expect((await p.planNalogaPoId(naloga.id))!.narocilo).toMatchObject({ nacin: "kg", kg: 2 });
  });
});

describe("ciklične naloge (Dopolnilo 3 F)", () => {
  it("termin cikla gre v plan le v svojem tednu; ob dovolj zaloge predlog izpusta", async () => {
    const p = await podatki();
    const jaka = (await p.seznamUporabnikov()).find((x) => x.vloga === "admin")!;
    const recept = (await p.receptPoId((await p.seznamReceptov())[0].id))!;
    for (const n of await p.planNaloge("2000-01-01", "2100-01-01")) {
      if (n.receptId === recept.id && n.status !== "koncano") await p.arhivirajPlanNalogo(n.id, jaka.id);
    }
    await plan.shraniCikel(jaka, { tednov: 6, trenutni: 1, prosti: [] });
    const cez1 = dodajDni(zacetekTedna(danes()), 7); // ponedeljek 2. tedna
    await plan.dodajFiksno(jaka, { danVTednu: 1, tedenCikla: 2, receptId: recept.id, besedilo: "", narocilo: null, opomba: "" });

    await plan.zagotoviFiksne(jaka, cez1, cez1, danes());
    await plan.zagotoviFiksne(jaka, dodajDni(cez1, 7), dodajDni(cez1, 7), danes());
    const vPlanu = async (d: string) => (await p.planNaloge(d, d)).filter((n) => n.receptId === recept.id);
    expect(await vPlanu(cez1)).toHaveLength(1);
    expect(await vPlanu(dodajDni(cez1, 7))).toHaveLength(0);

    const e = recept.embalaza[0];
    const kljuc = `${recept.id}|${e.kljuc}`;
    await zs.shraniInventuro(jaka, {}, { [kljuc]: "50" });
    await zs.shraniCilj(jaka, kljuc, { cilj: "0", minimum: "0", poraba: "0,001" });
    expect((await zs.predlogiCikla(jaka)).get(recept.id)).toMatchObject({ vrsta: "izpust", datum: cez1 });
    await zs.potrdiCiklicniPredlog(jaka, recept.id);
    expect(await vPlanu(cez1)).toHaveLength(0);
    expect((await zs.predlogiCikla(jaka)).has(recept.id)).toBe(false);
  });
});

describe("zaloga surovin: odpis s seznama in pod »drugo«", () => {
  it("s seznama se odšteje tudi po preimenovanju, »drugo« in izdelek nikoli", async () => {
    const p = await podatki();
    const jaka = (await p.seznamUporabnikov()).find((x) => x.vloga === "admin")!;
    const { dodajOdpisIzvenRecepta } = await import("./izvedbe-streznik");
    const su = await p.dodajSurovino({ ime: "Testni česen", enota: "g", kategorija: null, alergeni: [], opomba: null, prevodi: {} });
    await zs.shraniInventuro(jaka, { [su.id]: "10" }, {});
    await new Promise((r) => setTimeout(r, 5));
    const stanje = async () => (await zs.zalogaSurovinZdaj()).get(su.id);
    const v = { vrsta: "surovina" as const, id: su.id, ime: "", kolicina: 500, enota: "g" as const, razlog: "pokvarjeno", opomba: "" };

    await expect(dodajOdpisIzvenRecepta(jaka, { ...v, enota: "kos" })).rejects.toThrow(/v enoti g/);
    await expect(dodajOdpisIzvenRecepta(jaka, { ...v, id: "ni" })).rejects.toThrow(/ni na seznamu/);
    expect((await dodajOdpisIzvenRecepta(jaka, v)).izdelekAliSurovina).toBe("Testni česen");
    expect(await stanje()).toBe(9500);

    // »drugo« z natanko enakim imenom se ne odšteje
    await dodajOdpisIzvenRecepta(jaka, { ...v, vrsta: "drugo", id: null, ime: "Testni česen" });
    const recept = (await p.seznamReceptov())[0];
    await dodajOdpisIzvenRecepta(jaka, { ...v, vrsta: "izdelek", id: recept.id });
    expect(await stanje()).toBe(9500);

    await p.posodobiSurovino(su.id, { ime: "Česen po novem" });
    expect(await stanje()).toBe(9500);
  });
});

describe("sezona v ciljni zalogi", () => {
  it("manjko upošteva sezono meseca porabe; brez prodaje ostane cilj", async () => {
    const p = await podatki();
    const jaka = (await p.seznamUporabnikov()).find((x) => x.vloga === "admin")!;
    const recept = (await p.receptPoId((await p.seznamReceptov())[0].id))!;
    const emb = recept.embalaza[1].kljuc;
    const kljuc = `${recept.id}|${emb}`;
    await p.shraniCilj({ receptId: recept.id, embalazaKljuc: emb, cilj: 100, minimum: 10, poraba: null, zavrnjenoPovprecje: null }, jaka.id);
    const vrstica = async () => (await zs.cilji()).find((i) => i.kljuc === kljuc)!;
    const brez = await vrstica();
    expect(brez.zaradiSezone).toBe(0);

    const mesecPorabe = Number(dodajDni(danes(), Math.min(brez.rokDni ?? 14, 14)).slice(5, 7));
    const vrstice = Array.from({ length: 12 }, (_, i) => {
      const mesec = `${i === 0 ? 2025 : 2026}-${String(i === 0 ? 12 : i).padStart(2, "0")}`;
      const v = Number(mesec.slice(5)) === mesecPorabe ? 400 : 100;
      return { mesec, artikel: "X", kljuc: "x", kanal: "direktno" as const, stranka: null, enota: "x", kolicina: v, vrednost: v };
    });
    await p.zamenjajProdajo(vrstice, jaka.id);
    const z = await vrstica();
    if (mesecPorabe === Number(danes().slice(5, 7))) expect(z.zaradiSezone).toBe(0); // isti mesec: razmerje 1
    else {
      expect(z.sezona).toBe(1.5);
      expect(z.zaradiSezone).toBeGreaterThan(0);
      expect(z.sezonaOkvirno).toBe(true);
      expect(z.manjka).toBe(Math.max(0, 100 + z.zaradiZaprtja + z.zaradiSezone - z.stanje));
    }
  });
});
