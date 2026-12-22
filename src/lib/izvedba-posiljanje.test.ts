import { describe, expect, it } from "vitest";
import type { Dogodek } from "./izvedba";
import { kajPoslati, lahkoPocistim } from "./izvedba-posiljanje";

const d = (id: string, zapSt: number, v: object): Dogodek => ({ id, zapSt, cas: zapSt * 1000, ...v }) as Dogodek;
const zacni = d("a", 1, { vrsta: "zacni_delo", kljukice: [] });
const konec = d("b", 2, { vrsta: "koncaj", izplen: {} });

describe("lahkoPocistim", () => {
  it("končana in vse poslano: da", () => expect(lahkoPocistim([zacni, konec], ["a", "b"])).toBe(true));
  it("končana, a nekaj neposlanega: ne (strežnik tega še nima)", () => expect(lahkoPocistim([zacni, konec], ["a"])).toBe(false));
  it("še v delu: ne", () => expect(lahkoPocistim([zacni], ["a"])).toBe(false));
});

describe("kajPoslati", () => {
  it("pošlje samo neposlane", () => expect(kajPoslati([zacni, konec], ["a"], null).neposlani).toEqual([konec]));
  it("zavrnjene iste pošiljke ne ponavlja", () => {
    const { podpis } = kajPoslati([zacni], [], null);
    expect(kajPoslati([zacni], [], podpis).neposlani).toEqual([]);
  });
  it("na silo ali ob novem dogodku pošlje znova", () => {
    const { podpis } = kajPoslati([zacni], [], null);
    expect(kajPoslati([zacni], [], podpis, true).neposlani).toEqual([zacni]);
    expect(kajPoslati([zacni, konec], [], podpis).neposlani).toHaveLength(2);
  });
});
