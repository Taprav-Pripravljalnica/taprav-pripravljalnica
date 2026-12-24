import { describe, expect, it } from "vitest";
import { besedilaZa } from "./slovarji";
import { pakOd, razdeli, sestavi, vOklepaju, zapisSkatel, type Vnos, vrecaZaSkatlo } from "./pakiranje";

const sl = besedilaZa("sl").skatle;
const en = besedilaZa("en").skatle;
const vnos = (skatle = "", vrecke = "", ostanek = ""): Vnos => ({ skatle, vrecke, ostanek });

const skatla = { vSkatli: 150 }; // samo škatla (npr. omačnica)
const ostrigar = { vSkatli: 112, vVrecki: 16 }; // škatla = 7 vrečk po 16 kosov

describe("slovenske oblike škatel in vrečk", () => {
  it.each([[1, "1 škatla"], [2, "2 škatli"], [3, "3 škatle"], [4, "4 škatle"], [5, "5 škatel"], [11, "11 škatel"], [101, "101 škatla"], [102, "102 škatli"], [105, "105 škatel"]])(
    "škatle %i",
    (n, besedilo) => expect(sl.stevilo(n)).toBe(besedilo),
  );
  it.each([[1, "1 vrečka"], [2, "2 vrečki"], [3, "3 vrečke"], [5, "5 vrečk"], [11, "11 vrečk"]])("vrečke %i", (n, besedilo) =>
    expect(sl.steviloVrecek(n)).toBe(besedilo),
  );
  it("angleško", () => {
    expect(en.stevilo(1)).toBe("1 box");
    expect(en.stevilo(2)).toBe("2 boxes");
    expect(en.steviloVrecek(1)).toBe("1 bag");
    expect(en.steviloVrecek(2)).toBe("2 bags");
  });
});

describe("razdeli in zapisSkatel", () => {
  it("razdeli samo škatle", () => expect(razdeli(330, skatla)).toEqual({ skatel: 2, vrecek: 0, ostanek: 30 }));
  it("razdeli škatle + vrečke + kosi", () => expect(razdeli(3 * 112 + 2 * 16 + 3, ostrigar)).toEqual({ skatel: 3, vrecek: 2, ostanek: 3 }));
  it("razdeli samo vrečke (brez škatle)", () => expect(razdeli(35, { vVrecki: 16 })).toEqual({ skatel: 0, vrecek: 2, ostanek: 3 }));
  it("škatle + ostanek", () => expect(zapisSkatel(330, skatla, sl)).toBe("2 škatli + 30"));
  it("polna škatla", () => expect(zapisSkatel(150, skatla, sl)).toBe("1 škatla"));
  it("manj kot škatla in 0", () => {
    expect(zapisSkatel(30, skatla, sl)).toBe("30");
    expect(zapisSkatel(0, skatla, sl)).toBe("0");
  });
  it("tri stopnje", () => {
    expect(zapisSkatel(3 * 112 + 2 * 16 + 3, ostrigar, sl)).toBe("3 škatle + 2 vrečki + 3");
    expect(zapisSkatel(112 + 3, ostrigar, sl)).toBe("1 škatla + 3");
    expect(zapisSkatel(2 * 16, ostrigar, sl)).toBe("2 vrečki");
    expect(zapisSkatel(5, ostrigar, sl)).toBe("5");
  });
  it("brez stopenj je null", () => {
    expect(zapisSkatel(330, {}, sl)).toBeNull();
    expect(zapisSkatel(330, { vSkatli: null }, sl)).toBeNull();
  });
  it("vOklepaju", () => {
    expect(vOklepaju(330, skatla, sl)).toBe(" (2 škatli + 30)");
    expect(vOklepaju(30, skatla, sl)).toBe("");
    expect(vOklepaju(330, {}, sl)).toBe("");
    expect(vOklepaju(20, ostrigar, sl)).toBe(" (1 vrečka + 4)");
    expect(vOklepaju(10, ostrigar, sl)).toBe("");
  });
  it("pakOd", () => expect(pakOd({ vSkatli: 112, kosov: 16 })).toEqual(ostrigar));
});

describe("sestavi", () => {
  it("prazno", () => expect(sestavi(vnos("", " ", ""), skatla)).toBe(""));
  it("samo škatle", () => expect(sestavi(vnos("2"), skatla)).toBe("300"));
  it("samo ostanek", () => expect(sestavi(vnos("", "", "30"), skatla)).toBe("30"));
  it("oboje", () => expect(sestavi(vnos("2", "", "30"), skatla)).toBe("330"));
  it("tri stopnje", () => {
    expect(sestavi(vnos("3", "2", "3"), ostrigar)).toBe(String(3 * 112 + 2 * 16 + 3));
    expect(sestavi(vnos("", "", "5"), ostrigar)).toBe("5");
  });
  it("neveljavno ni število", () => {
    expect(Number(sestavi(vnos("2", "", "x"), skatla))).toBeNaN();
    expect(Number(sestavi(vnos("1,5"), skatla))).toBeNaN();
    expect(Number(sestavi(vnos("-1"), skatla))).toBeNaN();
    expect(Number(sestavi(vnos("", "1.5", "2"), ostrigar))).toBeNaN();
  });
});

describe("vrecaZaSkatlo", () => {
  it("v vrečkah samo, ko je vrečka vpisana in se škatla izide", () => {
    expect(vrecaZaSkatlo("16", "112")).toBe(16);
    expect(vrecaZaSkatlo("16", "")).toBe(16);
    expect(vrecaZaSkatlo("", "112")).toBeNull();
    expect(vrecaZaSkatlo("16", "150")).toBeNull();
    expect(vrecaZaSkatlo("0", "112")).toBeNull();
  });
});
