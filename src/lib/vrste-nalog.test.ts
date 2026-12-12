import { describe, expect, it } from "vitest";
import { dnevnoZaporedje, sarzeZaPotrebo } from "./vrste-nalog";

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
  });
});
