import { describe, expect, it } from "vitest";
import { zasedenost } from "./oprema";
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
