import { describe, expect, it } from "vitest";
import { besediloNarocila, besediloSeznamaNarocila, izpisKolicine, kanonicniPlan, narociloSurovin, potrebneSurovine } from "./seznam-surovin";
import type { ReceptVsebina } from "./podatki/tipi";

// Recept: 1 šarža = 1000 g; sestavina A 600 g, sestavina B (brez povezave) 400 g; embalaža 100 g z 1 nalepko (kos).
const recept = {
  osnovnaSarzaG: 1000,
  izgubePct: 0,
  sestavine: [
    { kljuc: "a", surovinaId: "A", ime: "Smetana", kolicinaG: 600 },
    { kljuc: "b", surovinaId: null, ime: "Sol", kolicinaG: 400 },
  ],
  embalaza: [{ kljuc: "e", ime: "Lonček", kupec: "X", vsebinaG: 100, prioriteta: 1, nalepka: false, material: [{ surovinaId: "N", kolicina: 1 }] }],
} as unknown as ReceptVsebina;
const recepti = new Map([["R", recept]]);
const surovine = new Map([
  ["A", { ime: "Smetana", enota: "g" as const }],
  ["N", { ime: "Nalepka", enota: "kos" as const }],
]);
const n = (id: string, narocilo: unknown, receptId: string | null = "R") =>
  ({ id, datum: "2026-12-07", receptId, ime: `naloga ${id}`, narocilo }) as never;

describe("seznam surovin", () => {
  it("sešteje surovine po nalogah, vključno z materialom pri embalaži", () => {
    const r = potrebneSurovine([n("1", { nacin: "sarze", sarze: 2, kosi: {} }), n("2", { nacin: "sarze", sarze: 1, kosi: {} })], recepti, surovine);
    const po = Object.fromEntries(r.potrebno.map((v) => [v.ime, v]));
    expect(po["Smetana"].kolicina).toBe(1800); // 3 šarže × 600 g
    expect(po["Sol"]).toMatchObject({ kolicina: 1200, surovinaId: null }); // brez povezave: po imenu
    expect(po["Nalepka"]).toMatchObject({ enota: "kos", kolicina: 30 }); // 3000 g / 100 g
    expect(r.brezKolicine).toEqual([]);
  });

  it("naloge brez količine ali recepta so posebej navedene in ne štejejo", () => {
    const r = potrebneSurovine([n("1", null), n("2", { nacin: "sarze", sarze: 1, kosi: {} }, null)], recepti, surovine);
    expect(r.potrebno).toEqual([]);
    expect(r.brezKolicine).toEqual(["naloga 1"]);
    expect(r.brezRecepta).toEqual(["naloga 2"]);
  });

  it("sestavina brez količine je navedena z receptom, tudi v besedilu naročila", () => {
    const brez = { ...recept, sestavine: [recept.sestavine[0], { ...recept.sestavine[1], kolicinaG: 0 }] };
    const r = potrebneSurovine([n("1", { nacin: "sarze", sarze: 1, kosi: {} })], new Map([["R", brez]]), surovine);
    expect(r.sestavineBrezKolicine).toEqual(["Sol (naloga 1)"]);
    expect(besediloNarocila([], "Naročilo", r.sestavineBrezKolicine)).toContain("Brez količine (nepopolno): Sol (naloga 1)");
  });

  it("naročilo = potrebno − zaloga, navzgor na pakiranje", () => {
    const pot = [
      { kljuc: "A", surovinaId: "A", ime: "Smetana", enota: "g" as const, kolicina: 1800 },
      { kljuc: "N", surovinaId: "N", ime: "Nalepka", enota: "kos" as const, kolicina: 30 },
      { kljuc: "ime:sol", surovinaId: null, ime: "Sol", enota: "g" as const, kolicina: 1200 },
    ];
    const v = narociloSurovin(pot, { A: 500, N: 100 }, new Map([["A", 500], ["N", 100]]));
    expect(v[0]).toMatchObject({ zaloga: 500, manjka: 1300, pakiranj: 3, naroci: 1500 }); // 1300 -> 3 × 500
    expect(v[1]).toMatchObject({ manjka: 0, pakiranj: 0, naroci: 0 }); // zaloga zadošča
    expect(v[2]).toMatchObject({ manjka: 1200, pakiranje: null, pakiranj: null, naroci: 1200 }); // brez pakiranja: brez zaokroževanja
    const celo = narociloSurovin([pot[0]], { A: 800 }, new Map([["A", 500]]));
    expect(celo[0]).toMatchObject({ manjka: 1000, pakiranj: 2, naroci: 1000 }); // natanko 2 pakiranji, ne 3
  });

  it("besedilo za deljenje vsebuje samo to, kar je treba naročiti", () => {
    const v = narociloSurovin(
      [
        { kljuc: "A", surovinaId: "A", ime: "Smetana", enota: "g", kolicina: 1800 },
        { kljuc: "N", surovinaId: "N", ime: "Nalepka", enota: "kos", kolicina: 30 },
      ],
      { N: 100 },
      new Map([["A", 500]]),
    );
    expect(besediloNarocila(v, "Naročilo")).toBe("Naročilo\n- Smetana: 2 kg (4 × 500 g)");
    expect(izpisKolicine(1500, "g")).toBe("1,5 kg");
    expect(izpisKolicine(250, "g")).toBe("250 g");
  });

  it("seznam za naročilo pokaže celotno količino Potrebno, tudi ko je del zaloge", () => {
    const pot = [{ kljuc: "A", surovinaId: "A", ime: "Smetana", enota: "g" as const, kolicina: 1800 }];
    const v = narociloSurovin(pot, {}, new Map([["A", 500]]));
    expect(besediloSeznamaNarocila(v, "Naročilo")).toBe("Naročilo\n- Smetana: 1,8 kg (4 × 500 g)");
    const delna = narociloSurovin(pot, { A: 500 }, new Map([["A", 500]]));
    expect(besediloSeznamaNarocila(delna, "Naročilo")).toContain("- Smetana: 1,8 kg");
  });

  it("odtis plana se spremeni ob drugi količini, datumu ali verziji recepta", () => {
    const osnova = { id: "1", datum: "2026-12-07", receptId: "R", ime: "x", narocilo: { nacin: "sarze" as const, sarze: 1, kosi: {} }, verzija: 1 };
    const a = kanonicniPlan([osnova]);
    expect(kanonicniPlan([osnova])).toBe(a);
    expect(kanonicniPlan([{ ...osnova, narocilo: { nacin: "sarze", sarze: 2, kosi: {} } }])).not.toBe(a);
    expect(kanonicniPlan([{ ...osnova, datum: "2026-12-08" }])).not.toBe(a);
    expect(kanonicniPlan([{ ...osnova, verzija: 2 }])).not.toBe(a);
    expect(kanonicniPlan([])).not.toBe(a);
  });
});
