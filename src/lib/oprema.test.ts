import { describe, expect, it } from "vitest";
import { zasedenost } from "./oprema";
import { minuteNaloge } from "./osnutek";
import { SMETANOVA_OMAKA } from "./podatki/testni-podatki";
import type { Oprema, ReceptVsebina } from "./podatki/tipi";

const soker: Oprema = { id: "s", ime: "Šoker", ureNaDan: 3, nadomestekId: "z", aktivna: true };
const zamrz: Oprema = { id: "z", ime: "Zamrzovalnica", ureNaDan: 24, nadomestekId: null, aktivna: true };
const r: ReceptVsebina = {
  ...SMETANOVA_OMAKA,
  sarzaMaxKg: 20,
  koraki: SMETANOVA_OMAKA.koraki.map((k, i) => ({
    ...k,
    ...(i === 0 ? { opremaId: "s", opremaMin: 90 } : {}),
    // korak s pogojem st_vrecka_kt > 0
    ...(i === 2 ? { opremaId: "z", opremaMin: 30 } : {}),
  })),
};
const recepti = new Map([["r", r]]);
const naloga = (datum: string, kg: number) => ({ datum, receptId: "r", narocilo: { nacin: "kg" as const, kg, kosi: {} } });

describe("zasedenost opreme", () => {
  it("šteje šarže, sešteje dan in predlaga nadomestni stroj", () => {
    const z = zasedenost([naloga("2031-01-06", 30), naloga("2031-01-06", 10), naloga("2031-01-07", 10)], recepti, [soker, zamrz]);
    // 30 kg = 2 šarži + 10 kg = 1 šarža -> 3 × 90 min > 180 min
    expect(z.find((x) => x.datum === "2031-01-06" && x.opremaId === "s")).toMatchObject({
      minute: 270,
      naVoljoMin: 180,
      nadomestek: "Zamrzovalnica",
    });
    expect(z.find((x) => x.datum === "2031-01-07" && x.opremaId === "s")).toMatchObject({ minute: 90, nadomestek: null });
  });

  it("naloga brez količine šteje enkrat", () => {
    const z = zasedenost([{ datum: "2031-01-06", receptId: "r", narocilo: null }], new Map([["r", { ...r, sarzaMaxKg: 1 }]]), [soker, zamrz]);
    expect(z.find((x) => x.opremaId === "s")).toMatchObject({ minute: 90 });
  });

  it("korak z neizpolnjenim pogojem ne zasede stroja; brez prostora ni predloga", () => {
    const n = { datum: "2031-01-06", receptId: "r", narocilo: { nacin: "embalaza" as const, kosi: { omacnica: 10 } } };
    expect(zasedenost([n], recepti, [soker, zamrz]).map((x) => x.opremaId)).toEqual(["s"]);
    const poln = zasedenost([naloga("2031-01-06", 60)], recepti, [soker, { ...zamrz, ureNaDan: 1 }]);
    expect(poln.find((x) => x.opremaId === "s")!.nadomestek).toBeNull();
  });
});

describe("skaliranje korakov (del G2)", () => {
  const korak = { ...SMETANOVA_OMAKA.koraki[0], pogoj: null, opremaId: "s", opremaMin: 60, opremaKolicina: 8, stdCasMin: 10, minOseb: 2 };
  const recept = (skaliranje: "fiksno" | "sorazmerno" | "po_turah"): ReceptVsebina => ({
    ...SMETANOVA_OMAKA,
    sarzaMaxKg: null,
    koraki: [{ ...korak, skaliranje }, { ...korak, tip: "cakanje", opremaId: null, stdCasMin: null }],
  });
  const trojna = { nacin: "sarze" as const, sarze: 3, kosi: {} };
  const stroj: Oprema = { ...soker, kapaciteta: 10 };
  const min = (s: "fiksno" | "sorazmerno" | "po_turah", o = stroj) =>
    zasedenost([{ datum: "2031-01-06", receptId: "r", narocilo: trojna }], new Map([["r", recept(s)]]), [o])[0]?.minute;

  it("čas stroja: fiksno, sorazmerno, po turah; pribor ne šteje", () => {
    expect(min("fiksno")).toBe(60);
    expect(min("sorazmerno")).toBe(180);
    expect(min("po_turah")).toBe(180); // 3 × 8 GN v stroj z 10 GN = 3 ture
    expect(min("po_turah", { ...stroj, kapaciteta: 30 })).toBe(60);
    expect(min("fiksno", { ...stroj, vrsta: "pribor" })).toBeUndefined();
  });

  it("ure oseb iz aktivnih korakov; brez časa pri koraku velja čas recepta", () => {
    expect(minuteNaloge(recept("sorazmerno"), trojna)).toBe(75); // 10 min × 3 × 2 osebi + priprava brez korakov 5 × 3; pospravljanje recepta (7) ne šteje
    expect(minuteNaloge(recept("sorazmerno"), trojna, [], 5)).toBe(80); // + pavšal za čiščenje enkrat, ne glede na količino
    const brez = { ...recept("sorazmerno"), koraki: [{ ...korak, stdCasMin: null }] };
    expect(minuteNaloge(brez, trojna)).toBe(minuteNaloge({ ...brez, koraki: [] }, trojna));
  });
});
