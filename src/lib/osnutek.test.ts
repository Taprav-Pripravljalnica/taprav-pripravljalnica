import { describe, expect, it } from "vitest";
import { zasedenost } from "./oprema";
import { SMETANOVA_OMAKA } from "./podatki/testni-podatki";
import { razporedi, obremenitev, deliRecept, minuteNaloge, naslednjiDelovniDan, datumiRecepta, dneviKorakov, poDnevih, zDeli, dodajSkupine, minuteSkupin, kljucSkupine, type Okolje, type VhodSkupin } from "./osnutek";
import { dniZaloge, type VhodCilja } from "./cilj-izdelka";
import type { Oprema, ReceptVsebina } from "./podatki/tipi";

const recept = (najzgodnejeDan: number | null = null) =>
  ({
    stdCasPripravaMin: 0,
    stdCasDeloMin: 240,
    stdCasPospravljanjeMin: 0,
    najzgodnejeDan,
    sestavine: [],
    embalaza: [],
    koraki: [],
    osnovnaSarzaG: 1000,
    izgubePct: 0,
  }) as unknown as ReceptVsebina;

const okolje: Okolje = {
  dnevi: ["2031-03-03", "2031-03-04", "2031-03-05"], // pon–sre
  recepti: new Map([["a", recept()], ["b", recept(3)]]),
  oprema: [],
  obstojece: [{ datum: "2031-03-03", min: 180, osebe: ["ana"] }],
  obstojeceNaloge: [],
  maxMin: 360,
  kandidati: () => ["ana", "bor"],
};
const n = (receptId: string, nujno = false) => ({ receptId, narocilo: null, nujno, rok: null });

describe("razporeditev osnutka", () => {
  it("nujne najprej; najmanj zasedena oseba; meja ur; najzgodneje na dan", () => {
    const r = razporedi([n("a"), n("a"), n("a", true), n("b")], okolje);
    expect(r.map((x) => [x.receptId, x.nujno, x.datum, x.osebaId])).toEqual([
      ["a", true, "2031-03-03", "bor"], // nujna: prvi primeren dan
      // ostale na najmanj zaseden dan: torek (0 h), nato sreda (0 h)
      ["a", false, "2031-03-04", "ana"],
      ["a", false, "2031-03-05", "ana"],
      ["b", false, "2031-03-05", "bor"],
    ]);
  });

  it("teden se izravna: nenujne naloge ne napolnijo prvih dni", () => {
    const o = { ...okolje, obstojece: [], dnevi: ["2031-03-03", "2031-03-04", "2031-03-05", "2031-03-06", "2031-03-07"], kandidati: () => ["ana"] };
    const dnevi = razporedi([n("a"), n("a"), n("a"), n("a"), n("a")], o).map((x) => x.datum);
    expect(new Set(dnevi).size).toBe(5); // vsaka na svoj dan, ne dve v ponedeljek
  });

  it("brez prostora gre k najmanj zasedenemu; brez ljudi ostane brez osebe", () => {
    const [x] = razporedi([n("a")], { ...okolje, maxMin: 60 });
    expect([x.datum, x.osebaId]).toEqual(["2031-03-03", "bor"]);
    const [y] = razporedi([n("a")], { ...okolje, kandidati: () => [] });
    expect([y.datum, y.osebaId]).toEqual(["2031-03-03", null]);
  });

  it("okno izdelave: izbira samo med dovoljenimi dnevi, najmanj zaseden; brez okna kot prej", () => {
    const dnevi = ["2031-03-03", "2031-03-04", "2031-03-05", "2031-03-06", "2031-03-07"];
    const o = { ...okolje, dnevi, kandidati: () => ["ana"], obstojece: [{ datum: "2031-03-05", min: 60, osebe: ["ana"] }], obstojeceNaloge: [] };
    const okno = (dovoljeni?: string[], nujno = false) => ({ ...n("a", nujno), dovoljeni });
    // sreda je zasedena, torek in četrtek prosta: izbere prvega izmed prostih v oknu torek–četrtek
    expect(razporedi([okno(dnevi.slice(1, 4))], o)[0].datum).toBe("2031-03-04");
    // okno samo sreda–petek: ponedeljek in torek sta prosta, a nista dovoljena
    expect(razporedi([okno(dnevi.slice(2))], o)[0].datum).toBe("2031-03-06");
    // nujna gre na prvi dovoljeni dan
    expect(razporedi([okno(dnevi.slice(3), true)], o)[0].datum).toBe("2031-03-06");
    // brez polja: prvi najmanj zaseden dan, kot doslej
    expect(razporedi([okno()], o)[0].datum).toBe("2031-03-03");
  });

  it("delo na vlogi se v pregledu razdeli", () => {
    const m = obremenitev([{ datum: "d", min: 120, osebe: ["a", "b"] }, { datum: "d", min: 30, osebe: [] }]);
    expect([...m]).toEqual([["d|a", 60], ["d|b", 60], ["d|", 30]]);
  });
});

