import { describe, expect, it } from "vitest";
import { izracunajFaktorje, razmerjeSezone, spremembaZaSezono } from "./sezona";
import type { ProdajaVrstica } from "./podatki/tipi";

const mes = (i: number) => `${i < 1 ? 2025 : 2026}-${String(i < 1 ? 12 : i).padStart(2, "0")}`;
const vrstica = (m: string, kljuc: string, kolicina: number, vrednost: number): ProdajaVrstica => ({ mesec: m, artikel: kljuc, kljuc, kanal: "direktno", stranka: null, enota: "x", kolicina, vrednost });
// december 2025 … november 2026; poletje dvakrat močnejše od zime
const leto = (k: string, f: (i: number) => number) => Array.from({ length: 12 }, (_, i) => vrstica(mes(i), k, f(i), f(i) * 10));

describe("sezona", () => {
  const v = [...leto("a", (i) => (i >= 5 && i <= 8 ? 200 : 100)), ...leto("b", () => 50)];
  const f = izracunajFaktorje(v, [{ kljuc: "a", ime: "A", receptId: "R1", izloci: false }]);
  it("faktorji: recept z lastnimi podatki, drugi dobi skupni; ob enem letu je okvirno", () => {
    expect(f.okvirno).toBe(true);
    expect(f.mesecev).toBe(12);
    expect(razmerjeSezone(f, "R1", 1, 7)).toBe(1.5); // pravo razmerje 2, omejeno na 1,5
    expect(razmerjeSezone(f, "R1", 7, 1)).toBe(0.6); // pravo razmerje 0,5, omejeno na 0,6
    expect(razmerjeSezone(f, "R1", 1, 3)).toBe(1);
    expect(razmerjeSezone(f, "R2", 1, 7)).toBe(1.5); // skupni faktor (1500 → 2500)
  });
  it("manjka kakšen mesec ali premalo mesecev: brez faktorja", () => {
    expect(razmerjeSezone(izracunajFaktorje(v.slice(0, 5), []), "R1", 1, 7)).toBeNull();
  });
  it("sprememba cilja: prag 15 %, minimum, rok uporabe", () => {
    expect(spremembaZaSezono(100, 20, 1.1, null)).toBe(0);
    expect(spremembaZaSezono(100, 20, 1.5, null)).toBe(50);
    expect(spremembaZaSezono(100, 20, 1.5, 120)).toBe(20);
    expect(spremembaZaSezono(100, 80, 0.6, null)).toBe(-20);
    expect(spremembaZaSezono(100, 20, null, null)).toBe(0);
  });
});
