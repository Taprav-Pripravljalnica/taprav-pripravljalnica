import { describe, expect, it } from "vitest";
import { isci } from "./iskanje";

const imena = ["Smetanova omaka z zelišči", "Aioli", "Arašidov namaz", "Arašidova pita", "Česnova omaka"];
const najdi = (q: string) => isci(imena, q, (x) => x);

describe("isci", () => {
  it("prazno vrne vse", () => expect(najdi("  ")).toEqual(imena));
  it("brez šumnikov in velikih črk", () => expect(najdi("CESNOVA")).toEqual(["Česnova omaka"]));
  it("poljuben vrstni red besed", () => expect(najdi("omaka smetanova")).toEqual(["Smetanova omaka z zelišči"]));
  it.each(["smetnaova", "smetanva", "smetanovva", "smetamova"])("oprosti napako: %s", (q) =>
    expect(najdi(q)).toEqual(["Smetanova omaka z zelišči"]),
  );
  it("napaka med tipkanjem začetka besede", () => expect(najdi("arsid")).toEqual(["Arašidov namaz", "Arašidova pita"]));
  it("natančen zadetek je pred zadetkom z napako", () => expect(najdi("pita")[0]).toBe("Arašidova pita"));
  it("kratkim besedam ne oprošča", () => expect(najdi("xyz")).toEqual([]));
  it("nič podobnega", () => expect(najdi("čokolada")).toEqual([]));
});
