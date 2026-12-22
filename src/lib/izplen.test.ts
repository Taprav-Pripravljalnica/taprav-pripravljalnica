import { describe, expect, it } from "vitest";
import { izplenIzVnosa, izracunaj } from "./izplen";

describe("izracunaj", () => {
  it("števila in računi", () => {
    expect(izracunaj("85")).toBe(85);
    expect(izracunaj("17*5")).toBe(85);
    expect(izracunaj("17x5")).toBe(85);
    expect(izracunaj("17 × 5")).toBe(85);
    expect(izracunaj("2,5*4")).toBe(10);
    expect(izracunaj("100+20-5")).toBe(115);
    expect(izracunaj("10+3*4")).toBe(22);
    expect(izracunaj("0")).toBe(0);
  });
  it("prazno, neveljavno in negativno ni število", () => {
    for (const s of ["", " ", "x", "17*", "*5", "1++2", "abc", "1/2", "(1+2)", "5-10", "-5", "1e3"]) expect(izracunaj(s)).toBeNull();
  });
});

describe("izplenIzVnosa", () => {
  const emb = [{ kljuc: "a", kosi: 10 }, { kljuc: "b", kosi: 0 }];
  it("embalaža s planom mora biti vpisana, 0 velja", () => {
    expect(izplenIzVnosa(emb, {})).toBeNull();
    expect(izplenIzVnosa(emb, { a: "" })).toBeNull();
    expect(izplenIzVnosa(emb, { a: "0" })).toEqual({ kosi: { a: 0, b: 0 }, teza: null });
    expect(izplenIzVnosa(emb, { a: "2*5", b: "3" })).toEqual({ kosi: { a: 10, b: 3 }, teza: null });
    expect(izplenIzVnosa(emb, { a: "x" })).toBeNull();
  });
  it("brez embalaže mora biti vpisana teža", () => {
    expect(izplenIzVnosa([], {})).toBeNull();
    expect(izplenIzVnosa([], { teza: "17*5" })).toEqual({ kosi: null, teza: 85 });
  });
});