describe("dvodnevni recept", () => {
  const korak = (kljuc: string, stdCasMin: number | null, vec: object = {}) =>
    ({ kljuc, tip: "aktivno", stdCasMin, pogoj: null, faza: "delo", besedilo: kljuc, ...vec });
  const piskoti = (casi: boolean) =>
    ({
      ...recept(),
      koraki: [
        korak("masa", casi ? 200 : null),
        korak("pocitek", null, { tip: "cakanje", cakanjeDlje: true }),
        korak("posip", casi ? 40 : null, { vzporedno: ["pocitek"] }),
        korak("peka", casi ? 100 : null, { predTem: ["pocitek"] }),
      ],
    }) as ReceptVsebina;

  it("do čakanja (in vzporedno) prvi dan, ostalo drugi; brez časov po številu korakov", () => {
    const deli = deliRecept(piskoti(true))!;
    expect(deli.map((d) => d.koraki.map((k) => k.kljuc))).toEqual([["masa", "pocitek", "posip"], ["peka"]]);
    expect(deli.map((d) => minuteNaloge(d, null))).toEqual([240, 100]);
    expect(deliRecept(piskoti(false))!.map((d) => minuteNaloge(d, null))).toEqual([160, 80]);
    expect(deliRecept(recept())).toBeNull();
    expect(naslednjiDelovniDan("2031-03-07", [1, 2, 3, 4, 5])).toBe("2031-03-10"); // pet → pon
    // zaprti dnevi iz koledarja niso delovni
    expect(naslednjiDelovniDan("2031-03-07", [1, 2, 3, 4, 5], new Set(["2031-03-10", "2031-03-11"]))).toBe("2031-03-12");
  });

  it("falafel: namakanje, masa in peka, pakiranje = trije zaporedni delovni dnevi, tudi čez vikend", () => {
    const falafel = {
      ...recept(),
      koraki: [korak("namoci", 10, { cakanjeDlje: true }), korak("masa", 60), korak("peka", 90, { cakanjeDlje: true }), korak("pakiranje", 40)],
    } as ReceptVsebina;
    expect(dneviKorakov(falafel.koraki)).toEqual([1, 2, 2, 3]);
    expect(deliRecept(falafel)!.map((d) => minuteNaloge(d, null))).toEqual([10, 150, 40]);
    const delovni = [1, 2, 3, 4, 5];
    // četrtek → petek → ponedeljek
    expect(datumiRecepta("2031-03-06", falafel, delovni)).toEqual(["2031-03-06", "2031-03-07", "2031-03-10"]);
    expect(datumiRecepta("2031-03-06", recept(), delovni)).toEqual(["2031-03-06"]);
    const kosi = poDnevih({ datum: "2031-03-03", receptId: "f", narocilo: null }, zDeli(new Map([["f", falafel]])), delovni);
    expect(kosi.map((k) => [k.receptId, k.datum, k.danRecepta])).toEqual([
      ["f#1", "2031-03-03", undefined],
      ["f#2", "2031-03-04", 2],
      ["f#3", "2031-03-05", 3],
    ]);
    // oznaka na zadnjem koraku ne naredi praznega dne
    expect(dneviKorakov([korak("a", 1), korak("b", 1, { cakanjeDlje: true })] as never)).toEqual([1, 1]);
  });

  it("razporedi šteje drugi dan naslednjemu dnevu in ga raje ne začne zadnji dan", () => {
    const o = { ...okolje, recepti: new Map([["p", piskoti(true)]]), obstojece: [], kandidati: () => ["ana"] };
    const r = razporedi([n("p"), n("p"), n("p")], o);
    // pon 240; tor 100 + 240 = 340; tretja ne gre nikamor, sredo (brez drugega dne v tednu) pustimo
    expect(r.map((x) => x.datum)).toEqual(["2031-03-03", "2031-03-04", "2031-03-03"]);
  });
});

