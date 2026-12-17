import { describe, expect, it } from "vitest";
import { kljucArtikla, pripraviProdajo, razclenjenArtikel } from "./prodaja";

const G = "mesec;artikel;enota;kolicina;vrednost_brez_ddv\r\n";

describe("uvoz prodaje", () => {
  it("kanal in stranka po predponi", () => {
    expect(razclenjenArtikel("PR ameriška solata")).toEqual({ artikel: "ameriška solata", kanal: "b2b", stranka: "KT" });
    expect(razclenjenArtikel("MP lonček")).toMatchObject({ kanal: "b2b", stranka: "MP" });
    expect(razclenjenArtikel("CT hrana")).toMatchObject({ stranka: "CT" });
    expect(razclenjenArtikel("KT Šarf")).toEqual({ artikel: "KT Šarf", kanal: "direktno", stranka: null });
  });
  it("ključ združi različice", () => {
    const k = kljucArtikla("BBQ bacon");
    for (const a of ["BBQ bacon meni", "BBQ bacon - DODATEK", "PR BBQ bacon", "bbq Bacon - MENJAVA"]) expect(kljucArtikla(a)).toBe(k);
    expect(kljucArtikla("Menjava ameriška solata")).toBe(kljucArtikla("Ameriška solata"));
    expect(kljucArtikla("100% slovenska govedina - DOD")).toBe(kljucArtikla("100% slovenska govedina - DODATEK"));
  });
  it("združi dvojnike, odšteje storno, izpusti 0 € in napačne vrstice", () => {
    const r = pripraviProdajo(
      "\uFEFF" + G +
        "2026-07;BBQ bacon;x;208;1880,55\r\n2026-07;BBQ bacon;x;1016;9156,89\r\n" +
        "2026-07;Burger meso;kos;-256;-320,51\r\n2026-07;Burger meso;kos;256;320,51\r\n" +
        "2026-07;Malica;x;5;0,00\r\n2026-07;PR hrana;x;37,1;100,14\r\n2026-13;Slab;x;1;1\r\n",
    );
    expect(r.napake).toHaveLength(1);
    expect(r.vrstice.map((v) => [v.artikel, v.kolicina, v.vrednost, v.kanal])).toEqual([
      ["BBQ bacon", 1224, 11037.44, "direktno"],
      ["hrana", 37.1, 100.14, "b2b"],
    ]);
    expect(r.izpuscenihNicelnih).toBe(2);
    expect(r.stornoVrstic).toBe(1);
    expect(r.meseci).toEqual([{ mesec: "2026-07", vrstic: 2, vrednost: 11137.58, direktno: 11037.44, b2b: 100.14 }]);
  });
  it("zavrne napačno glavo", () => {
    expect(pripraviProdajo("a;b\r\n1;2").napake[0]).toMatch(/Prva vrstica/);
  });
});
