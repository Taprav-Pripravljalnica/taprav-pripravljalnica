import { describe, expect, it } from "vitest";
import { razporedi, obremenitev, type Okolje } from "./osnutek";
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
