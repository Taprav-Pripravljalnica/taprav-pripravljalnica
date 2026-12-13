import { describe, expect, it } from "vitest";
import { povzetekKolicine } from "./povzetek-kolicine";
import { SMETANOVA_OMAKA } from "./podatki/testni-podatki";

describe("povzetekKolicine", () => {
  it("pokaže samo kose, brez skupne teže", () => {
    const s = povzetekKolicine(SMETANOVA_OMAKA, { nacin: "sarze", sarze: 1, kosi: {} });
    expect(s).toContain(" × ");
    expect(s).not.toMatch(/^[\d.,]+ kg/);
  });

  it("brez embalaže pokaže težo, da kartica ni prazna", () => {
    const r = { ...SMETANOVA_OMAKA, embalaza: [] };
    expect(povzetekKolicine(r, { nacin: "kg", kg: 2, kosi: {} })).toBe("2 kg");
  });
});
