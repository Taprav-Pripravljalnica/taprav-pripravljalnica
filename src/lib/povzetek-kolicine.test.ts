import { describe, expect, it } from "vitest";
import { povzetekKolicine } from "./povzetek-kolicine";
import { besedilaZa } from "./slovarji";
import { SMETANOVA_OMAKA } from "./podatki/testni-podatki";

const S = besedilaZa("sl").skatle;

describe("povzetekKolicine", () => {
  it("pokaže samo kose, brez skupne teže", () => {
    const s = povzetekKolicine(SMETANOVA_OMAKA, { nacin: "sarze", sarze: 1, kosi: {} }, S);
    expect(s).toContain(" × ");
    expect(s).not.toMatch(/^[\d.,]+ kg/);
  });

  it("brez embalaže pokaže težo, da kartica ni prazna", () => {
    const r = { ...SMETANOVA_OMAKA, embalaza: [] };
    expect(povzetekKolicine(r, { nacin: "kg", kg: 2, kosi: {} }, S)).toBe("2 kg");
  });

  it("pri embalaži s škatlo doda preračun v jeziku klicatelja", () => {
    const r = { ...SMETANOVA_OMAKA, embalaza: SMETANOVA_OMAKA.embalaza.map((e) => ({ ...e, vSkatli: 2 })) };
    const n = { nacin: "sarze" as const, sarze: 1, kosi: {} };
    expect(povzetekKolicine(r, n, S)).toMatch(/\(\d+ škat/);
    expect(povzetekKolicine(r, n, besedilaZa("en").skatle)).toMatch(/\(\d+ box/);
  });
});
