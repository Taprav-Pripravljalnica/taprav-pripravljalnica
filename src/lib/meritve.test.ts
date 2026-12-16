import { describe, expect, it } from "vitest";
import { lahkoZacne, povzetekKoraka } from "./meritve";
import { SMETANOVA_OMAKA } from "./podatki/testni-podatki";
import type { IzvedbaZaRezultate, Korak, ReceptVerzija } from "./podatki/tipi";

const k: Korak = { ...SMETANOVA_OMAKA.koraki[0], pogoj: null, kljuc: "a" };
const verzija = (v: number, besedilo: string): ReceptVerzija => ({
  verzija: v,
  spremenilId: null,
  cas: `2031-01-0${v}T00:00:00Z`,
  vsebina: { ...SMETANOVA_OMAKA, koraki: [{ ...k, besedilo }] },
});
const M = 60_000;
/** Izvedba z enim korakom: `min` minut dela in 5 minut pavze, dvojna šarža (fiksno brez največje šarže = 1×). */
const izvedba = (v: number, min: number) =>
  ({
    izvedba: { receptVerzija: v, narocilo: { nacin: "sarze", sarze: 2, kosi: {} } },
    koraki: [{ korakSt: 0, faza: "delo", zacetek: 0, konec: (min + 5) * M }],
    pavze: [{ vrsta: "pavza", zacetek: M, konec: 6 * M }],
  }) as unknown as IzvedbaZaRezultate;

describe("meritve s pomočnikom", () => {
  const korak = verzija(1, "novo").vsebina.koraki[0];
  const z = (pomocnikov: number | null) => ({ ...izvedba(1, 10), pomocnikov }) as IzvedbaZaRezultate;
  const n = (k: typeof korak, pomocnikov: number | null) => povzetekKoraka(k, [verzija(1, "novo")], [z(pomocnikov)], []).n;

  it("korak za eno osebo: izvedba s pomočnikom ne šteje; stare (brez podatka) štejejo", () => {
    expect(n(korak, 0)).toBe(1);
    expect(n(korak, 1)).toBe(0);
    expect(n(korak, null)).toBe(1);
  });
  it("korak za dve osebi: šteje samo izvedba s pomočnikom", () => {
    expect(n({ ...korak, minOseb: 2 }, 1)).toBe(1);
    expect(n({ ...korak, minOseb: 2 }, 0)).toBe(0);
  });
});

describe("meritve korakov", () => {
  const verzije = [verzija(3, "novo"), verzija(2, "novo"), verzija(1, "staro")];
  const korak = verzije[0].vsebina.koraki[0];

  it("mediana brez pavz, ločeno pred spremembo koraka in po njej", () => {
    const p = povzetekKoraka(korak, verzije, [izvedba(1, 10), izvedba(2, 12), izvedba(3, 20), izvedba(3, 15)], []);
    expect(p).toMatchObject({ n: 3, mediana: 15, sprememba: { cas: "2031-01-02T00:00:00Z", prej: 10, odstopanjePct: 50 } });
  });

  it("korak, na katerega se oseba vrne (»Prejšnji korak«), je ena meritev s skupnim časom", () => {
    const vrnitev = {
      ...izvedba(3, 0),
      koraki: [
        { korakSt: 0, faza: "delo", zacetek: 0, konec: 4 * M },
        { korakSt: 0, faza: "delo", zacetek: 10 * M, konec: 16 * M },
      ],
      pavze: [],
    } as unknown as IzvedbaZaRezultate;
    expect(povzetekKoraka(korak, [verzije[0]], [vrnitev], [])).toMatchObject({ n: 1, mediana: 10 });
  });

  it("brez spremembe in brez meritev", () => {
    expect(povzetekKoraka(korak, [verzije[0]], [], [])).toEqual({ n: 0, mediana: null, sprememba: null });
  });

  it("lahko že začneš: vzporedni korak, ko je »pred tem« končano", () => {
    const koraki = [
      { ...k, kljuc: "a", vzporedno: ["b", "c"] },
      { ...k, kljuc: "b" },
      { ...k, kljuc: "c", predTem: ["a"] },
      { ...k, kljuc: "d" },
    ];
    expect(lahkoZacne(koraki, 0).map((x) => x.kljuc)).toEqual(["b"]);
    expect(lahkoZacne(koraki, 1)).toEqual([]);
  });
});
