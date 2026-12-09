// Skupni testi (»pogodba«) za vsako izvedbo podatkovne plasti.
// Lokalna baza in Supabase (Postgres) morata opraviti iste teste.

import { describe, expect, it } from "vitest";
import { SMETANOVA_OMAKA, TESTNI_UPORABNIKI } from "./testni-podatki";
import { MAKS_NAPACNIH_PRIJAV, type Podatki } from "./vmesnik";

export function pogodbaPodatkov(ime: string, nova: () => Promise<Podatki>) {
  describe(`${ime}: testni podatki`, () => {
    it("vnese 2 admina in 3 uporabnike", async () => {
      const u = await (await nova()).seznamUporabnikov();
      expect(u.filter((x) => x.vloga === "admin")).toHaveLength(2);
      expect(u.filter((x) => x.vloga === "uporabnik")).toHaveLength(3);
    });

    it("vnese recept Smetanova omaka z vsemi deli", async () => {
      const p = await nova();
      const [povzetek] = await p.seznamReceptov();
      const r = (await p.receptPoId(povzetek.id))!;
      expect(r.ime).toBe("Smetanova omaka z zelišči");
      expect(r.osnovnaSarzaG).toBe(17220);
      expect(r.izgubePct).toBe(0);
      expect(r.sestavine.map((s) => s.kljuc)).toEqual(SMETANOVA_OMAKA.sestavine.map((s) => s.kljuc));
      expect(r.sestavine[0].kolicinaG).toBe(10000);
      expect(r.pripomocki).toEqual(SMETANOVA_OMAKA.pripomocki);
      expect(r.kktPredZacetkom).toEqual(SMETANOVA_OMAKA.kktPredZacetkom);
      expect(r.embalaza.map((e) => e.kljuc)).toEqual(["vrecka_kt", "omacnica"]);
      expect(r.embalaza[0]).toMatchObject({ vsebinaG: 1000, kupec: "KT", nalepka: true });
      expect(r.koraki).toHaveLength(6);
      expect(r.koraki[2].pogoj).toBe("st_vrecka_kt > 0");
      expect(r.koraki[1].kkt).toEqual(SMETANOVA_OMAKA.koraki[1].kkt);
      expect(r.koraki[5].faza).toBe("pospravljanje");
      expect(r.alergeni).toEqual(["mleko", "jajca", "gorčica"]);
      expect(r.trenutnaVerzija).toBe(1);
    });
  });

  describe(`${ime}: prijava s PIN-om`, () => {
    it("najde uporabnika po pravem PIN-u, ne po napačnem", async () => {
      const p = await nova();
      const { ime: imeU, pin } = TESTNI_UPORABNIKI[2];
      expect((await p.uporabnikPoPinu(pin))?.ime).toBe(imeU);
      expect(await p.uporabnikPoPinu("9999")).toBeNull();
      expect(await p.uporabnikPoPinu("abc")).toBeNull();
    });

    it("zavrne podvojen ali neveljaven PIN", async () => {
      const p = await nova();
      await expect(
        p.ustvariUporabnika({ ime: "X", vloga: "uporabnik", pin: TESTNI_UPORABNIKI[0].pin }),
      ).rejects.toThrow(/že uporablja/);
      await expect(p.ustvariUporabnika({ ime: "X", vloga: "uporabnik", pin: "12" })).rejects.toThrow();
      const novi = await p.ustvariUporabnika({ ime: "Nina", vloga: "uporabnik", pin: "8080" });
      expect((await p.uporabnikPoPinu("8080"))?.id).toBe(novi.id);
    });

    it("uredi uporabnika, zamenja PIN, arhiv onemogoči prijavo", async () => {
      const p = await nova();
      const ana = (await p.uporabnikPoPinu(TESTNI_UPORABNIKI[2].pin))!;
      expect(await p.posodobiUporabnika(ana.id, { ime: " Ana K. ", vloga: "admin" })).toMatchObject({ ime: "Ana K.", vloga: "admin", aktiven: true });
      await expect(p.nastaviPin(ana.id, TESTNI_UPORABNIKI[0].pin)).rejects.toThrow(/že uporablja/);
      await expect(p.nastaviPin(ana.id, "12a4")).rejects.toThrow();
      await p.nastaviPin(ana.id, TESTNI_UPORABNIKI[2].pin); // isti kot prej je dovoljen
      await p.nastaviPin(ana.id, "7070");
      expect(await p.uporabnikPoPinu(TESTNI_UPORABNIKI[2].pin)).toBeNull();
      expect((await p.uporabnikPoPinu("7070"))?.id).toBe(ana.id);
      expect(ana.jezik).toBe("sl");
      await p.nastaviJezik(ana.id, "hi");
      expect((await p.uporabnikPoId(ana.id))?.jezik).toBe("hi");
      await p.posodobiUporabnika(ana.id, { aktiven: false });
      expect(await p.uporabnikPoPinu("7070")).toBeNull();
      expect((await p.uporabnikPoId(ana.id))?.aktiven).toBe(false);
    });

    it("po 5 napačnih poskusih zaklene prijavo", async () => {
      const p = await nova();
      for (let i = 0; i < MAKS_NAPACNIH_PRIJAV - 1; i++) await p.zabeleziNapacnoPrijavo("naprava-1");
      expect(await p.prijavaZaklenjenaDo("naprava-1")).toBeNull();
      expect(await p.steviloNapacnihPrijav("naprava-1")).toBe(MAKS_NAPACNIH_PRIJAV - 1);
      await p.zabeleziNapacnoPrijavo("naprava-1");
      expect(await p.prijavaZaklenjenaDo("naprava-1")).not.toBeNull();
      expect(await p.prijavaZaklenjenaDo("naprava-2")).toBeNull();
      await p.pocistiPoskusePrijave("naprava-1");
      expect(await p.prijavaZaklenjenaDo("naprava-1")).toBeNull();
    });
  });

  describe(`${ime}: verzije receptov`, () => {
    it("vsako shranjevanje ustvari novo verzijo, stara ostane v zgodovini", async () => {
      const p = await nova();
      const [{ id }] = await p.seznamReceptov();
      const [jaka] = await p.seznamUporabnikov();
      const r = (await p.receptPoId(id))!;
      const spremenjen = await p.shraniRecept({ ...r, izgubePct: 2 }, jaka.id, id);
      expect(spremenjen.trenutnaVerzija).toBe(2);
      expect(spremenjen.izgubePct).toBe(2);
      expect(spremenjen.koraki).toHaveLength(6);
      const verzije = await p.verzijeRecepta(id);
      expect(verzije.map((v) => v.verzija)).toEqual([2, 1]);
      expect(verzije[1].vsebina.izgubePct).toBe(0);
      expect(verzije[0].spremenilId).toBe(jaka.id);
      expect((await p.receptVerzija(id, 1))?.izgubePct).toBe(0);

      // prevodi so del recepta in verzije
      const sPrevodi = await p.shraniRecept(
        { ...spremenjen, prevodi: { en: { ime: "Herb sour cream sauce", koraki: [{ besedilo: "Weigh {kisla_smetana}." }] } } },
        jaka.id,
        id,
      );
      expect(sPrevodi.prevodi?.en?.ime).toBe("Herb sour cream sauce");
      expect((await p.receptVerzija(id, 3))?.prevodi?.en?.koraki?.[0].besedilo).toBe("Weigh {kisla_smetana}.");
      expect((await p.receptVerzija(id, 1))?.prevodi ?? {}).toEqual({});
    });
  });

  describe(`${ime}: surovine`, () => {
    it("šifrant: recept je povezan s surovinami, ime je unikatno, arhiv namesto brisanja", async () => {
      const p = await nova();
      const surovine = await p.seznamSurovin();
      expect(surovine).toHaveLength(9);
      expect(surovine.find((x) => x.ime === "Majoneza")).toMatchObject({ alergeni: ["jajca", "gorčica"], aktivna: true });

      const [{ id }] = await p.seznamReceptov();
      const r = (await p.receptPoId(id))!;
      expect(r.sestavine.every((s) => s.surovinaId)).toBe(true);
      expect(r.sestavine[0].surovinaId).toBe(surovine.find((x) => x.ime === "Kisla smetana")!.id);

      await expect(
        p.dodajSurovino({ ime: "majoneza", enota: "g", kategorija: null, alergeni: [], opomba: null, prevodi: {} }),
      ).rejects.toThrow(/že obstaja/);
      const nova_ = await p.dodajSurovino({
        ime: "Limonin sok",
        enota: "g",
        kategorija: "Sokovi",
        alergeni: [],
        opomba: null,
        prevodi: { en: "Lemon juice" },
      });
      expect(nova_.prevodi).toEqual({ en: "Lemon juice" });
      const posodobljena = await p.posodobiSurovino(nova_.id, { kategorija: "Sadje", aktivna: false });
      expect(posodobljena).toMatchObject({ ime: "Limonin sok", kategorija: "Sadje", aktivna: false });
      await expect(p.posodobiSurovino(nova_.id, { ime: "Sol" })).rejects.toThrow(/že obstaja/);
      expect((await p.seznamSurovin()).map((x) => x.ime)).toContain("Limonin sok");
    });
  });

  describe(`${ime}: plan dela`, () => {
    it("doda, prevzame (samo eden), posodobi in izbriše nalogo", async () => {
      const p = await nova();
      const [{ id: receptId }] = await p.seznamReceptov();
      const [ana, jaka] = await p.seznamUporabnikov();
      const narocilo = { nacin: "sarze" as const, sarze: 1, kosi: { vrecka_kt: 5 } };
      const n1 = await p.dodajPlanNalogo({ datum: "2026-12-09", receptId, besedilo: null, narocilo, opomba: "KT" });
      const n2 = await p.dodajPlanNalogo({
        datum: "2026-12-09",
        receptId: null,
        besedilo: "Čiščenje hladilnice",
        narocilo: null,
        opomba: null,
      });
      await p.dodajPlanNalogo({ datum: "2026-12-11", receptId: null, besedilo: "Inventura", narocilo: null, opomba: null });
      await p.dodajPlanNalogo({ datum: "2026-12-20", receptId: null, besedilo: "Kasneje", narocilo: null, opomba: null });

      const teden = await p.planNaloge("2026-12-09", "2026-12-13");
      expect(teden.map((n) => [n.datum, n.vrstniRed])).toEqual([
        ["2026-12-09", 0],
        ["2026-12-09", 1],
        ["2026-12-11", 0],
      ]);
      expect(teden[0]).toMatchObject({ id: n1, receptIme: "Smetanova omaka z zelišči", status: "odprto", opomba: "KT" });
      expect(teden[0].narocilo).toEqual(narocilo);
      expect(teden[1]).toMatchObject({ id: n2, besedilo: "Čiščenje hladilnice", receptId: null, narocilo: null });

      expect(await p.prevzemiNalogo(n1, ana.id)).toBe(true);
      expect(await p.prevzemiNalogo(n1, jaka.id)).toBe(false);
      const prevzeta = (await p.planNalogaPoId(n1))!;
      expect(prevzeta).toMatchObject({ status: "prevzeto", prevzelId: ana.id, prevzelIme: ana.ime });
      expect(prevzeta.prevzelCas).toBeTypeOf("number");

      await p.posodobiNalogo(n1, { status: "koncano", koncalId: ana.id });
      expect(await p.planNalogaPoId(n1)).toMatchObject({ status: "koncano", koncalIme: ana.ime });
      await p.posodobiNalogo(n2, { status: "prevzeto", prevzelId: jaka.id });
      await p.posodobiNalogo(n2, { status: "odprto", prevzelId: null });
      expect(await p.planNalogaPoId(n2)).toMatchObject({ status: "odprto", prevzelId: null, prevzelCas: null });

      const izvedba = await p.ustvariIzvedbo({
        uporabnikId: ana.id,
        receptId,
        receptVerzija: 1,
        planNalogaId: n1,
        faktor: 1,
        narocilo,
        planiranoG: 17220,
        zacetek: Date.now(),
      });
      expect((await p.izvedbaPoId(izvedba))?.planNalogaId).toBe(n1);
      // Odstranitev = arhiv: ni več v planu, a ostane v zgodovini (z izvedbo vred)
      await p.arhivirajPlanNalogo(n1, jaka.id);
      expect((await p.planNaloge("2026-12-09", "2026-12-13")).map((n) => n.id)).not.toContain(n1);
      const arhivirana = (await p.planNalogaPoId(n1))!;
      expect(arhivirana.arhivirano).toBeTypeOf("number");
      expect(arhivirana.status).toBe("koncano");
      expect((await p.izvedbaPoId(izvedba))?.planNalogaId).toBe(n1);
      expect(await p.prevzemiNalogo(n2, ana.id)).toBe(true);
      await p.posodobiNalogo(n2, { status: "odprto", prevzelId: null });
      await p.arhivirajPlanNalogo(n2, jaka.id);
      expect(await p.prevzemiNalogo(n2, ana.id)).toBe(false);
    });
  });

  describe(`${ime}: tedenski plan in fiksne naloge`, () => {
    it("razporedi naloge po dnevih in vrstnem redu", async () => {
      const p = await nova();
      const nova1 = (b: string, d = "2026-12-14") =>
        p.dodajPlanNalogo({ datum: d, receptId: null, besedilo: b, narocilo: null, opomba: null });
      const a = await nova1("A");
      const b = await nova1("B");
      const c = await nova1("C", "2026-12-15");
      await p.razporediDan("2026-12-15", [b, c]);
      await p.razporediDan("2026-12-14", [a]);
      const teden = await p.planNaloge("2026-12-14", "2026-12-20");
      expect(teden.map((n) => [n.datum, n.besedilo, n.vrstniRed])).toEqual([
        ["2026-12-14", "A", 0],
        ["2026-12-15", "B", 0],
        ["2026-12-15", "C", 1],
      ]);
    });

    it("fiksna naloga se na isti dan doda samo enkrat, tudi po odstranitvi", async () => {
      const p = await nova();
      const [{ id: receptId }] = await p.seznamReceptov();
      const narocilo = { nacin: "sarze" as const, sarze: 1, kosi: {} };
      const id = await p.dodajFiksno({ danVTednu: 1, receptId, besedilo: null, narocilo, opomba: "vsak ponedeljek" });
      const [f] = await p.seznamFiksnih();
      expect(f).toMatchObject({ id, danVTednu: 1, receptIme: "Smetanova omaka z zelišči", aktivna: true, opomba: "vsak ponedeljek" });
      expect(f.narocilo).toEqual(narocilo);

      expect(await p.dodajIzFiksne(f, "2026-12-14")).toBe(true);
      expect(await p.dodajIzFiksne(f, "2026-12-14")).toBe(false);
      const [n] = await p.planNaloge("2026-12-14", "2026-12-14");
      expect(n).toMatchObject({ fiksnaNalogaId: id, receptId, opomba: "vsak ponedeljek", status: "odprto" });
      await p.arhivirajPlanNalogo(n.id, (await p.seznamUporabnikov())[0].id);
      expect(await p.dodajIzFiksne(f, "2026-12-14")).toBe(false);
      expect(await p.dodajIzFiksne(f, "2026-12-21")).toBe(true);
      // premik na drug dan ne povzroči ponovnega dodajanja na prvotni dan
      const [n21] = await p.planNaloge("2026-12-21", "2026-12-21");
      await p.razporediDan("2026-12-22", [n21.id]);
      expect(await p.dodajIzFiksne(f, "2026-12-21")).toBe(false);
      expect(await p.dodajIzFiksne(f, "2026-12-22")).toBe(true);

      await p.nastaviFiksnoAktivno(id, false);
      expect((await p.seznamFiksnih())[0].aktivna).toBe(false);
    });
  });

  describe(`${ime}: izvedbe in odpisi`, () => {
    it("shrani izvedbo, dogodke (brez podvajanja), izračun in odpis", async () => {
      const p = await nova();
      const [{ id: receptId }] = await p.seznamReceptov();
      const [u] = await p.seznamUporabnikov();
      const zacetek = Date.UTC(2026, 11, 9, 8, 0, 0);
      const id = await p.ustvariIzvedbo({
        uporabnikId: u.id,
        receptId,
        receptVerzija: 1,
        planNalogaId: null,
        faktor: 1,
        narocilo: { nacin: "sarze", sarze: 1, kosi: { vrecka_kt: 5 } },
        planiranoG: 17220,
        zacetek,
      });
      const iz = (await p.izvedbaPoId(id))!;
      expect(iz).toMatchObject({ status: "priprava", zacetek, planiranoG: 17220, faktor: 1 });
      expect(iz.narocilo.kosi).toEqual({ vrecka_kt: 5 });
      expect((await p.odprteIzvedbeUporabnika(u.id)).map((x) => x.id)).toEqual([id]);

      const d = {
        id: "4f1b2c3d-0000-4000-8000-000000000001",
        zapSt: 1,
        vrsta: "pavza",
        podatki: { tip: "malica" },
        cas: zacetek + 60_000,
      };
      expect(await p.dodajDogodke(id, [d])).toBe(1);
      expect(await p.dodajDogodke(id, [d])).toBe(0);
      expect(await p.dogodkiIzvedbe(id)).toEqual([d]);

      await p.shraniIzracunIzvedbe(id, {
        uporabnikId: u.id,
        status: "koncano",
        konec: zacetek + 600_000,
        izplenKosi: { vrecka_kt: 5, omacnica: 240 },
        izplenG: 17000,
        izplenPct: 98.7,
        komentar: "OK",
        koraki: [{ korakSt: null, faza: "priprava", zacetek, konec: zacetek + 60_000, kkt: null }],
        pavze: [{ vrsta: "malica", zacetek: zacetek + 60_000, konec: zacetek + 120_000 }],
      });
      const koncana = (await p.izvedbaPoId(id))!;
      expect(koncana).toMatchObject({
        status: "koncano",
        konec: zacetek + 600_000,
        izplenG: 17000,
        izplenPct: 98.7,
        komentar: "OK",
      });
      expect(koncana.izplenKosi).toEqual({ vrecka_kt: 5, omacnica: 240 });
      expect((await p.zadnjaIzvedbaRecepta(receptId))?.id).toBe(id);
      expect(await p.odprteIzvedbeUporabnika(u.id)).toEqual([]);

      const o = await p.dodajOdpis({
        uporabnikId: u.id,
        izvedbaId: id,
        izdelekAliSurovina: "Majoneza",
        kolicina: 120,
        enota: "g",
        razlog: "napaka",
        opomba: null,
      });
      expect(await p.odpisiIzvedbe(id)).toEqual([o]);

      // Odpis izven recepta druge osebe + filter po obdobju in osebi
      const drugi = (await p.seznamUporabnikov())[1];
      await p.dodajOdpis({
        uporabnikId: drugi.id,
        izvedbaId: null,
        izdelekAliSurovina: "Grški jogurt",
        kolicina: 2,
        enota: "kos",
        razlog: "pretecen_rok",
        opomba: null,
      });
      const od = new Date(Date.now() - 60_000).toISOString();
      const do_ = new Date(Date.now() + 60_000).toISOString();
      const vsi = await p.odpisiObdobja(od, do_, null);
      expect(vsi.map((x) => x.izdelekAliSurovina).sort()).toEqual(["Grški jogurt", "Majoneza"]);
      expect(vsi.find((x) => x.izvedbaId === id)).toMatchObject({ receptIme: "Smetanova omaka z zelišči", uporabnikIme: u.ime });
      expect(vsi.find((x) => x.izvedbaId === null)).toMatchObject({ receptIme: null, uporabnikIme: drugi.ime, kolicina: 2 });
      expect((await p.odpisiObdobja(od, do_, drugi.id)).map((x) => x.izdelekAliSurovina)).toEqual(["Grški jogurt"]);
      expect(await p.odpisiObdobja("2020-01-01T00:00:00Z", "2020-02-01T00:00:00Z", null)).toEqual([]);

      // Rezultati: končana izvedba s koraki, pavzami in odpisi
      const okno = { od: new Date(zacetek - 1).toISOString(), do_: new Date(zacetek + 3_600_000).toISOString() };
      const rez = await p.koncaneIzvedbe({ ...okno, uporabnikId: null, receptId: null });
      expect(rez).toHaveLength(1);
      expect(rez[0]).toMatchObject({ uporabnikIme: u.ime, receptIme: "Smetanova omaka z zelišči", odpisG: 120, odpisKos: 0 });
      expect(rez[0].koraki).toEqual([{ faza: "priprava", zacetek, konec: zacetek + 60_000 }]);
      expect(rez[0].pavze).toEqual([{ vrsta: "malica", zacetek: zacetek + 60_000, konec: zacetek + 120_000 }]);
      expect(await p.koncaneIzvedbe({ ...okno, uporabnikId: drugi.id, receptId: null })).toEqual([]);
      expect(await p.koncaneIzvedbe({ ...okno, uporabnikId: null, receptId })).toHaveLength(1);
    });
  });
}
