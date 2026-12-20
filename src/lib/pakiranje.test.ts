import { describe, expect, it } from "vitest";
import { besedilaZa } from "./slovarji";
import { razdeli, sestavi, vOklepaju, zapisSkatel } from "./pakiranje";

const sl = besedilaZa("sl").skatle;
const en = besedilaZa("en").skatle;

describe("slovenske oblike škatel", () => {
  it.each([[1, "1 škatla"], [2, "2 škatli"], [3, "3 škatle"], [4, "4 škatle"], [5, "5 škatel"], [11, "11 škatel"], [101, "101 škatla"], [102, "102 škatli"], [105, "105 škatel"]])(
    "%i",
    (n, besedilo) => expect(sl.stevilo(n)).toBe(besedilo),
  );
  it("angleško", () => {
    expect(en.stevilo(1)).toBe("1 box");
    expect(en.stevilo(2)).toBe("2 boxes");
  });
});

describe("razdeli in zapisSkatel", () => {
  it("razdeli", () => expect(razdeli(330, 150)).toEqual({ skatel: 2, ostanek: 30 }));
  it("škatle + ostanek", () => expect(zapisSkatel(330, 150, sl)).toBe("2 škatli + 30"));
  it("polna škatla", () => expect(zapisSkatel(150, 150, sl)).toBe("1 škatla"));
  it("manj kot škatla in 0", () => {
    expect(zapisSkatel(30, 150, sl)).toBe("30");
    expect(zapisSkatel(0, 150, sl)).toBe("0");
  });
  it("brez vSkatli je null", () => {
    expect(zapisSkatel(330, null, sl)).toBeNull();
    expect(zapisSkatel(330, undefined, sl)).toBeNull();
  });
  it("vOklepaju", () => {
    expect(vOklepaju(330, 150, sl)).toBe(" (2 škatli + 30)");
    expect(vOklepaju(30, 150, sl)).toBe("");
    expect(vOklepaju(330, null, sl)).toBe("");
  });
});

describe("sestavi", () => {
  it("prazno", () => expect(sestavi("", " ", 150)).toBe(""));
  it("samo škatle", () => expect(sestavi("2", "", 150)).toBe("300"));
  it("samo ostanek", () => expect(sestavi("", "30", 150)).toBe("30"));
  it("oboje", () => expect(sestavi("2", "30", 150)).toBe("330"));
  it("neveljavno ni število", () => {
    expect(Number(sestavi("2", "x", 150))).toBeNaN();
    expect(Number(sestavi("1,5", "", 150))).toBeNaN();
    expect(Number(sestavi("-1", "", 150))).toBeNaN();
  });
});
