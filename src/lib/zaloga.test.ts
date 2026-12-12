import { describe, expect, it } from "vitest";
import { najvecjiCilj, povprecjeIzdaj, predlogCilja, serije, strosekIzdaj, zaOpozorilo, zalogaIzdelkov, zalogaSurovin, type IzdajaZaZalogo } from "./zaloga";

const dan = (d: number) => Date.parse(`2026-12-${String(d).padStart(2, "0")}T10:00:00Z`);
const izdaja = (id: string, cas: number, kolicina: number, stornoOd: string | null = null): IzdajaZaZalogo =>
  ({ id, stornoOd, receptId: "r", embalazaKljuc: "e", kolicina, cas });

describe("zaloga izdelkov", () => {
  const proizvodnja = [
    { cas: dan(1), receptId: "r", kosi: { e: 10 } },
    { cas: dan(5), receptId: "r", kosi: { e: 20 } },
  ];

  it("štetje povozi izračun, narejeno in izdano po njem se upoštevata", () => {
    const stetja = [{ cas: dan(3), vrstice: [{ receptId: "r", embalazaKljuc: "e", kolicina: 4 }] }];
    expect(zalogaIzdelkov(stetja, proizvodnja, [izdaja("a", dan(2), 1), izdaja("b", dan(6), 5)]).get("r|e")).toBe(19);
    // brez štetja: narejeno − izdano, nikoli pod 0 (presežna izdaja ne »poje« kasnejše proizvodnje)
    expect(zalogaIzdelkov([], proizvodnja, [izdaja("a", dan(2), 50)]).get("r|e")).toBe(20);
    // storno izdaje izpred štetja ne spremeni preštetega
    expect(zalogaIzdelkov(stetja, [], [izdaja("a", dan(2), 3), izdaja("s", dan(4), -3, "a")]).get("r|e")).toBe(4);
    expect(zalogaIzdelkov(stetja, [], [izdaja("a", dan(4), 3), izdaja("s", dan(5), -3, "a")]).get("r|e")).toBe(4);
  });

  it("zaloga pripada najnovejšim serijam; opozorilo utihne, ko je nova serija", () => {
    const s = serije("r|e", 25, proizvodnja, 14);
    expect(s).toEqual([
      { izdelano: "2026-12-01", izteka: "2026-12-15", kolicina: 5 },
      { izdelano: "2026-12-05", izteka: "2026-12-19", kolicina: 20 },
    ]);
    expect(zaOpozorilo(s, "2026-12-14", 2)).toEqual([]); // novejša serija obstaja
    expect(zaOpozorilo(s, "2026-12-16", 2)).toMatchObject([{ kolicina: 5, pretecena: true }]);
    expect(zaOpozorilo(s, "2026-12-17", 2)).toMatchObject([{ pretecena: true }, { kolicina: 20, pretecena: false }]);
    expect(serije("r|e", 0, proizvodnja, 14)).toEqual([]);
    expect(zaOpozorilo(serije("r|e", 5, proizvodnja, null), "2027-01-01", 2)).toEqual([]);
  });
});

describe("zaloga surovin", () => {
  it("štetje postavi stanje, prejem prišteje, poraba odšteje; nikoli pod 0, neznane ni", () => {
    const d = [
      { cas: 3, surovinaId: "A", sprememba: -700 },
      { cas: 1, surovinaId: "A", steto: 500 },
      { cas: 4, surovinaId: "A", sprememba: 200 },
      { cas: 2, surovinaId: "B", sprememba: -5 },
    ];
    expect([...zalogaSurovin(d, new Set(["A"]))]).toEqual([["A", 200]]);
  });
});

describe("ciljna zaloga", () => {
  const iz = (datum: string, kolicina: number) => ({ receptId: "r", embalazaKljuc: "e", kolicina, datum });
  const cilj = { receptId: "r", embalazaKljuc: "e", cilj: 100, minimum: 30, poraba: 50, zavrnjenoPovprecje: null };

  it("povprečje 4 tednov šele po 4 tednih izdaj", () => {
    expect(povprecjeIzdaj([iz("2026-12-01", 40)], "2026-12-12").size).toBe(0);
    expect(povprecjeIzdaj([iz("2026-11-01", 999), iz("2026-12-01", 40)], "2026-12-12").get("r|e")).toBe(10);
  });

  it("predlog nad 15 % razlike; zavrnjen se ne ponavlja", () => {
    expect(predlogCilja(cilj, 56)).toBeNull();
    expect(predlogCilja(cilj, 25)).toEqual({ poraba: 25, cilj: 50, minimum: 30 });
    expect(predlogCilja(cilj, 10)).toEqual({ poraba: 10, cilj: 20, minimum: 20 });
    expect(predlogCilja({ ...cilj, zavrnjenoPovprecje: 25 }, 27)).toBeNull();
    expect(predlogCilja({ ...cilj, zavrnjenoPovprecje: 25 }, 40)).not.toBeNull();
    expect(predlogCilja({ ...cilj, poraba: null }, 25)).toBeNull();
  });

  it("cilj ne sme preseči porabe v roku uporabe", () => {
    expect(najvecjiCilj(70, 5)).toBe(50);
    expect(najvecjiCilj(null, 5)).toBeNull();
    expect(najvecjiCilj(70, null)).toBeNull();
  });
});

describe("strošek izdaj po FIFO", () => {
  const serija = (cas: number, n: number, naKos: number) => ({ cas, receptId: "r", kosi: { e: n }, strosekNaKos: { e: { naKos, nepopoln: false } } });
  const narejeno = [serija(dan(1), 10, 1), serija(dan(5), 10, 2)];
  const stetje = (cas: number, kolicina: number) => ({ cas, vrstice: [{ receptId: "r", embalazaKljuc: "e", kolicina }] });

  it("najprej najstarejša serija; storno vrne isto serijo", () => {
    const s = strosekIzdaj([], narejeno, [izdaja("a", dan(6), 12), izdaja("s", dan(7), -12, "a"), izdaja("b", dan(8), 10)]);
    expect(s.get("a")).toEqual({ znesek: 14, brez: 0, nepopolno: 0 });
    expect(s.get("s")!.znesek).toBe(-14);
    expect(s.get("b")!.znesek).toBe(10);
  });

  it("poraba, ki jo pokaže obhod, zmanjša najstarejše serije", () => {
    // na polici 8 od 20: kuhinja je vzela 12, torej vso prvo serijo in 2 iz druge
    const s = strosekIzdaj([stetje(dan(6), 8)], narejeno, [izdaja("kt", dan(7), 5)]);
    expect(s.get("kt")).toEqual({ znesek: 10, brez: 0, nepopolno: 0 });
  });

  it("zaloga brez serije in serija brez posnetka sta brez stroška", () => {
    const s = strosekIzdaj([stetje(dan(1) - 1, 3)], [{ cas: dan(2), receptId: "r", kosi: { e: 5 } }], [izdaja("a", dan(3), 10)]);
    expect(s.get("a")).toEqual({ znesek: 0, brez: 10, nepopolno: 0 });
  });
});
