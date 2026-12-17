import { describe, expect, it } from "vitest";
import { ciklicniPredlog, datumiTerminov, dnevnoZaporedje, sarzeZaPotrebo, tedenCikla } from "./vrste-nalog";
import type { ReceptVsebina } from "./podatki/tipi";

describe("vrste nalog", () => {
  it("razdeli potrebo na šarže v mejah", () => {
    expect(sarzeZaPotrebo(0, 5, 10)).toEqual([]);
    expect(sarzeZaPotrebo(3.01, null, null)).toEqual([3.1]);
    expect(sarzeZaPotrebo(2, 5, 10)).toEqual([5]);
    expect(sarzeZaPotrebo(25, 5, 10)).toEqual([8.4, 8.4, 8.4]);
    expect(sarzeZaPotrebo(11, 8, 10)).toEqual([8, 8]);
  });

  it("dnevi od jutri, ne pred »najzgodneje na dan«", () => {
    // 2026-12-12 je sobota
    expect(dnevnoZaporedje("2026-12-12", null, 2)).toEqual(["2026-12-13", "2026-12-14"]);
    expect(dnevnoZaporedje("2026-12-13", 3, 1)).toEqual(["2026-12-16"]);
    expect(dnevnoZaporedje("2026-12-18", 3, 3)).toEqual(["2026-12-19", "2026-12-20", "2026-12-23"]);
    // samo delovni dnevi (pon–pet); »najzgodneje sobota« se zato ne upošteva
    expect(dnevnoZaporedje("2026-12-18", null, 2, [1, 2, 3, 4, 5])).toEqual(["2026-12-21", "2026-12-22"]);
    expect(dnevnoZaporedje("2026-12-18", 6, 1, [1, 2, 3, 4, 5])).toEqual(["2026-12-21"]);
    expect(dnevnoZaporedje("2026-12-18", null, 2, [1, 2, 3, 4, 5], new Set(["2026-12-21"]))).toEqual(["2026-12-22", "2026-12-23"]);
  });
});

describe("cikel", () => {
  const c = { tednov: 6, zacetek: "2026-12-07", prosti: [] };
  const r = { osnovnaSarzaG: 10000, izgubePct: 0, sestavine: [], embalaza: [{ kljuc: "a", ime: "A", kupec: "T", vsebinaG: 1000, prioriteta: 1, nalepka: false }] } as unknown as ReceptVsebina;
  const zaloga = (stanje: number) => [{ kljuc: "a", stanje, poraba: 7 }]; // 1 kos na dan
  const predlog = (stanje: number) =>
    ciklicniPredlog(r, zaloga(stanje), ["2026-12-21", "2027-02-01"], ["2026-12-16", "2026-12-18"], { nacin: "kg", kg: 100, kosi: {} }, "2026-12-12");

  it("šteje tedne cikla in termine", () => {
    expect(tedenCikla("2026-12-13", c)).toBe(1);
    expect(tedenCikla("2027-01-18", c)).toBe(1);
    expect(tedenCikla("2026-12-06", c)).toBe(6);
    expect(datumiTerminov([{ teden: 2, dan: 1 }], c, "2026-12-12")).toEqual(["2026-12-14", "2027-01-25"]);
  });

  it("zgodnejši termin, izpust, manjša šarža ali nič", () => {
    expect(predlog(5)).toMatchObject({ vrsta: "zgodaj", datum: "2026-12-16", zmanjka: "2026-12-17" });
    expect(predlog(60)).toEqual({ vrsta: "izpust", datum: "2026-12-21" });
    expect(predlog(20)).toMatchObject({ vrsta: "manj", kg: 31 });
    expect(predlog(10)).toEqual(expect.objectContaining({ vrsta: "manj", kg: 41 }));
    expect(
      ciklicniPredlog(r, zaloga(10), ["2026-12-21", "2027-02-01"], [], { nacin: "kg", kg: 45, kosi: {} }, "2026-12-12"),
    ).toBeNull();
  });
});
