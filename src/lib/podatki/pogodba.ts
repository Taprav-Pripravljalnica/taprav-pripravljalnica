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

  describe(`${ime}: branje več receptov`, () => {
    it("receptiPoIdih je enak receptPoId; podvojen, neobstoječ in prazen seznam", async () => {
      const p = await nova();
      const u = (await p.seznamUporabnikov())[0];
      const prvi = (await p.receptPoId((await p.seznamReceptov())[0].id))!;
      // drugi recept z obrnjenim vrstnim redom sestavin, korakov in KKT
      const drugi = await p.shraniRecept(
        {
          ...prvi,
          ime: "Drugi recept",
          stevilka: 999,
          prevodi: { en: { ime: "Second recipe" } },
          sestavine: [...prvi.sestavine].reverse(),
          kktPredZacetkom: [...prvi.kktPredZacetkom].reverse(),
          koraki: [...prvi.koraki].reverse().map((k) => ({ ...k, kkt: [...k.kkt].reverse() })),
        },
        u.id,
      );
      const obe = await p.receptiPoIdih([prvi.id, drugi.id]);
      expect([...obe.keys()].sort()).toEqual([prvi.id, drugi.id].sort());
      expect(obe.get(prvi.id)).toEqual(await p.receptPoId(prvi.id));
      expect(obe.get(drugi.id)).toEqual(await p.receptPoId(drugi.id));
      expect(obe.get(drugi.id)!.sestavine.map((s) => s.kljuc)).toEqual(prvi.sestavine.map((s) => s.kljuc).reverse());

      const nicesar = "00000000-0000-4000-8000-0000000000aa";
      const nenavadno = await p.receptiPoIdih([prvi.id, prvi.id, nicesar]);
      expect([...nenavadno.keys()]).toEqual([prvi.id]);
      expect((await p.receptiPoIdih([])).size).toBe(0);

      const povzetki = await p.seznamReceptov();
      expect(povzetki.find((x) => x.id === drugi.id)!.prevodi).toEqual({ en: { ime: "Second recipe" } });
      expect(povzetki.find((x) => x.id === prvi.id)!.prevodi).toEqual({});
    });

    it("pakiranje: kosov in vSkatli se shranita in preberesta po vseh poteh; brez njiju ju ni; poPotrebi", async () => {
      const p = await nova();
      const [{ id }] = await p.seznamReceptov();
      const r = (await p.receptPoId(id))!;
      expect(r.embalaza[0]).not.toHaveProperty("kosov");
      expect(r.embalaza[0]).not.toHaveProperty("vSkatli");
      const nov = await p.shraniRecept(
        { ...r, embalaza: r.embalaza.map((e, i) => (i === 0 ? { ...e, kosov: 9, vSkatli: 8 } : e)) },
        (await p.seznamUporabnikov())[0].id,
        r.id,
      );
      const pricakovano = { kosov: 9, vSkatli: 8 };
      expect(nov.embalaza[0]).toMatchObject(pricakovano);
      expect((await p.receptPoId(id))!.embalaza[0]).toMatchObject(pricakovano);
      expect((await p.receptiPoIdih([id])).get(id)!.embalaza[0]).toMatchObject(pricakovano);
      expect((await p.receptVerzija(id, nov.trenutnaVerzija))!.embalaza[0]).toMatchObject(pricakovano);
      expect(nov.embalaza[1]).not.toHaveProperty("kosov");

      const narocilo = { nacin: "sarze" as const, sarze: 1, kosi: {} };
      const a = await p.dodajFiksno({ danVTednu: 1, receptId: id, besedilo: null, narocilo, opomba: null });
      const b = await p.dodajFiksno({ danVTednu: 1, receptId: id, besedilo: null, narocilo, opomba: null, poPotrebi: true });
      let sez = await p.seznamFiksnih();
      expect(sez.find((x) => x.id === a)!.poPotrebi).toBe(false);
      expect(sez.find((x) => x.id === b)!.poPotrebi).toBe(true);
      await p.urediFiksno(b, { danVTednu: 1, receptId: id, besedilo: null, narocilo, opomba: null });
      sez = await p.seznamFiksnih();
      expect(sez.find((x) => x.id === b)!.poPotrebi).toBe(false);
    });

    it("fiksneNaDneh vsebuje tudi arhivirano in prestavljeno nalogo", async () => {
      const p = await nova();
      const [{ id: receptId }] = await p.seznamReceptov();
      const narocilo = { nacin: "sarze" as const, sarze: 1, kosi: {} };
      const id = await p.dodajFiksno({ danVTednu: 1, receptId, besedilo: null, narocilo, opomba: null });
      const f = (await p.seznamFiksnih()).find((x) => x.id === id)!;
      expect((await p.fiksneNaDneh("2026-12-14", "2026-12-22")).size).toBe(0);
      await p.dodajIzFiksne(f, "2026-12-14");
      await p.dodajIzFiksne(f, "2026-12-21");
      const [n14] = await p.planNaloge("2026-12-14", "2026-12-14");
      await p.arhivirajPlanNalogo(n14.id, (await p.seznamUporabnikov())[0].id);
      const [n21] = await p.planNaloge("2026-12-21", "2026-12-21");
      await p.razporediDan("2026-12-22", [n21.id]);
      expect(await p.fiksneNaDneh("2026-12-14", "2026-12-22")).toEqual(new Set([`${id}|2026-12-14`, `${id}|2026-12-21`]));
      expect((await p.fiksneNaDneh("2026-12-15", "2026-12-20")).size).toBe(0);
    });
  });

  describe(`${ime}: prijava s PIN-om`, () => {
    it("id, ki ni uuid (npr. iz naslova), vrne null, ne napake", async () => {
      const p = await nova();
      for (const id of ["nekaj", "", "123"]) {
        expect(await p.uporabnikPoId(id)).toBeNull();
        expect(await p.receptPoId(id)).toBeNull();
        expect(await p.planNalogaPoId(id)).toBeNull();
        expect(await p.izvedbaPoId(id)).toBeNull();
      }
    });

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

    it("pravice po osebi: privzeto nobene, shranijo se, neznane se zavržejo, ostanejo ob drugih spremembah", async () => {
      const p = await nova();
      const ana = (await p.uporabnikPoPinu(TESTNI_UPORABNIKI[2].pin))!;
      expect(ana.pravice).toEqual([]);
      const r = await p.posodobiUporabnika(ana.id, { pravice: ["potrdi_plan", "vidi_cene", "vidi_cene", "izmisljena" as never] });
      expect(r.pravice).toEqual(["vidi_cene", "potrdi_plan"]);
      await p.posodobiUporabnika(ana.id, { ime: "Ana Nova" });
      expect((await p.uporabnikPoId(ana.id))?.pravice).toEqual(["vidi_cene", "potrdi_plan"]);
      expect((await p.posodobiUporabnika(ana.id, { pravice: [] })).pravice).toEqual([]);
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
      await p.nastaviJezik(ana.id, "en");
      expect((await p.uporabnikPoId(ana.id))?.jezik).toBe("en");
      await p.posodobiUporabnika(ana.id, { aktiven: false });
      expect(await p.uporabnikPoPinu("7070")).toBeNull();
      expect((await p.uporabnikPoId(ana.id))?.aktiven).toBe(false);
    });

    it("zaklep prijave se daljša: 1, 2, 4, 8 in največ 15 minut", async () => {
      const p = await nova();
      const MIN = 60_000;
      let t = Date.UTC(2026, 11, 22, 8, 0, 0);
      for (let i = 1; i < MAKS_NAPACNIH_PRIJAV; i++) {
        const r = await p.rezervirajPoskusPrijave("naprava-1", t);
        expect(r).toEqual({ napacni: i, zaklenjenoDo: null });
      }
      expect(await p.prijavaZaklenjenaDo("naprava-1", t)).toBeNull();
      for (const minute of [1, 2, 4, 8, 15, 15]) {
        const r = await p.rezervirajPoskusPrijave("naprava-1", t);
        expect(r?.zaklenjenoDo).toBe(new Date(t + minute * MIN).toISOString());
        expect(await p.prijavaZaklenjenaDo("naprava-1", t)).toBe(r?.zaklenjenoDo);
        // med zaklepom poskus ni rezerviran
        expect(await p.rezervirajPoskusPrijave("naprava-1", t + minute * MIN - 1000)).toBeNull();
        expect(await p.prijavaZaklenjenaDo("naprava-2", t)).toBeNull();
        t += minute * MIN + 1;
      }
    });

    it("po več kot 12 urah od zaklepa se štetje začne znova, uspeh ga počisti", async () => {
      const p = await nova();
      const t = Date.UTC(2026, 11, 22, 8, 0, 0);
      for (let i = 0; i < MAKS_NAPACNIH_PRIJAV; i++) await p.rezervirajPoskusPrijave("n", t);
      const konec = new Date((await p.prijavaZaklenjenaDo("n", t))!).getTime();
      expect((await p.rezervirajPoskusPrijave("n", konec + 11 * 3600_000))?.zaklenjenoDo).not.toBeNull();
      const spet = (await p.prijavaZaklenjenaDo("n", konec + 11 * 3600_000))!;
      const r = await p.rezervirajPoskusPrijave("n", new Date(spet).getTime() + 12 * 3600_000 + 1000);
      expect(r).toEqual({ napacni: 1, zaklenjenoDo: null });
      await p.pocistiPoskusePrijave("n");
      expect(await p.steviloNapacnihPrijav("n")).toBe(0);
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
    it("nastavitve stroškov: privzeto 0, shrani in prebere; material pri embalaži se shrani v recept", async () => {
      const p = await nova();
      const jaka = (await p.uporabnikPoPinu(TESTNI_UPORABNIKI[0].pin))!;
      const [prvi] = await p.seznamReceptov();
      expect(await p.privzetaKolicina(prvi.id)).toBeNull();
      const kolicina = { nacin: "sarze" as const, sarze: 2, kosi: {} };
      await p.shraniPrivzetoKolicino(prvi.id, kolicina, jaka.id);
      expect(await p.privzetaKolicina(prvi.id)).toEqual(kolicina);
      await p.shraniPrivzetoKolicino(prvi.id, null, jaka.id);
      expect(await p.privzetaKolicina(prvi.id)).toBeNull();
      expect(await p.nastavitve()).toEqual({ urnaPostavkaEur: 0, rezijaPct: 0, opozoriloRokDni: 2, maxUrNaDan: 6, mejaSkupineDni: 5, delovniDnevi: [1, 2, 3, 4, 5], javiTezavo: true, cikel: null, embalazaPavsalEur: 0, ciscenjeMin: 5 });
      expect(await p.shraniNastavitve({ urnaPostavkaEur: 12.5, rezijaPct: 15 }, jaka.id)).toEqual({ urnaPostavkaEur: 12.5, rezijaPct: 15, opozoriloRokDni: 2, maxUrNaDan: 6, mejaSkupineDni: 5, delovniDnevi: [1, 2, 3, 4, 5], javiTezavo: true, cikel: null, embalazaPavsalEur: 0, ciscenjeMin: 5 });
      await p.shraniNastavitve({ urnaPostavkaEur: 14, rezijaPct: 10 }, jaka.id); // prepis, ne podvojitev
      expect(await p.nastavitve()).toEqual({ urnaPostavkaEur: 14, rezijaPct: 10, opozoriloRokDni: 2, maxUrNaDan: 6, mejaSkupineDni: 5, delovniDnevi: [1, 2, 3, 4, 5], javiTezavo: true, cikel: null, embalazaPavsalEur: 0, ciscenjeMin: 5 });
      await p.shraniNastavitve({ urnaPostavkaEur: 14, rezijaPct: 10, opozoriloRokDni: 5 }, jaka.id);
      expect((await p.nastavitve()).opozoriloRokDni).toBe(5);
      await p.shraniNastavitve({ urnaPostavkaEur: 14, rezijaPct: 10, javiTezavo: false }, jaka.id);
      expect((await p.nastavitve()).javiTezavo).toBe(false);
      await p.shraniNastavitve({ urnaPostavkaEur: 14, rezijaPct: 10 }, jaka.id); // brez polja: ostane
      expect((await p.nastavitve()).javiTezavo).toBe(false);
      await p.shraniNastavitve({ urnaPostavkaEur: 14, rezijaPct: 10, embalazaPavsalEur: 0.15 }, jaka.id);
      await p.shraniNastavitve({ urnaPostavkaEur: 14, rezijaPct: 10 }, jaka.id); // brez polja: ostane
      expect((await p.nastavitve()).embalazaPavsalEur).toBe(0.15);
      await p.shraniNastavitve({ urnaPostavkaEur: 14, rezijaPct: 10, ciscenjeMin: 0 }, jaka.id);
      await p.shraniNastavitve({ urnaPostavkaEur: 14, rezijaPct: 10 }, jaka.id); // brez polja: ostane
      expect((await p.nastavitve()).ciscenjeMin).toBe(0);
      const cikel = { tednov: 4, zacetek: "2031-01-06", prosti: [{ teden: 2, dan: 3 }] };
      await p.shraniNastavitve({ urnaPostavkaEur: 14, rezijaPct: 10, cikel }, jaka.id);
      expect((await p.nastavitve()).cikel).toEqual(cikel);
      await p.shraniNastavitve({ urnaPostavkaEur: 14, rezijaPct: 10 }, jaka.id); // brez cikla: ostane
      expect((await p.nastavitve()).cikel).toEqual(cikel);
      await p.shraniNastavitve({ urnaPostavkaEur: 14, rezijaPct: 10, cikel: null }, jaka.id);
      expect((await p.nastavitve()).cikel).toBeNull();
      expect((await p.nastavitve()).nabava).toBeUndefined();
      const nabava = { naslov: "nabava@primer.si", zadeva: "Naročilo čez", pozdrav: "Pozdravljeni,\nšž", podpis: "Lep pozdrav" };
      await p.shraniNastavitve({ urnaPostavkaEur: 14, rezijaPct: 10, nabava }, jaka.id);
      expect((await p.nastavitve()).nabava).toEqual(nabava);
      await p.shraniNastavitve({ urnaPostavkaEur: 14, rezijaPct: 10 }, jaka.id); // brez maila: ostane
      expect((await p.nastavitve()).nabava).toEqual(nabava);

      const sur = await p.seznamSurovin();
      const vrecka = await p.dodajSurovino({ ime: "Vakuum vrečka", enota: "kos", kategorija: null, alergeni: [], opomba: null, prevodi: {}, vrsta: "embalaza" });
      const recept = (await p.seznamReceptov())[0];
      const r = (await p.receptPoId(recept.id))!;
      expect(r.embalaza[0].material).toEqual([]);
      const nov = await p.shraniRecept(
        { ...r, embalaza: r.embalaza.map((e, i) => (i === 0 ? { ...e, material: [{ surovinaId: vrecka.id, kolicina: 2 }] } : e)) },
        jaka.id,
        r.id,
      );
      expect(nov.embalaza[0].material).toEqual([{ surovinaId: vrecka.id, kolicina: 2 }]);
      expect((await p.receptVerzija(r.id, nov.trenutnaVerzija))?.embalaza[0].material).toEqual([{ surovinaId: vrecka.id, kolicina: 2 }]);
      expect(sur.length).toBeGreaterThan(0);
    });

    it("kupci in ceniki: kupec je unikaten in se arhivira; vnosi cen se ne brišejo; kaj če nima kupca", async () => {
      const p = await nova();
      const [{ id: receptId }] = await p.seznamReceptov();
      const jaka = (await p.uporabnikPoPinu(TESTNI_UPORABNIKI[0].pin))!;
      expect(await p.seznamKupcev()).toEqual([]);
      const k = await p.dodajKupca({ ime: "Žibert interno", opomba: null });
      await expect(p.dodajKupca({ ime: "žibert INTERNO", opomba: null })).rejects.toThrow(/že obstaja/);
      expect((await p.posodobiKupca(k.id, { aktiven: false })).aktiven).toBe(false);
      expect((await p.posodobiKupca(k.id, { aktiven: true, opomba: "notranji" })).opomba).toBe("notranji");

      const v1 = await p.dodajCenikVnos({ kupecId: k.id, receptId, embalazaKljuc: "omacnica", cenaEur: 2.5, veljaOd: "2026-12-01", kajCe: false, vneselId: jaka.id });
      await p.dodajCenikVnos({ kupecId: k.id, receptId, embalazaKljuc: "omacnica", cenaEur: 2.8, veljaOd: "2026-12-15", kajCe: false, vneselId: jaka.id });
      await p.dodajCenikVnos({ kupecId: null, receptId, embalazaKljuc: "omacnica", cenaEur: 4, veljaOd: "2026-12-10", kajCe: true, vneselId: jaka.id });
      expect(v1).toMatchObject({ cenaEur: 2.5, veljaOd: "2026-12-01", kajCe: false, vnesel: jaka.ime });
      const vsi = await p.cenikVnosi();
      expect(vsi.map((x) => x.veljaOd)).toEqual(["2026-12-15", "2026-12-10", "2026-12-01"]); // najnovejši najprej
      expect(vsi.find((x) => x.kajCe)?.kupecId).toBeNull();
      await expect(p.dodajCenikVnos({ kupecId: null, receptId, embalazaKljuc: "omacnica", cenaEur: 1, veljaOd: "2026-12-10", kajCe: false, vneselId: jaka.id })).rejects.toThrow();
      await expect(p.dodajCenikVnos({ kupecId: k.id, receptId, embalazaKljuc: "omacnica", cenaEur: 1, veljaOd: "2026-12-10", kajCe: true, vneselId: jaka.id })).rejects.toThrow();
    });

    it("naročila in izdaje: delna izdaja se šteje, storno je negativen vnos, nič se ne briše", async () => {
      const p = await nova();
      const [{ id: receptId }] = await p.seznamReceptov();
      const jaka = (await p.uporabnikPoPinu(TESTNI_UPORABNIKI[0].pin))!;
      const k = await p.dodajKupca({ ime: "Tiskarna", opomba: null });
      const n = await p.dodajNarocilo({ kupecId: k.id, receptId, embalazaKljuc: "omacnica", kolicina: 20, rok: "2026-12-20", opomba: null, ustvarilId: jaka.id });
      expect(n).toMatchObject({ kolicina: 20, status: "odprto", izdano: 0, rok: "2026-12-20", ustvaril: jaka.ime });
      const i1 = await p.dodajIzdajo({ kupecId: k.id, receptId, embalazaKljuc: "omacnica", kolicina: 12, datum: "2026-12-10", narociloId: n.id, opomba: null, vneselId: jaka.id });
      const i2 = await p.dodajIzdajo({ kupecId: k.id, receptId, embalazaKljuc: "omacnica", kolicina: 3, datum: "2026-12-11", narociloId: n.id, opomba: "x", vneselId: jaka.id });
      expect((await p.seznamNarocil())[0].izdano).toBe(15);
      const s = await p.stornirajIzdajo(i1.id, jaka.id);
      expect(s).toMatchObject({ kolicina: -12, stornoOd: i1.id, datum: "2026-12-10", narociloId: n.id });
      expect((await p.seznamNarocil())[0].izdano).toBe(3);
      await expect(p.stornirajIzdajo(i1.id, jaka.id)).rejects.toThrow(/že stornirana/);
      await expect(p.stornirajIzdajo(s.id, jaka.id)).rejects.toThrow(/Storno/);
      await expect(p.stornirajIzdajo("00000000-0000-4000-8000-000000000000", jaka.id)).rejects.toThrow(/ne obstaja/);
      const vse = await p.seznamIzdaj();
      expect(vse.length).toBe(3); // nič se ne briše
      // po datumu padajoče, pri istem datumu najnovejši vnos prvi
      expect(vse.map((x) => x.id)).toEqual([i2.id, s.id, i1.id]);
      expect((await p.nastaviStatusNarocila(n.id, "preklicano")).status).toBe("preklicano");
      await expect(p.nastaviStatusNarocila("00000000-0000-4000-8000-000000000000", "zaprto")).rejects.toThrow(/ne obstaja/);
    });

    it("tedenski seznam: potrditve se kopičijo, pakiranje surovine", async () => {
      const p = await nova();
      const jaka = (await p.uporabnikPoPinu(TESTNI_UPORABNIKI[0].pin))!;
      const [s1] = await p.seznamSurovin();
      expect(s1.pakiranje).toBeNull();
      expect((await p.posodobiSurovino(s1.id, { pakiranje: 2500 })).pakiranje).toBe(2500);
      expect((await p.posodobiSurovino(s1.id, { pakiranje: null })).pakiranje).toBeNull();
      expect(await p.potrditveTedna("2026-12-07")).toEqual([]);
      const a = await p.potrdiTeden({ teden: "2026-12-07", podpis: "x", posnetek: { vrstice: [1] }, potrdilId: jaka.id });
      expect(a).toMatchObject({ teden: "2026-12-07", podpis: "x", potrdil: jaka.ime, posnetek: { vrstice: [1] } });
      const b = await p.potrdiTeden({ teden: "2026-12-07", podpis: "y", posnetek: { vrstice: [] }, potrdilId: jaka.id });
      expect((await p.potrditveTedna("2026-12-07")).map((x) => x.id)).toEqual([b.id, a.id]); // najnovejša prva
      expect(await p.potrditveTedna("2026-12-14")).toEqual([]);
    });

    it("osnutek plana: velja zadnji; potrjenega ni mogoče spremeniti", async () => {
      const p = await nova();
      const jaka = (await p.seznamUporabnikov()).find((x) => x.vloga === "admin")!;
      const nalogaO = { kljuc: "a", datum: "2031-03-04", receptId: "r", narocilo: null, opomba: null, osebaId: null, razlog: { vrsta: "rocno" as const }, nujno: false };
      expect(await p.osnutek("2031-03-03")).toBeNull();
      await p.dodajOsnutek("2031-03-03", [], jaka.id);
      await p.dodajOsnutek("2031-03-03", [nalogaO], jaka.id);
      const o = (await p.osnutek("2031-03-03"))!;
      expect(o).toMatchObject({ teden: "2031-03-03", naloge: [nalogaO], potrjeno: null });
      expect(await p.posodobiOsnutek(o.id, [])).toBe(true);
      expect(await p.potrdiOsnutek(o.id, jaka.id)).toBe(true);
      expect(await p.potrdiOsnutek(o.id, jaka.id)).toBe(false);
      expect(await p.posodobiOsnutek(o.id, [nalogaO])).toBe(false);
      expect((await p.osnutek("2031-03-03"))!.naloge).toEqual([]);
      await p.shraniNastavitve({ urnaPostavkaEur: 14, rezijaPct: 10, maxUrNaDan: 7.5 }, jaka.id);
      expect((await p.nastavitve()).maxUrNaDan).toBe(7.5);
      await p.shraniNastavitve({ urnaPostavkaEur: 14, rezijaPct: 10, mejaSkupineDni: 8 }, jaka.id);
      expect((await p.nastavitve()).mejaSkupineDni).toBe(8);
    });

    it("zaloga: inventura in prejem, vsaka potrditev tedna se prejme enkrat", async () => {
      const p = await nova();
      const jaka = (await p.uporabnikPoPinu(TESTNI_UPORABNIKI[0].pin))!;
      const [s1] = await p.seznamSurovin();
      const r = (await p.receptPoId((await p.seznamReceptov())[0].id))!;
      const pot = await p.potrdiTeden({ teden: "2026-12-07", podpis: "x", posnetek: {}, potrdilId: jaka.id });
      expect(await p.zalogaVnosi()).toEqual([]);
      const prejem = {
        cas: 2_000_000, vrsta: "prejem" as const, potrditevId: pot.id,
        surovine: [{ surovinaId: s1.id, kolicina: 2500, izracunano: null }], izdelki: [],
      };
      const inventura = {
        cas: 1_000_000, vrsta: "inventura" as const, potrditevId: null,
        surovine: [{ surovinaId: s1.id, kolicina: 800.5, izracunano: 1000 }],
        izdelki: [{ receptId: r.id, embalazaKljuc: r.embalaza[0].kljuc, kolicina: 3, izracunano: null }],
      };
      expect(await p.shraniZalogaVnos(prejem, jaka.id)).toBe(true);
      expect(await p.shraniZalogaVnos(inventura, jaka.id)).toBe(true);
      expect(await p.zalogaVnosi()).toEqual([inventura, prejem]); // po času naraščajoče
      expect(await p.shraniZalogaVnos({ ...prejem, cas: 3_000_000 }, jaka.id)).toBe(false);
      expect(await p.zalogaVnosi()).toHaveLength(2);
      const prejemBrez = { ...prejem, cas: 4_000_000, potrditevId: null };
      expect(await p.shraniZalogaVnos(prejemBrez, jaka.id)).toBe(true);
      expect(await p.shraniZalogaVnos({ ...prejemBrez, cas: 5_000_000 }, jaka.id)).toBe(true);
      expect(await p.zalogaVnosi()).toHaveLength(4);
    });

    it("cilji zaloge: vnosi se dodajajo, velja zadnji po izdelku", async () => {
      const p = await nova();
      const jaka = (await p.uporabnikPoPinu(TESTNI_UPORABNIKI[0].pin))!;
      const r = (await p.receptPoId((await p.seznamReceptov())[0].id))!;
      const kljuc = r.embalaza[0].kljuc;
      expect(await p.cilji()).toEqual([]);
      const prvi = { receptId: r.id, embalazaKljuc: kljuc, cilj: 10, minimum: 4, poraba: 7.5, zavrnjenoPovprecje: null };
      const drugi = { receptId: r.id, embalazaKljuc: "drugo", cilj: 3, minimum: 0, poraba: null, zavrnjenoPovprecje: 2.25 };
      await p.shraniCilj(prvi, jaka.id);
      await p.shraniCilj(drugi, jaka.id);
      expect(await p.cilji()).toEqual([prvi, drugi]);
      const nov = { ...prvi, cilj: 12, poraba: null, zavrnjenoPovprecje: 6.5 };
      await p.shraniCilj(nov, jaka.id);
      expect(await p.cilji()).toEqual([drugi, nov]);
    });

    it("posnetek stroška izvedbe: shrani se trajno, nov zapis povozi prikaz, stari ostanejo", async () => {
      const p = await nova();
      const [{ id: receptId }] = await p.seznamReceptov();
      const [u] = await p.seznamUporabnikov();
      const id = await p.ustvariIzvedbo({
        uporabnikId: u.id, receptId, receptVerzija: 1, planNalogaId: null, faktor: 1,
        narocilo: { nacin: "sarze", sarze: 1, kosi: {} }, planiranoG: 17220, zacetek: Date.now(),
      });
      expect(await p.posnetkiStroskov([])).toEqual({});
      expect(await p.posnetkiStroskov([id])).toEqual({});
      await p.shraniPosnetekStroska(id, { planiran: { skupaj: 10 }, dejanski: { skupaj: 12 } }, u.id);
      await p.shraniPosnetekStroska(id, { planiran: { skupaj: 10 }, dejanski: { skupaj: 13 } }, null);
      const m = await p.posnetkiStroskov([id, "00000000-0000-4000-8000-000000000000"]);
      expect(Object.keys(m)).toEqual([id]);
      expect(m[id].strosek).toEqual({ planiran: { skupaj: 10 }, dejanski: { skupaj: 13 } }); // velja najnovejši
    });

    it("cene: nova cena doda zapis, stare ostanejo; g = cena na gram, kos = cena na kos; vrsta zapisa", async () => {
      const p = await nova();
      const jaka = (await p.uporabnikPoPinu(TESTNI_UPORABNIKI[0].pin))!;
      const smetana = (await p.seznamSurovin()).find((x) => x.ime === "Kisla smetana")!;
      expect(smetana.vrsta).toBe("surovina");
      expect(await p.ceneSurovin()).toEqual([]);

      // 4,50 €/kg vpisano kot 0,0045 €/g
      const c1 = await p.dodajCenoSurovine({ surovinaId: smetana.id, cenaNaEnoto: 0.0045, veljaOd: "2026-12-01", dobavitelj: "Mlekarna", vneselId: jaka.id });
      expect(c1.cenaNaEnoto).toBeCloseTo(0.0045, 8);
      expect(c1).toMatchObject({ veljaOd: "2026-12-01", dobavitelj: "Mlekarna", vnesel: jaka.ime });
      await p.dodajCenoSurovine({ surovinaId: smetana.id, cenaNaEnoto: 0.005, veljaOd: "2026-12-09", dobavitelj: null, vneselId: jaka.id });
      await p.dodajCenoSurovine({ surovinaId: smetana.id, cenaNaEnoto: 0.004, veljaOd: "2026-11-01", dobavitelj: null, vneselId: jaka.id });
      const vse = (await p.ceneSurovin()).filter((c) => c.surovinaId === smetana.id);
      expect(vse.map((c) => c.veljaOd)).toEqual(["2026-12-09", "2026-12-01", "2026-11-01"]); // najnovejša najprej, nič ni povoženo
      expect(vse[0].cenaNaEnoto).toBeCloseTo(0.005, 8);

      const vrecka = await p.dodajSurovino({ ime: "Vrečka 1 kg", enota: "kos", kategorija: null, alergeni: [], opomba: null, prevodi: {}, vrsta: "embalaza" });
      expect(vrecka.vrsta).toBe("embalaza");
      const c2 = await p.dodajCenoSurovine({ surovinaId: vrecka.id, cenaNaEnoto: 0.12, veljaOd: "2026-12-09", dobavitelj: null, vneselId: jaka.id });
      expect(c2.cenaNaEnoto).toBeCloseTo(0.12, 8);
      expect((await p.posodobiSurovino(vrecka.id, { vrsta: "nalepka" })).vrsta).toBe("nalepka");
      await expect(p.dodajCenoSurovine({ surovinaId: "ni", cenaNaEnoto: 1, veljaOd: "2026-12-09", dobavitelj: null, vneselId: jaka.id })).rejects.toThrow();
    });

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

  describe(`${ime}: koledar zaprtij`, () => {
    it("zaprtja: dodaj, seznam od datuma naprej, prekliči", async () => {
      const p = await nova();
      const jaka = (await p.uporabnikPoPinu(TESTNI_UPORABNIKI[0].pin))!;
      const a = await p.dodajZaprtje({ od: "2026-12-24", do_: "2026-12-26", vrsta: "zaprto", opis: "Božič", vneselId: jaka.id });
      const b = await p.dodajZaprtje({ od: "2026-12-10", do_: "2026-12-10", vrsta: "dogodek", opis: "Večje naročilo", vneselId: jaka.id });
      expect(await p.seznamZaprtij("2026-12-11")).toEqual([{ id: a, od: "2026-12-24", do_: "2026-12-26", vrsta: "zaprto", opis: "Božič" }]);
      expect((await p.seznamZaprtij("2026-12-01")).map((z) => z.id)).toEqual([b, a]);
      await p.prekliciZaprtje(a);
      expect((await p.seznamZaprtij("2026-12-01")).map((z) => z.id)).toEqual([b]);
    });
  });

  describe(`${ime}: javi težavo`, () => {
    it("težave: dodaj in preberi odprte, najstarejše prve", async () => {
      const p = await nova();
      const ana = (await p.uporabnikPoPinu(TESTNI_UPORABNIKI[2].pin))!;
      expect(await p.odprteTezave()).toEqual([]);
      const skupno = { uporabnikId: ana.id, naprava: "Testni brskalnik", velikost: "390x844", jezik: "sl", razlicica: "lokalno" };
      const prva = { ...skupno, opis: "Stran se ne odpre", zaslon: "/recepti?x=1", element: null, elementPot: null, napake: [] };
      const druga = { ...skupno, opis: "Gumb ne dela", zaslon: "/", element: "gumb »Shrani«", elementPot: "main > button", napake: ["prva 'napaka'", 'druga "napaka"'] };
      const a = await p.dodajTezavo(prva);
      const [zapis] = await p.odprteTezave();
      expect(new Date(zapis.cas).toISOString()).toBe(zapis.cas);
      const b = await p.dodajTezavo(druga);
      expect(await p.odprteTezave()).toEqual([
        { ...prva, id: a, cas: zapis.cas },
        { ...druga, id: b, cas: expect.any(String) },
      ]);
    });
  });

  describe(`${ime}: samodejne napake`, () => {
    it("napake: dodaj in preberi neobravnavane, najstarejše prve", async () => {
      const p = await nova();
      const ana = (await p.uporabnikPoPinu(TESTNI_UPORABNIKI[2].pin))!;
      expect(await p.odprteNapake()).toEqual([]);
      const prva = { uporabnikId: ana.id, zaslon: "/recepti?x=1", sporocilo: "Error: Sesuto [abc123]", naprava: "Testni brskalnik", velikost: "390x844", razlicica: "lokalno" };
      const druga = { ...prva, zaslon: "/", sporocilo: "napaka 'z' \"narekovaji\"" };
      const a = await p.dodajNapako(prva);
      const [zapis] = await p.odprteNapake();
      expect(new Date(zapis.cas).toISOString()).toBe(zapis.cas);
      const b = await p.dodajNapako(druga);
      expect(await p.odprteNapake()).toEqual([
        { ...prva, id: a, cas: zapis.cas },
        { ...druga, id: b, cas: expect.any(String) },
      ]);
    });
  });

  describe(`${ime}: delovne vloge in urnik`, () => {
    it("vloge, urniki, odsotnosti; naloga dobi vlogo recepta ob nastanku", async () => {
      const p = await nova();
      const vloge = await p.seznamVlog();
      expect(vloge.map((v) => v.ime)).toEqual(["Slaščičar", "Glavni pripravljalec", "Pripravljalec", "Pomoč"]);
      await expect(p.dodajVlogo("slaščičar")).rejects.toThrow(/že obstaja/);
      const peka = await p.dodajVlogo("Pek");
      await p.posodobiVlogo(peka.id, { ime: "Peka", aktivna: false });
      expect((await p.seznamVlog()).at(-1)).toEqual({ id: peka.id, ime: "Peka", aktivna: false });

      const ana = (await p.uporabnikPoPinu(TESTNI_UPORABNIKI[2].pin))!;
      expect(ana.delovneVloge).toEqual([]);
      await p.posodobiUporabnika(ana.id, { delovneVloge: [vloge[0].id] });
      await p.posodobiUporabnika(ana.id, { ime: "Ana" });
      expect((await p.uporabnikPoId(ana.id))?.delovneVloge).toEqual([vloge[0].id]);

      const u = await p.dodajUrnik({ uporabnikId: null, vlogaId: vloge[0].id, dnevi: [1, 2, 3], od: "07:00", do_: "15:00" });
      expect(await p.seznamUrnikov()).toEqual([
        { id: u, uporabnikId: null, vlogaId: vloge[0].id, dnevi: [1, 2, 3], od: "07:00", do_: "15:00" },
      ]);
      await p.arhivirajUrnik(u);
      expect(await p.seznamUrnikov()).toEqual([]);

      const o = await p.dodajOdsotnost({ uporabnikId: ana.id, od: "2026-12-14", do_: "2026-12-16", vrsta: "dopust", vneselId: ana.id });
      expect(await p.seznamOdsotnosti("2026-12-16")).toEqual([
        { id: o, uporabnikId: ana.id, od: "2026-12-14", do_: "2026-12-16", vrsta: "dopust" },
      ]);
      expect(await p.seznamOdsotnosti("2026-12-17")).toEqual([]);
      await p.prekliciOdsotnost(o);
      expect(await p.seznamOdsotnosti("2026-12-01")).toEqual([]);

      const [povzetek] = await p.seznamReceptov();
      const r = (await p.receptPoId(povzetek.id))!;
      expect(r.lastnikVlogaId).toBeNull();
      await p.shraniRecept({ ...r, lastnikVlogaId: vloge[0].id }, null, r.id);
      expect((await p.receptPoId(r.id))?.lastnikVlogaId).toBe(vloge[0].id);
      const id = await p.dodajPlanNalogo({ datum: "2026-12-14", receptId: r.id, besedilo: null, narocilo: null, opomba: null });
      await p.posodobiNalogo(id, { privzetiLastnikId: ana.id });
      expect(await p.planNalogaPoId(id)).toMatchObject({
        vlogaId: vloge[0].id, vlogaIme: "Slaščičar", privzetiLastnikId: ana.id, privzetiLastnikIme: "Ana",
      });
      const prosta = await p.dodajPlanNalogo({ datum: "2026-12-14", receptId: null, besedilo: "Čiščenje", narocilo: null, opomba: null });
      expect((await p.planNalogaPoId(prosta))?.vlogaId).toBeNull();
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
      expect(await p.transakcija((t) => t.zakleniVrstico("plan_naloge", n1))).toBe(true);
      expect(await p.zakleniVrstico("plan_naloge", "4f1b2c3d-0000-4000-8000-0000000000ff")).toBe(false);
      expect(await p.zakleniVrstico("izvedbe", "ni-uuid")).toBe(false);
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
    it("razveljavitev: izvedba in odpis ostaneta zapisana, a ne štejeta", async () => {
      const p = await nova();
      const [u] = await p.seznamUporabnikov();
      const [{ id: receptId }] = await p.seznamReceptov();
      const nalogaId = await p.dodajPlanNalogo({ datum: "2026-12-14", receptId, besedilo: null, narocilo: null, opomba: null });
      const narocilo = { nacin: "sarze" as const, sarze: 1, kosi: {} };
      const izvedba = await p.ustvariIzvedbo({
        uporabnikId: u.id, receptId, receptVerzija: 1, planNalogaId: nalogaId,
        faktor: 1, narocilo, planiranoG: 1000, zacetek: Date.now(),
      });
      const o = await p.dodajOdpis({
        uporabnikId: u.id, izvedbaId: izvedba, izdelekAliSurovina: "Sol", vrsta: "drugo", surovinaId: null,
        kolicina: 5, enota: "g", razlog: "napaka", opomba: null,
      });
      await p.razveljaviIzvedbeNaloge(nalogaId, u.id);
      expect((await p.izvedbaPoId(izvedba))?.status).toBe("preklicano");
      expect((await p.dogodkiIzvedbe(izvedba)).map((d) => d.vrsta)).toEqual(["razveljavi"]);

      expect(await p.razveljaviOdpis(o.id, u.id)).toEqual({ izvedbaId: izvedba });
      expect(await p.razveljaviOdpis(o.id, u.id)).toBeNull();
      expect(await p.odpisiIzvedbe(izvedba)).toEqual([]);
      expect(await p.odpisiObdobja("2000-01-01T00:00:00Z", "2100-01-01T00:00:00Z", null)).toEqual([]);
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
      expect(f.tedenCikla).toBeNull();
      const ciklicna = await p.dodajFiksno({ danVTednu: 2, receptId, besedilo: null, narocilo, opomba: null, tedenCikla: 3 });
      expect((await p.seznamFiksnih()).find((x) => x.id === ciklicna)!.tedenCikla).toBe(3);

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

      // urejanje: drug dan in opomba; že ustvarjena naloga v planu ostane
      await p.urediFiksno(id, { danVTednu: 3, receptId, besedilo: null, narocilo, opomba: "sreda", tedenCikla: null });
      expect((await p.seznamFiksnih()).find((x) => x.id === id)).toMatchObject({ danVTednu: 3, opomba: "sreda", aktivna: true });
      expect((await p.planNaloge("2026-12-22", "2026-12-22"))[0].opomba).toBe("vsak ponedeljek");

      await p.nastaviFiksnoAktivno(id, false);
      expect((await p.seznamFiksnih()).find((x) => x.id === id)!.aktivna).toBe(false);
    });
  });

  describe(`${ime}: izvedbe in odpisi`, () => {
    it("končana izvedba naloge: najde samo končano, razveljavljena ne šteje", async () => {
      const p = await nova();
      const [{ id: receptId }] = await p.seznamReceptov();
      const [u] = await p.seznamUporabnikov();
      const nalogaId = await p.dodajPlanNalogo({ datum: "2026-12-09", receptId, besedilo: null, narocilo: null, opomba: null });
      const zacetek = Date.UTC(2026, 11, 9, 8, 0, 0);
      const id = await p.ustvariIzvedbo({
        uporabnikId: u.id, receptId, receptVerzija: 1, planNalogaId: nalogaId, faktor: 1,
        narocilo: { nacin: "sarze", sarze: 1, kosi: {} }, planiranoG: 1000, zacetek,
      });
      expect(await p.koncanaIzvedbaNaloge(nalogaId)).toBeNull();
      await p.shraniIzracunIzvedbe(id, {
        uporabnikId: u.id, status: "koncano", konec: zacetek + 600_000, izplenKosi: null, izplenG: 900, izplenPct: 90,
        komentar: null, koraki: [], pavze: [], odstopanja: [],
      });
      expect((await p.koncanaIzvedbaNaloge(nalogaId))?.id).toBe(id);
      expect(await p.koncanaIzvedbaNaloge("4f1b2c3d-0000-4000-8000-0000000000ff")).toBeNull();
      await p.razveljaviIzvedbeNaloge(nalogaId, u.id);
      expect(await p.koncanaIzvedbaNaloge(nalogaId)).toBeNull();
    });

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

      const odstopanje = {
        id: "4f1b2c3d-0000-4000-8000-0000000000aa",
        korakSt: 1,
        kkt: "Temperatura",
        vrednost: 8.5,
        meja: { enota: "°C", min: null, max: 4 },
        narobe: "Pretoplo",
        ukrep: "V šoker",
        cas: zacetek + 90_000,
      };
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
        odstopanja: [odstopanje],
      });
      // Ponovni izračun odstopanja ne podvoji in ne spremeni
      const iz2 = (await p.izvedbaPoId(id))!;
      await p.shraniIzracunIzvedbe(id, {
        uporabnikId: u.id,
        status: "koncano",
        konec: iz2.konec,
        izplenKosi: iz2.izplenKosi,
        izplenG: iz2.izplenG,
        izplenPct: iz2.izplenPct,
        komentar: iz2.komentar,
        koraki: [{ korakSt: null, faza: "priprava", zacetek, konec: zacetek + 60_000, kkt: null }],
        pavze: [{ vrsta: "malica", zacetek: zacetek + 60_000, konec: zacetek + 120_000 }],
        odstopanja: [{ ...odstopanje, narobe: "popravljeno" }],
      });
      const obdobje = [new Date(zacetek).toISOString(), new Date(zacetek + 120_000).toISOString()] as const;
      expect(await p.odstopanjaObdobja(...obdobje)).toEqual([
        { ...odstopanje, izvedbaId: id, izvedbaZacetek: zacetek, uporabnikIme: u.ime, receptIme: SMETANOVA_OMAKA.ime },
      ]);
      expect(await p.odstopanjaObdobja("2020-01-01T00:00:00Z", "2020-02-01T00:00:00Z")).toEqual([]);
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
        vrsta: "surovina",
        surovinaId: (await p.seznamSurovin()).find((s) => s.ime === "Majoneza")!.id,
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
        vrsta: null,
        surovinaId: null,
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
      expect(rez[0].koraki).toEqual([{ korakSt: null, faza: "priprava", zacetek, konec: zacetek + 60_000 }]);
      expect(rez[0].pavze).toEqual([{ vrsta: "malica", zacetek: zacetek + 60_000, konec: zacetek + 120_000 }]);
      expect(await p.koncaneIzvedbe({ ...okno, uporabnikId: drugi.id, receptId: null })).toEqual([]);
      expect(await p.koncaneIzvedbe({ ...okno, uporabnikId: null, receptId })).toHaveLength(1);
      // Zaloga: samo id, konec, recept in kosi
      expect(await p.izvedbeZaZalogo()).toEqual([{ id, konec: zacetek + 600_000, receptId, izplenKosi: { vrecka_kt: 5, omacnica: 240 } }]);
    });

    it("obhod in izdaja v planu: štetje enkrat, naloga naročila, skladišče", async () => {
      const p = await nova();
      const u = (await p.seznamUporabnikov())[0];
      const r = (await p.receptPoId((await p.seznamReceptov())[0].id))!;
      await p.shraniRecept({ ...r, skladisce: "hladilnica" }, u.id, r.id);
      expect((await p.receptPoId(r.id))!.skladisce).toBe("hladilnica");

      const datum = "2031-01-06";
      const obhod = await p.dodajPlanNalogo({ datum, vrsta: "obhod", receptId: null, besedilo: "Obhod", narocilo: null, opomba: null });
      const stetje = { cas: 1000, vrstice: [{ receptId: r.id, embalazaKljuc: r.embalaza[0].kljuc, kolicina: 4 }] };
      expect(await p.shraniStetje(obhod, stetje)).toBe(true);
      expect(await p.shraniStetje(obhod, { cas: 2000, vrstice: [] })).toBe(false);
      await p.arhivirajPlanNalogo(obhod, u.id);
      expect(await p.stetja()).toContainEqual(stetje); // tudi iz arhivirane naloge

      const kupec = await p.dodajKupca({ ime: "Obhod kupec", opomba: null });
      const n = await p.dodajNarocilo({
        kupecId: kupec.id, receptId: r.id, embalazaKljuc: r.embalaza[0].kljuc, kolicina: 2, rok: null, opomba: null, ustvarilId: u.id,
      });
      const id = await p.dodajPlanNalogo({
        datum, vrsta: "izdaja", narociloKupcaId: n.id, receptId: null, besedilo: "Izdaja", narocilo: null, opomba: null,
      });
      expect(await p.nalogaNarocila(n.id)).toMatchObject({ id, vrsta: "izdaja", narociloKupcaId: n.id, stetje: null });

      const f = await p.dodajFiksno({ vrsta: "obhod", danVTednu: 1, receptId: null, besedilo: "Obhod", narocilo: null, opomba: null });
      const fiksna = (await p.seznamFiksnih()).find((x) => x.id === f)!;
      expect(await p.dodajIzFiksne(fiksna, "2031-01-13")).toBe(true);
      expect((await p.planNaloge("2031-01-13", "2031-01-13")).find((x) => x.fiksnaNalogaId === f)!.vrsta).toBe("obhod");
    });

    it("vrsta naloge in šarža pri receptu, količina pri nalogi", async () => {
      const p = await nova();
      const u = (await p.seznamUporabnikov())[0];
      const r = (await p.receptPoId((await p.seznamReceptov())[0].id))!;
      expect(r).toMatchObject({ vrstaNaloge: null, sarzaMinKg: null, sarzaMaxKg: null, najzgodnejeDan: null, skupina: null });
      const dodatki = { vrstaNaloge: "ciklicna" as const, sarzaMinKg: 2.5, sarzaMaxKg: 12.5, najzgodnejeDan: 3, skupina: "Ribež" };
      await p.shraniRecept({ ...r, ...dodatki }, u.id, r.id);
      expect(await p.receptPoId(r.id)).toMatchObject(dodatki);
      expect((await p.receptVerzija(r.id, r.trenutnaVerzija + 1))!).toMatchObject(dodatki);

      const id = await p.dodajPlanNalogo({ datum: "2031-02-03", receptId: r.id, besedilo: null, narocilo: null, opomba: null });
      const narocilo = { nacin: "kg" as const, kg: 7.5, kosi: {} };
      await p.posodobiNalogo(id, { narocilo });
      const naloga = async () => (await p.planNaloge("2031-02-03", "2031-02-03")).find((x) => x.id === id)!;
      expect((await naloga()).narocilo).toEqual(narocilo);
      await p.posodobiNalogo(id, { status: "prevzeto" }); // brez narocilo = nespremenjeno
      expect((await naloga()).narocilo).toEqual(narocilo);
      await p.posodobiNalogo(id, { narocilo: null });
      expect((await naloga()).narocilo).toBeNull();
    });

    it("oprema in stroj pri koraku recepta", async () => {
      // PGlite meri čas na milisekunde; brez razmika vrstni red dveh strojev ni določen.
      const razmik = () => new Promise((r) => setTimeout(r, 5));
      const p = await nova();
      const u = (await p.seznamUporabnikov())[0];
      const z = await p.shraniOpremo({ ime: "Zamrzovalnica", ureNaDan: 24, nadomestekId: null, aktivna: true });
      await razmik();
      const id = await p.shraniOpremo({ ime: "Šoker", ureNaDan: 7.5, nadomestekId: z, aktivna: true });
      expect((await p.seznamOpreme()).map((o) => o.ime)).toEqual(["Zamrzovalnica", "Šoker"]);
      await p.shraniOpremo({ ime: "Šoker 2", ureNaDan: 8, nadomestekId: null, aktivna: false }, id);
      expect((await p.seznamOpreme())[1]).toEqual({
        id, ime: "Šoker 2", ureNaDan: 8, nadomestekId: null, aktivna: false, vrsta: "ozko_grlo", kapaciteta: null, enota: null,
      });
      await razmik();
      await p.shraniOpremo({ ime: "Metlica", ureNaDan: 8, nadomestekId: null, aktivna: true, vrsta: "pribor", kapaciteta: 10, enota: "GN" });
      expect((await p.seznamOpreme())[2]).toMatchObject({ vrsta: "pribor", kapaciteta: 10, enota: "GN" });

      const r = (await p.receptPoId((await p.seznamReceptov())[0].id))!;
      expect(r.koraki[0]).toMatchObject({ opremaId: null, opremaMin: null });
      const koraki = r.koraki.map((k, i) => (i === 0 ? { ...k, opremaId: id, opremaMin: 45 } : k));
      await p.shraniRecept({ ...r, koraki }, u.id, r.id);
      expect((await p.receptPoId(r.id))!.koraki[0]).toMatchObject({ opremaId: id, opremaMin: 45 });

      const g2 = {
        kljuc: "peka", tip: "cakanje" as const, minOseb: 0, skaliranje: "po_turah" as const, opremaKolicina: 8,
        predTem: ["masa"], vzporedno: ["drugi"], cakanjeDlje: true,
      };
      const r2 = (await p.receptPoId(r.id))!;
      await p.shraniRecept({ ...r2, koraki: r2.koraki.map((k, i) => (i === 1 ? { ...k, ...g2 } : k)) }, u.id, r.id);
      expect((await p.receptPoId(r.id))!.koraki[1]).toMatchObject(g2);
      expect((await p.receptVerzija(r.id, r.trenutnaVerzija + 1))!.koraki[0]).toMatchObject({ opremaId: id, opremaMin: 45 });
    });

    it("potisna obvestila: naprava se prepiše, izklopljene ni, obvestilo samo enkrat", async () => {
      const p = await nova();
      const [a, b] = await p.seznamUporabnikov();
      const n = { endpoint: "https://push.example/1", uporabnikId: a.id, p256dh: "k", auth: "s" };
      await p.shraniPushNarocnino(n);
      await p.shraniPushNarocnino({ ...n, uporabnikId: b.id });
      expect(await p.pushNarocnine()).toEqual([{ ...n, uporabnikId: b.id }]);
      await p.izklopiPushNarocnino(n.endpoint);
      expect(await p.pushNarocnine()).toEqual([]);
      await p.shraniPushNarocnino(n);
      expect(await p.pushNarocnine()).toEqual([n]);
      expect(await p.oznaciPushPoslano("x:1")).toBe(true);
      expect(await p.oznaciPushPoslano("x:1")).toBe(false);
    });

    it("sestavina se veže na korak (po stalnem ključu), brez koraka je pred začetkom", async () => {
      const p = await nova();
      const u = (await p.seznamUporabnikov())[0];
      const r = (await p.receptPoId((await p.seznamReceptov())[0].id))!;
      const kljucKoraka = r.koraki[1].kljuc!;
      await p.shraniRecept({ ...r, sestavine: r.sestavine.map((x, i) => (i === 0 ? { ...x, korakKljuc: kljucKoraka } : x)) }, u.id, r.id);
      const po = (await p.receptPoId(r.id))!;
      expect(po.sestavine[0].korakKljuc).toBe(kljucKoraka);
      expect(po.sestavine[1].korakKljuc).toBeUndefined();
    });

    it("embalaža se veže na korak (po stalnem ključu), brez koraka je pri pripravi", async () => {
      const p = await nova();
      const u = (await p.seznamUporabnikov())[0];
      const r = (await p.receptPoId((await p.seznamReceptov())[0].id))!;
      const kljucKoraka = r.koraki[1].kljuc!;
      await p.shraniRecept({ ...r, embalaza: r.embalaza.map((x, i) => (i === 0 ? { ...x, korakKljuc: kljucKoraka } : x)) }, u.id, r.id);
      const po = (await p.receptPoId(r.id))!;
      expect(po.embalaza[0].korakKljuc).toBe(kljucKoraka);
      expect(po.embalaza[1]?.korakKljuc).toBeUndefined();
    });

    it("uvoz: povezava z receptom, skupina sestavine in uvožene meritve", async () => {
      const p = await nova();
      const u = (await p.seznamUporabnikov())[0];
      const r = (await p.receptPoId((await p.seznamReceptov())[0].id))!;
      await p.shraniRecept({ ...r, sestavine: r.sestavine.map((x, i) => (i === 0 ? { ...x, skupina: "Testo" } : x)) }, u.id, r.id);
      const po = (await p.receptPoId(r.id))!;
      expect(po.sestavine[0].skupina).toBe("Testo");
      expect(po.sestavine[1].skupina).toBeUndefined();

      await p.shraniUvozPovezavo("ABC", r.id);
      await p.shraniUvozPovezavo("ABC", r.id);
      expect(await p.uvozPovezave()).toEqual([{ izdelekId: "ABC", receptId: r.id }]);

      const m = { meritevId: "M1", korakKljuc: "ABC-01", receptId: r.id, verzija: 2, datum: "2026-11-04", minute: 6.5, faktor: 0.5 };
      await p.shraniUvozeneMeritve([m, { ...m, meritevId: "M2", datum: null }]);
      await p.shraniUvozeneMeritve([{ ...m, minute: 7, verzija: 9 }]);
      expect(await p.uvozeneMeritve(r.id)).toEqual([{ ...m, minute: 7 }, { ...m, meritevId: "M2", datum: null }]);
    });
  });

  describe(`${ime}: podpis plana`, () => {
    it("je kratek, se spremeni ob vsaki spremembi plana in je brez sprememb enak", async () => {
      const p = await nova();
      const od = "2026-12-14";
      const [{ id: receptId }] = await p.seznamReceptov();
      const [ana, jaka] = await p.seznamUporabnikov();
      const podpis = () => p.podpisPlana(od);
      const spremeni = async (ime: string, naredi: () => Promise<unknown>) => {
        const prej = await podpis();
        expect(await podpis(), `${ime}: brez sprememb`).toBe(prej);
        await naredi();
        const potem = await podpis();
        expect(potem, ime).not.toBe(prej);
        expect(potem.length).toBeLessThanOrEqual(64);
      };
      const nalogaId = await p.dodajPlanNalogo({ datum: "2026-12-15", receptId: null, besedilo: "Test", narocilo: null, opomba: null });
      await spremeni("prevzem", () => p.prevzemiNalogo(nalogaId, ana.id));
      await spremeni("status", () => p.posodobiNalogo(nalogaId, { status: "v_delu" }));
      await spremeni("novo štetje", () => p.shraniStetje(nalogaId, { cas: Date.now(), vrstice: [{ receptId, embalazaKljuc: "x", kolicina: 3 }] }));
      const izvedbaId = await p.ustvariIzvedbo({
        uporabnikId: jaka.id, receptId, receptVerzija: 1, planNalogaId: null, faktor: 1,
        narocilo: { nacin: "sarze", sarze: 1, kosi: {} }, planiranoG: 1000, zacetek: Date.now(),
      });
      await spremeni("nov dogodek izvedbe", () =>
        p.dodajDogodke(izvedbaId, [{ id: "4f1b2c3d-0000-4000-8000-000000000009", zapSt: 1, vrsta: "pavza", podatki: {}, cas: Date.now() }]),
      );
      await spremeni("nova verzija recepta", async () => p.shraniRecept({ ...(await p.receptPoId(receptId))!, ime: "Druga verzija" }, ana.id, receptId));
      await spremeni("nastavitve", async () => p.shraniNastavitve({ ...(await p.nastavitve()), rezijaPct: 77 }, ana.id));
      await spremeni("arhiviranje", () => p.arhivirajPlanNalogo(nalogaId, ana.id));
    });
  });
}
