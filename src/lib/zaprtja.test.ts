import { describe, expect, it } from "vitest";
import { delovniDanPred, delovniDniZaprtja, dodatnaZaloga, zaprtiDnevi } from "./zaprtja";
import type { Zaprtje } from "./podatki/tipi";

const z = (od: string, do_: string, vrsta: Zaprtje["vrsta"] = "zaprto"): Zaprtje => ({ id: od, od, do_, vrsta, opis: "" });
const PON_PET = [1, 2, 3, 4, 5];

describe("zaprtiDnevi", () => {
  it("razširi obdobje, odreže na okno, dogodek ne zapira", () => {
    const s = zaprtiDnevi([z("2026-12-24", "2026-12-27"), z("2026-12-30", "2026-12-30", "dogodek")], "2026-12-25", "2026-12-26");
    expect([...s]).toEqual(["2026-12-25", "2026-12-26"]);
  });
});

describe("delovniDniZaprtja", () => {
  // 17. 12. 2026 je četrtek; 24.–28. 12. = čet, pet, sob, ned, pon
  it("šteje samo delovne dni prvega zaprtja v naslednjem tednu", () => {
    const s = zaprtiDnevi([z("2026-12-24", "2026-12-28")], "2026-12-01", "2027-01-31");
    expect(delovniDniZaprtja(s, "2026-12-17", PON_PET)).toBe(3);
  });
  it("zaprtje čez več kot teden naprej se še ne upošteva", () => {
    const s = zaprtiDnevi([z("2026-12-30", "2026-12-31")], "2026-12-01", "2027-01-31");
    expect(delovniDniZaprtja(s, "2026-12-17", PON_PET)).toBe(0);
  });
  it("brez zaprtja je 0", () => {
    expect(delovniDniZaprtja(new Set(), "2026-12-17", PON_PET)).toBe(0);
  });
});

describe("delovniDanPred", () => {
  const s = zaprtiDnevi([z("2026-12-25", "2026-12-27")], "2026-12-01", "2027-01-31");
  it("zadnji delovni odprt dan pred zaprtjem", () => {
    expect(delovniDanPred("2026-12-25", "2026-12-21", s, PON_PET)).toBe("2026-12-24");
    expect(delovniDanPred("2026-12-28", "2026-12-21", s, PON_PET)).toBe("2026-12-24");
  });
  it("nikoli v preteklost", () => {
    expect(delovniDanPred("2026-12-25", "2026-12-25", s, PON_PET)).toBeNull();
  });
});

describe("dodatnaZaloga", () => {
  it("tedenska poraba / 7 × dnevi, navzgor", () => {
    expect(dodatnaZaloga(14, 3, 20, null)).toBe(6);
    expect(dodatnaZaloga(10, 1, 20, null)).toBe(2);
  });
  it("ne preseže porabe v roku uporabe", () => {
    expect(dodatnaZaloga(14, 3, 20, 23)).toBe(3);
    expect(dodatnaZaloga(14, 3, 25, 23)).toBe(0);
  });
  it("brez porabe ali zaprtja ni dodatka", () => {
    expect(dodatnaZaloga(null, 3, 20, null)).toBe(0);
    expect(dodatnaZaloga(14, 0, 20, null)).toBe(0);
  });
});
