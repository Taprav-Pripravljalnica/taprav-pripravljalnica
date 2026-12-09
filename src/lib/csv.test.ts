import { expect, it } from "vitest";
import { vCsv } from "./csv";

it("CSV za slovenski Excel", () => {
  const csv = vCsv(["Izdelek", "Količina", "Opomba"], [
    ["Majoneza", 120.5, null],
    ['Omaka "posebna"; KT', 2, "=SUM(A1)"],
    ["Negativno", -97.5, "-ni formula"],
  ]);
  expect(csv.startsWith("﻿")).toBe(true);
  expect(csv.slice(1).split("\r\n")).toEqual([
    "Izdelek;Količina;Opomba",
    "Majoneza;120,5;",
    `"Omaka ""posebna""; KT";2;"'=SUM(A1)"`,
    `Negativno;-97,5;"'-ni formula"`,
    "",
  ]);
});
