import { describe, expect, it } from "vitest";
import { razporedi, obremenitev, deliRecept, minuteNaloge, naslednjiDelovniDan, naDrugiDan, type Okolje } from "./osnutek";
import type { ReceptVsebina } from "./podatki/tipi";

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
      ["a", true, "2031-03-03", "bor"],
      // v ponedeljek nima nihče več 4 h prostih (Ana 3 h, Bor 4 h)
      ["a", false, "2031-03-04", "ana"],
      ["a", false, "2031-03-04", "bor"],
      ["b", false, "2031-03-05", "ana"],
    ]);
  });

  it("brez prostora gre k najmanj zasedenemu; brez ljudi ostane brez osebe", () => {
    const [x] = razporedi([n("a")], { ...okolje, maxMin: 60 });
    expect([x.datum, x.osebaId]).toEqual(["2031-03-03", "bor"]);
    const [y] = razporedi([n("a")], { ...okolje, kandidati: () => [] });
    expect([y.datum, y.osebaId]).toEqual(["2031-03-03", null]);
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
  });

  it("drugi dan ni zamujena naloga, dan pozneje pa je", () => {
    const na = (dan: string, r = piskoti(true)) => naDrugiDan({ datum: "2031-03-07" }, r, [1, 2, 3, 4, 5], dan); // petek
    expect(na("2031-03-08")).toEqual({ datum: "2031-03-10", drugiDan: true }); // sobota: še čaka ponedeljek
    expect(na("2031-03-10")?.datum).toBe("2031-03-10");
    expect(na("2031-03-11")).toBeNull();
    expect(na("2031-03-08", recept())).toBeNull();
  });

  it("razporedi šteje drugi dan naslednjemu dnevu in ga raje ne začne zadnji dan", () => {
    const o = { ...okolje, recepti: new Map([["p", piskoti(true)]]), obstojece: [], kandidati: () => ["ana"] };
    const r = razporedi([n("p"), n("p"), n("p")], o);
    // pon 240; tor 100 + 240 = 340; tretja ne gre nikamor, sredo (brez drugega dne v tednu) pustimo
    expect(r.map((x) => x.datum)).toEqual(["2031-03-03", "2031-03-04", "2031-03-03"]);
  });
});
