import { describe, expect, it } from "vitest";
import { izracunajPromet, kljucObdobja, type Izdano, type Narejeno } from "./promet";
import type { CenikVnos } from "./podatki/tipi";

const cena = (kupecId: string, cenaEur: number, veljaOd: string): CenikVnos => ({
  id: `${kupecId}${veljaOd}`, kupecId, receptId: "R", embalazaKljuc: "om", cenaEur, veljaOd, kajCe: false, vnesel: null, vneseno: veljaOd,
});
let zap = 0;
const iz = (datum: string, kupecId: string, kolicina: number, embalazaKljuc = "om"): Izdano => ({ id: String(++zap), datum, kupecId, receptId: "R", embalazaKljuc, kolicina });

describe("promet", () => {
  it("ključi obdobij", () => {
    expect(kljucObdobja("2026-12-10", "teden")).toBe("2026-12-07"); // četrtek -> ponedeljek
    expect(kljucObdobja("2026-12-10", "mesec")).toBe("2026-12");
    expect(kljucObdobja("2026-12-10", "leto")).toBe("2026");
  });

  const cenik = [cena("A", 3, "2026-12-09"), cena("A", 2, "2026-12-01")]; // najnovejši najprej
  // vsaka enota stane 1 €
  const poEnoti = (izdaje: Izdano[]) => new Map(izdaje.map((i) => [i.id, { znesek: i.kolicina, brez: 0, nepopolno: 0 }]));
  const narejeno: Narejeno[] = [
    { datum: "2026-12-08", receptId: "R", kosi: { om: 100, vr: 2 }, g: 17000 },
    { datum: "2026-12-16", receptId: "R", kosi: { om: 50 }, g: null },
  ];
  const ime = (r: string, e: string) => `${r}/${e}`;

  it("prihodek po ceni na dan izdaje, marža, storno, izdaje brez cene niso tiho 0", () => {
    const izdaje = [
      iz("2026-12-05", "A", 10), // cena 2 -> 20, marža 10
      iz("2026-12-10", "A", 10), // cena 3 -> 30, marža 20
      iz("2026-12-10", "A", -10), // storno: -30, marža -20
      iz("2026-12-11", "B", 5), // B nima cenika
      iz("2026-12-11", "A", 4, "vr"), // ni cene za vr
    ];
    const p = izracunajPromet(narejeno, izdaje, cenik, poEnoti(izdaje), "mesec", "promet", ime, (k) => k);
    expect(p.skupaj).toMatchObject({ izdano: 19, prihodek: 20, marza: 10, brezCene: 9, brezStroska: 0, narejenoKg: 17 });
    expect(p.poObdobju).toEqual([expect.objectContaining({ obdobje: "2026-12", izdano: 19, narejenoKg: 17 })]);
    const a = p.poKupcu.find((k) => k.kupecId === "A")!;
    expect(a).toMatchObject({ izdano: 14, prihodek: 20, marza: 10, brezCene: 4 });
    expect(p.poKupcu[0].kupecId).toBe("A"); // razvrščeno po prometu
    const om = p.poIzdelku.find((x) => x.embalazaKljuc === "om")!;
    expect(om).toMatchObject({ narejeno: 150, izdano: 15, prihodek: 20 });
    expect(p.poIzdelku.find((x) => x.embalazaKljuc === "vr")).toMatchObject({ narejeno: 2, izdano: 4, brezCene: 4 });
  });

  it("po tednih in razvrstitev po imenu", () => {
    const izdaje = [iz("2026-12-10", "A", 1), iz("2026-12-17", "A", 1)];
    const p = izracunajPromet(narejeno, izdaje, cenik, poEnoti(izdaje), "teden", "ime", ime, (k) => k);
    expect(p.poObdobju.map((o) => o.obdobje)).toEqual(["2026-12-07", "2026-12-14"]);
    expect(p.poIzdelku.map((x) => x.embalazaKljuc)).toEqual(["om", "vr"]);
  });

  it("del izdaje brez stroška: marža samo za znani del, nepopoln strošek je označen", () => {
    const i = iz("2026-12-10", "A", 10); // cena 3
    const p = izracunajPromet([], [i], cenik, new Map([[i.id, { znesek: 6, brez: 4, nepopolno: 2 }]]), "leto", "promet", ime, (k) => k);
    expect(p.skupaj).toMatchObject({ prihodek: 30, marza: 12, brezStroska: 4, nepopolno: 2 });
  });

  it("izdelek brez znanega stroška: prihodek se šteje, marža ne", () => {
    const p = izracunajPromet([], [iz("2026-12-10", "A", 2)], cenik, new Map(), "leto", "promet", ime, (k) => k);
    expect(p.skupaj).toMatchObject({ prihodek: 6, marza: 0, brezStroska: 2, brezCene: 0 });
  });
});
