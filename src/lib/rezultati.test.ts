import { describe, expect, it } from "vitest";
import type { IzvedbaZaRezultate, ReceptVsebina } from "./podatki/tipi";
import { SMETANOVA_OMAKA } from "./podatki/testni-podatki";
import { povprecja, vrsticaRezultata } from "./rezultati";

const MIN = 60_000;
const izvedba = (id: string, oseba: string, delo: number, izplenPct: number, odpisG = 0): IzvedbaZaRezultate => ({
  izvedba: {
    id,
    uporabnikId: oseba,
    receptId: "r1",
    receptVerzija: 1,
    planNalogaId: null,
    faktor: 1,
    narocilo: { nacin: "sarze", sarze: 1, kosi: {} },
    planiranoG: 17220,
    status: "koncano",
    zacetek: 0,
    konec: (5 + delo + 7) * MIN,
    izplenKosi: null,
    izplenG: 17000,
    izplenPct,
    komentar: null,
  },
  uporabnikIme: oseba,
  receptIme: "Smetanova omaka",
  koraki: [
    { faza: "priprava", zacetek: 0, konec: 5 * MIN },
    { faza: "delo", zacetek: 5 * MIN, konec: (5 + delo) * MIN },
    { faza: "pospravljanje", zacetek: (5 + delo) * MIN, konec: (5 + delo + 7) * MIN },
  ],
  pavze: [{ vrsta: "cakanje", zacetek: 10 * MIN, konec: 15 * MIN }],
  odpisG,
  odpisKos: 0,
});
const STD: ReceptVsebina = { ...SMETANOVA_OMAKA, koraki: [] }; // časi 5 / 28 / 7 iz recepta; pospravljanje (7) se ne primerja

describe("rezultati", () => {
  it("čas po fazah proti standardu (čakanje ni delo, čiščenje se ne primerja)", () => {
    const v = vrsticaRezultata(izvedba("a", "Ana", 33, 98.7, 120), STD);
    expect(v.casi.priprava).toBe(5 * MIN);
    expect(v.casi.delo).toBe(28 * MIN); // 33 - 5 min čakanja
    expect(v.casi.cakanje).toBe(5 * MIN);
    expect(v.casi.skupaj).toBe(40 * MIN);
    expect(v.casMs).toBe(33 * MIN); // brez pospravljanja (7)
    expect(v.stdMs).toBe(33 * MIN);
    expect(v.odstopanjePct).toBe(0);
    expect(v.odpisG).toBe(120);
  });

  it("brez standarda ni odstopanja", () => {
    expect(vrsticaRezultata(izvedba("a", "Ana", 33, 98), null).odstopanjePct).toBeNull();
  });

  it("povprečja po receptu in osebi ter za vse", () => {
    const vrstice = [
      vrsticaRezultata(izvedba("a", "Ana", 33, 98, 100), STD), // priprava + delo 33 min
      vrsticaRezultata(izvedba("b", "Ana", 41, 96), STD), // 41 min
      vrsticaRezultata(izvedba("c", "Marko", 29, 100), STD), // 29 min
    ];
    expect(povprecja(vrstice)).toEqual([
      { receptId: "r1", recept: "Smetanova omaka", oseba: "Vsi", stevilo: 3, casMs: 34.333 * MIN + 20, stdMs: 33 * MIN, stdStevilo: 3, izplenPct: 98, odpisG: 100 },
      { receptId: "r1", recept: "Smetanova omaka", oseba: "Ana", stevilo: 2, casMs: 37 * MIN, stdMs: 33 * MIN, stdStevilo: 2, izplenPct: 97, odpisG: 100 },
      { receptId: "r1", recept: "Smetanova omaka", oseba: "Marko", stevilo: 1, casMs: 29 * MIN, stdMs: 33 * MIN, stdStevilo: 1, izplenPct: 100, odpisG: 0 },
    ]);
  });
});