describe("testni tedni", () => {
  const tedenDni = ["2031-03-03", "2031-03-04", "2031-03-05", "2031-03-06", "2031-03-07"];
  const ljudje = ["ana", "bor"];

  it("poln petek ostane prost: nove naloge gredo na prazne dni, nihče ne preseže 6 h", () => {
    const o: Okolje = {
      ...okolje,
      dnevi: tedenDni,
      obstojece: ljudje.map((osebe) => ({ datum: "2031-03-07", min: 300, osebe: [osebe] })),
      kandidati: () => ljudje,
    };
    const r = razporedi(Array.from({ length: 6 }, () => n("a")), o); // 6 × 4 h
    const ure = obremenitev([...o.obstojece, ...r.map((x) => ({ datum: x.datum, min: 240, osebe: x.osebaId ? [x.osebaId] : [] }))]);
    expect(r.filter((x) => x.datum === "2031-03-07")).toHaveLength(0);
    expect(Math.max(...ure.values())).toBeLessThanOrEqual(360);
    // 6 nalog po 4 h: nobena oseba nima dveh v istem dnevu
    expect(new Set(r.map((x) => `${x.datum}|${x.osebaId}`)).size).toBe(6);
  });

  it("stroj z omejeno kapaciteto: nobenega dne ni več kot 3 h na šokerju", () => {
    const soker: Oprema = { id: "s", ime: "Šoker", ureNaDan: 3, nadomestekId: null, aktivna: true };
    const rec = { ...SMETANOVA_OMAKA, sarzaMaxKg: 20, koraki: SMETANOVA_OMAKA.koraki.map((k, i) => ({ ...k, ...(i === 0 ? { opremaId: "s", opremaMin: 90 } : {}) })) } as ReceptVsebina;
    const narocilo = { nacin: "kg" as const, kg: 10, kosi: {} };
    const o: Okolje = { ...okolje, dnevi: tedenDni, recepti: new Map([["r", rec]]), oprema: [soker], obstojece: [], kandidati: () => ljudje };
    const r = razporedi(Array.from({ length: 6 }, () => ({ receptId: "r", narocilo, nujno: false, rok: null })), o);
    const z = zasedenost(r.map((x) => ({ datum: x.datum, receptId: "r", narocilo })), o.recepti, [soker]);
    expect(z.length).toBeGreaterThan(0); // stroj se res uporablja
    expect(z.every((x) => x.minute <= x.naVoljoMin)).toBe(true);
    expect(new Set(r.map((x) => x.datum)).size).toBeGreaterThanOrEqual(3); // 6 × 90 min ≥ 3 dni po 2
  });

  it("nujna naloga gre takoj, tudi če je dan že poln; ostale se izravnajo", () => {
    const o: Okolje = { ...okolje, dnevi: tedenDni, obstojece: [{ datum: "2031-03-03", min: 120, osebe: ["ana"] }], kandidati: () => ["ana"] };
    const r = razporedi([n("a"), n("a", true), n("a")], o);
    expect(r[0]).toMatchObject({ nujno: true, datum: "2031-03-03" });
    expect(r.slice(1).map((x) => x.datum)).toEqual(["2031-03-04", "2031-03-05"]);
  });
});

