import { describe, expect, it } from "vitest";
import { serije, zaOpozorilo, zalogaIzdelkov, zalogaSurovin, type IzdajaZaZalogo } from "./zaloga";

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
