import { describe, expect, it } from "vitest";
import { casiPoFazah, stanjeIzDnevnika, type Dogodek } from "./izvedba";
import { SMETANOVA_OMAKA } from "./podatki/testni-podatki";
import type { Korak, ReceptVsebina } from "./podatki/tipi";
import { vrsticaRezultata } from "./rezultati";
import { predolgoBrezPritiska, standardIzvedbe, standardKoraka } from "./standard";

const korak = (v: Partial<Korak>): Korak => ({ ...SMETANOVA_OMAKA.koraki[0], faza: "delo", pogoj: null, ...v });
const recept: ReceptVsebina = {
  ...SMETANOVA_OMAKA,
  sarzaMaxKg: null,
  stdCasPripravaMin: 0,
  stdCasPospravljanjeMin: 0,
  koraki: [
    korak({ stdCasMin: 10, skaliranje: "sorazmerno", minOseb: 2 }),
    korak({ stdCasMin: 5, skaliranje: "fiksno", minOseb: 1 }),
    korak({ stdCasMin: 60, tip: "cakanje", minOseb: 0 }),
  ],
};
const sarze = (n: number) => ({ nacin: "sarze" as const, sarze: n, kosi: {} });

describe("standard za količino", () => {
  it("1 in 2 šarži: sorazmerno raste, fiksno ostane, čakanje ne šteje", () => {
    const ena = standardIzvedbe(recept, sarze(1));
    expect([ena.skupaj, ena.osebaMin, ena.ocena]).toEqual([15, 25, []]);
    const dve = standardIzvedbe(recept, sarze(2));
    expect([dve.skupaj, dve.osebaMin, dve.ocena]).toEqual([25, 45, []]);
  });

  it("po turah raste s polnitvami stroja; brez kapacitete je ocena iz recepta", () => {
    const r = { ...recept, stdCasDeloMin: 30, koraki: [korak({ stdCasMin: 20, skaliranje: "po_turah", opremaId: "s", opremaKolicina: 8 })] };
    const stroj = { id: "s", ime: "Šoker", ureNaDan: 8, nadomestekId: null, aktivna: true, kapaciteta: 10 };
    expect(standardIzvedbe(r, sarze(1), [stroj]).skupaj).toBe(20);
    expect(standardIzvedbe(r, sarze(2), [stroj]).skupaj).toBe(40);
    const brez = standardIzvedbe(r, sarze(2));
    expect([brez.skupaj, brez.ocena, brez.manjka]).toEqual([60, ["delo"], ["kapaciteta"]]);
  });

  it("korak brez časa: čas recepta × količina; ocena samo, če ni 1 šarža; brez vsega ni standarda", () => {
    const r = { ...recept, stdCasDeloMin: 28, koraki: [korak({ stdCasMin: null })] };
    expect(standardIzvedbe(r, sarze(1))).toMatchObject({ skupaj: 28, ocena: [] });
    expect(standardIzvedbe(r, sarze(2))).toMatchObject({ skupaj: 56, ocena: ["delo"], manjka: ["cas"] });
    expect(standardIzvedbe({ ...r, stdCasDeloMin: 0 }, sarze(2))).toMatchObject({ skupaj: null, brezCasa: true });
  });

  it("čiščenje je pavšal: pospravljanje recepta ne šteje, pavšal gre v osebo-minute, ne v primerjavo", () => {
    const r = { ...recept, stdCasPospravljanjeMin: 20, koraki: [...recept.koraki, korak({ faza: "pospravljanje", stdCasMin: 15 })] };
    expect(standardIzvedbe(r, sarze(2), [], 5)).toMatchObject({ skupaj: 25, osebaMin: 50, brezCasa: false });
    expect(standardIzvedbe(r, sarze(2), [], 5).faze.pospravljanje).toBe(5);
    // recept brez časov ostane nepopoln, tudi s pavšalom
    expect(standardIzvedbe({ ...recept, koraki: [], stdCasDeloMin: 0 }, sarze(1), [], 5)).toMatchObject({ skupaj: null, osebaMin: 5, brezCasa: true });
  });

  it("korak čakanja ne šteje ne v izmerjeni ne v standardni čas", () => {
    const M = 60_000;
    const dogodki = [
      { vrsta: "zacni_delo", cas: 0 },
      { vrsta: "zacni_korak", korakSt: 0, faza: "delo", cas: 0 },
      { vrsta: "zacni_korak", korakSt: 2, faza: "delo", cas: 25 * M },
      { vrsta: "zakljucek", cas: 90 * M },
    ].map((d, i) => ({ ...d, id: String(i), zapSt: i })) as Dogodek[];
    const c = casiPoFazah(stanjeIzDnevnika(0, dogodki), 90 * M, recept.koraki);
    expect([c.delo, c.cakanje]).toEqual([25 * M, 65 * M]);
    const poOsebah = casiPoFazah(stanjeIzDnevnika(0, dogodki), 90 * M, recept.koraki, true);
    expect(poOsebah.delo).toBe(50 * M); // korak 0 delata dva

    const v = vrsticaRezultata(
      {
        izvedba: { id: "i", uporabnikId: "u", receptId: "r", receptVerzija: 1, planNalogaId: null, faktor: 2, narocilo: sarze(2), planiranoG: 1, status: "koncano", zacetek: 0, konec: 90 * M, izplenKosi: null, izplenG: null, izplenPct: null, komentar: null },
        uporabnikIme: "Ana",
        receptIme: "Test",
        koraki: [
          { korakSt: 0, faza: "delo", zacetek: 0, konec: 25 * M },
          { korakSt: 2, faza: "delo", zacetek: 25 * M, konec: 90 * M },
        ],
        pavze: [],
        odpisG: 0,
        odpisKos: 0,
      },
      recept,
    );
    expect([v.casi.skupaj, v.stdMs, v.odstopanjePct]).toEqual([25 * M, 25 * M, 0]); // ne lažno rdeče
  });
});

describe("»Si ves čas delal na tem?«: meja brez pritiska", () => {
  const M = 60_000;
  it("vsaj 30 min, pri daljšem koraku njegov standard", () => {
    expect(predolgoBrezPritiska(0, 30 * M, null)).toBe(false);
    expect(predolgoBrezPritiska(0, 31 * M, null)).toBe(true);
    expect(predolgoBrezPritiska(0, 31 * M, 10)).toBe(true);
    expect(predolgoBrezPritiska(0, 50 * M, 60)).toBe(false);
    expect(predolgoBrezPritiska(0, 61 * M, 60)).toBe(true);
  });
  it("standard koraka raste s količino; priprava in korak brez časa ga nimata", () => {
    expect(standardKoraka(recept, sarze(2), 0)).toBe(20);
    expect(standardKoraka(recept, sarze(2), 1)).toBe(5);
    expect(standardKoraka(recept, sarze(1), null)).toBeNull();
    expect(standardKoraka({ ...recept, koraki: [korak({ stdCasMin: null })] }, sarze(1), 0)).toBeNull();
  });
});