describe("skupine receptov", () => {
  const dnevi = ["2031-03-03", "2031-03-04", "2031-03-05"];
  type N = { receptId: string; datum: string; osebaId: string | null };
  const kos = (receptId: string, datum: string, osebaId: string | null = "ana"): N => ({ receptId, datum, osebaId });
  // dni zaloge po receptih; null = brez porabe
  const vhod = (zaloga: Record<string, number | null>, over: Partial<VhodSkupin<N>> = {}): VhodSkupin<N> => ({
    skupine: new Map([["a", "ribez"], ["b", "ribez"], ["c", "ribez"], ["x", "druga"]]),
    obstojece: [],
    vPlanu: new Set(),
    ciklicni: new Set(),
    dnevi,
    meja: 5,
    dniZaloge: (id) => zaloga[id] ?? null,
    nova: (id, datum, osebaId) => ({ receptId: id, datum, osebaId }),
    ...over,
  });

  it("dniZaloge: najslabša embalaža; brez porabe Infinity", () => {
    const v: VhodCilja = {
      dan: "2031-03-03",
      konec: "2031-03-17",
      dnevi: [],
      rokDni: null,
      rezervaDni: 2,
      embalaze: [
        { kljuc: "e1", stanje: 14, porabaTeden: 7, najvec: 0, vSkatli: null },
        { kljuc: "e2", stanje: 10, porabaTeden: 14, najvec: 0, vSkatli: null },
        { kljuc: "e3", stanje: 1, porabaTeden: null, najvec: 0, vSkatli: null },
      ],
      planirano: [],
    };
    // zjutraj 5. 3.: e1 14 − 1 = 13 dni; e2 10 − 2 = 8 kosov / 2 na dan = 4 dni
    expect(dniZaloge(v, "2031-03-05")).toBe(4);
    expect(dniZaloge({ ...v, embalaze: [v.embalaze[2]] }, "2031-03-05")).toBe(Infinity);
  });

  it("recept s porabo pod mejo se doda sprožilcu na dan in z njegovo osebo; nad mejo ne; ključ skupine je obrezan", () => {
    expect(kljucSkupine("  Ribež ")).toBe(kljucSkupine("ribež"));
    const r = dodajSkupine([kos("a", "2031-03-04", "bor"), kos("x", "2031-03-04")], vhod({ b: 3, c: 9 }));
    // b takoj za sprožilcem a (pred x); c je nad mejo; x je v drugi skupini
    expect(r.map((n) => [n.receptId, n.datum, n.osebaId])).toEqual([["a", "2031-03-04", "bor"], ["b", "2031-03-04", "bor"], ["x", "2031-03-04", "ana"]]);
  });

  it("obstoječa naloga plana sproži; dodana je na koncu seznama", () => {
    const r = dodajSkupine([kos("x", "2031-03-03")], vhod({ b: 1 }, { obstojece: [{ receptId: "a", datum: "2031-03-05", osebaId: null }] }));
    expect(r.map((n) => [n.receptId, n.datum, n.osebaId])).toEqual([["x", "2031-03-03", "ana"], ["b", "2031-03-05", null]]);
  });

  it("brez porabe: poznejšo nalogo premakne na dan sprožilca, prejšnje ne premakne (sproži jo)", () => {
    const poznejsa = dodajSkupine([kos("a", "2031-03-04", "bor"), kos("b", "2031-03-05")], vhod({}));
    expect(poznejsa.map((n) => [n.receptId, n.datum, n.osebaId])).toEqual([["a", "2031-03-04", "bor"], ["b", "2031-03-04", "bor"]]);
    const prejsnja = dodajSkupine([kos("a", "2031-03-04", "bor"), kos("b", "2031-03-03")], vhod({}));
    // prejšnji recept skupine ima svojo nalogo prej, zato on sproži: poznejši se premakne k njemu, ne obratno
    expect(prejsnja.map((n) => [n.receptId, n.datum, n.osebaId])).toEqual([["b", "2031-03-03", "ana"], ["a", "2031-03-03", "ana"]]);
    expect(dodajSkupine([kos("a", "2031-03-04")], vhod({}))).toHaveLength(1); // je ni v osnutku: nič
  });

  it("ciklični, že v planu ali že na ta dan se ne doda; recept se doda samo enkrat", () => {
    const sprozilca = [kos("a", "2031-03-03"), kos("a", "2031-03-04")];
    expect(dodajSkupine(sprozilca, vhod({ b: 1, c: 1 }, { ciklicni: new Set(["b"]), vPlanu: new Set(["c"]) }))).toHaveLength(2);
    expect(dodajSkupine([kos("a", "2031-03-03"), kos("b", "2031-03-03")], vhod({ c: 9 }))).toHaveLength(2);
    const dvakrat = dodajSkupine(sprozilca, vhod({ b: 1 }));
    expect(dvakrat.filter((n) => n.receptId === "b").map((n) => n.datum)).toEqual(["2031-03-03"]);
  });

  it("čas skupine: priprava samo na prvem, čiščenje (pavšal) samo na zadnjem kosu; pospravljanje recepta ne šteje; druga oseba ali brez skupine nespremenjeno", () => {
    const r = (priprava: number, delo: number, pospravljanje: number) =>
      ({ ...recept(), stdCasPripravaMin: priprava, stdCasDeloMin: delo, stdCasPospravljanjeMin: pospravljanje }) as ReceptVsebina;
    const recepti = new Map([["a", r(10, 60, 20)], ["b", r(30, 40, 5)], ["c", r(5, 5, 5)]]);
    const skupine = new Map([["a", "s"], ["b", "s"]]);
    const k = (receptId: string, osebaId: string | null, datum = "2031-03-03") => ({ datum, osebaId, receptId, narocilo: null });
    // vsak recept: priprava + delo + čiščenje 5 (pospravljanje iz recepta ne šteje): a 75, b 75, c 15
    expect(minuteSkupin([k("a", "ana"), k("b", "ana"), k("c", "ana")], recepti, skupine, [], 5)).toEqual([90, 45, 15]); // 60 + 40 + 30 + 5 = 135
    expect(minuteSkupin([k("a", "ana"), k("b", "bor")], recepti, skupine, [], 5)).toEqual([75, 75]);
    expect(minuteSkupin([k("a", "ana"), k("b", "ana", "2031-03-04")], recepti, skupine, [], 5)).toEqual([75, 75]);
  });
});
