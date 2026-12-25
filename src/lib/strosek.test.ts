import { describe, expect, it } from "vitest";
import { preracunaj } from "./preracun";
import { izracunajDejanskiStrosek, izracunajStrosek, vrednostOdpisov } from "./strosek";
import { standardIzvedbe } from "./standard";
import { SMETANOVA_OMAKA } from "./podatki/testni-podatki";
import type { ReceptVsebina } from "./podatki/tipi";

// Preprost recept: 1000 g osnovne šarže iz 2 surovin, vrečka 1 kg in omačnica 50 g.
const recept: ReceptVsebina = {
  ...SMETANOVA_OMAKA,
  osnovnaSarzaG: 1000,
  izgubePct: 0,
  stdCasPripravaMin: 10,
  stdCasDeloMin: 40,
  stdCasPospravljanjeMin: 10,
  sestavine: [
    { kljuc: "a", surovinaId: "A", ime: "A", kolicinaG: 600 },
    { kljuc: "b", surovinaId: "B", ime: "B", kolicinaG: 400 },
  ],
  embalaza: [
    { kljuc: "vrecka", ime: "Vrečka", vsebinaG: 1000, kupec: "KT", prioriteta: 1, nalepka: true, material: [{ surovinaId: "VR", kolicina: 1 }, { surovinaId: "NA", kolicina: 1 }] },
    { kljuc: "omacnica", ime: "Omačnica", vsebinaG: 50, kupec: "Taprav", prioriteta: 2, nalepka: true, material: [{ surovinaId: "OM", kolicina: 1 }, { surovinaId: "NA", kolicina: 1 }] },
  ],
};
const imena = new Map([
  ["A", { ime: "A", enota: "g" as const }], ["B", { ime: "B", enota: "g" as const }],
  ["VR", { ime: "Vakuum vrečka", enota: "kos" as const }], ["OM", { ime: "Omačnica", enota: "kos" as const }],
  ["NA", { ime: "Nalepka", enota: "kos" as const }],
]);
const cene = new Map([["A", 0.01], ["B", 0.02], ["VR", 0.1], ["OM", 0.2], ["NA", 0.05]]); // A 10 €/kg, B 20 €/kg
const nastavitve = { urnaPostavkaEur: 12, rezijaPct: 10 };

describe("strošek izdelka", () => {
  it("1 šarža: surovine, embalaža+nalepke, delo, režija; na kg in na enoto", () => {
    // 1 šarža = 1000 g: 2 vrečki KT? ne: 1 vrečka (ostanek ne gre v omačnice, ker je ostanek zadnja embalaža = omačnica)
    const p = preracunaj(recept, { nacin: "sarze", sarze: 1, kosi: { vrecka: 1 } });
    expect(p.embalaza.map((e) => e.kosi)).toEqual([1, 0]);
    const s = izracunajStrosek({ recept, preracun: p, cene, nastavitve, imenaSurovin: imena, delovniMin: standardIzvedbe(recept, null, [], 10).osebaMin });
    expect(s.surovine).toBeCloseTo(600 * 0.01 + 400 * 0.02, 4); // 14
    expect(s.embalaza).toBeCloseTo(0.1 + 0.05, 4); // vrečka + nalepka
    expect(s.delo).toBeCloseTo((60 / 60) * 12, 4); // priprava 10 + delo 40 + čiščenje (pavšal) 10 = 60 min → 12 €
    expect(s.rezija).toBeCloseTo((14 + 0.15 + 12) * 0.1, 4);
    expect(s.skupaj).toBeCloseTo(26.15 + 2.615, 3);
    expect(s.naKg).toBeCloseTo(s.skupaj, 3); // 1 kg
    expect(s.nepopoln).toBe(false);
    const vr = s.naEnoto.find((e) => e.kljuc === "vrecka")!;
    expect(vr.materialNaKos).toBeCloseTo(0.15, 4);
    expect(vr.naKos).toBeCloseTo(s.skupaj, 3); // celotna šarža gre v 1 vrečko
  });

  it("pol šarže v omačnicah: material se množi s kosi, strošek na omačnico", () => {
    const p = preracunaj(recept, { nacin: "embalaza", kosi: { vrecka: 0, omacnica: 10 } });
    expect(p.skupajG).toBe(500);
    const s = izracunajStrosek({ recept, preracun: p, cene, nastavitve, imenaSurovin: imena, delovniMin: 0 });
    expect(s.surovine).toBeCloseTo(300 * 0.01 + 200 * 0.02, 4); // 7
    expect(s.embalaza).toBeCloseTo(10 * (0.2 + 0.05), 4); // 2,50
    const om = s.naEnoto.find((e) => e.kljuc === "omacnica")!;
    // 50 g surovin = 0,70 €, + material 0,25 €, + 10 % režije
    expect(om.naKos).toBeCloseTo((0.7 + 0.25) * 1.1, 4);
  });

  it("pavšal za embalažo: samo brez vpisanega materiala, na vrečko oziroma na kos", () => {
    const embalaza = recept.embalaza.map((e) => (e.kljuc === "omacnica" ? { ...e, material: [] } : e));
    const pavsal = { ...nastavitve, embalazaPavsalEur: 0.3 };
    const strosek = (r: ReceptVsebina, n: typeof nastavitve) =>
      izracunajStrosek({ recept: r, preracun: preracunaj(r, { nacin: "embalaza", kosi: { vrecka: 1, omacnica: 20 } }), cene, nastavitve: n, imenaSurovin: imena, delovniMin: 0 });
    const poKosu = { ...recept, embalaza };
    const poVrecki = { ...recept, embalaza: embalaza.map((e) => (e.kljuc === "omacnica" ? { ...e, kosov: 10, vSkatli: 100 } : e)) };
    // vrečka ima material (0,15 €), omačnica pavšal
    expect(strosek(poKosu, pavsal).embalaza).toBeCloseTo(0.15 + 20 * 0.3, 4);
    expect(strosek(poVrecki, pavsal).embalaza).toBeCloseTo(0.15 + 2 * 0.3, 4);
    expect(strosek(poVrecki, pavsal).naEnoto.find((e) => e.kljuc === "omacnica")!.materialNaKos).toBeCloseTo(0.03, 4);
    expect(strosek(poKosu, nastavitve).embalaza).toBeCloseTo(0.15, 4); // pavšal ni vpisan: kot doslej
    expect(strosek(poKosu, pavsal).nepopoln).toBe(false);
  });

  it("manjkajoča cena ne šteje kot 0 € tiho: strošek je nepopoln s seznamom", () => {
    const p = preracunaj(recept, { nacin: "sarze", sarze: 1, kosi: { vrecka: 1 } });
    const brez = new Map(cene);
    brez.delete("NA");
    brez.delete("B");
    const s = izracunajStrosek({ recept, preracun: p, cene: brez, nastavitve, imenaSurovin: imena, delovniMin: 0 });
    expect(s.nepopoln).toBe(true);
    expect(s.manjka.sort()).toEqual(["B", "Nalepka"]);
  });

  it("manjkajoča količina sestavine ni 0 €: strošek je nepopoln", () => {
    const r = { ...recept, sestavine: [recept.sestavine[0], { ...recept.sestavine[1], kolicinaG: 0 }] };
    const p = preracunaj(r, { nacin: "sarze", sarze: 1, kosi: { vrecka: 1 } });
    const s = izracunajStrosek({ recept: r, preracun: p, cene, nastavitve, imenaSurovin: imena, delovniMin: 0 });
    expect(s.nepopoln).toBe(true);
    expect(s.manjka).toEqual(["B"]);
  });

  it("odpis se prišteje, brez režije; ničelne nastavitve = brez dela in režije", () => {
    const p = preracunaj(recept, { nacin: "sarze", sarze: 1, kosi: { vrecka: 1 } });
    const s = izracunajStrosek({ recept, preracun: p, cene, nastavitve: { urnaPostavkaEur: 0, rezijaPct: 0 }, imenaSurovin: imena, delovniMin: 60, odpisEur: 2 });
    expect(s.delo).toBe(0);
    expect(s.rezija).toBe(0);
    expect(s.odpis).toBe(2);
    expect(s.skupaj).toBeCloseTo(14 + 0.15 + 2, 4);
  });
});

describe("dejanski strošek", () => {
  it("embalaža po dejanskih kosih, delo po dejanskem času, na kg po dejanskem izplenu", () => {
    const p = preracunaj(recept, { nacin: "sarze", sarze: 1, kosi: { vrecka: 1 } });
    const d = izracunajDejanskiStrosek({
      recept, preracun: p, izplenKosi: { vrecka: 1, omacnica: 0 }, izplenG: 900, delovniMin: 30,
      odpisi: [], cene, nastavitve, imenaSurovin: imena,
    });
    expect(d.surovine).toBeCloseTo(14, 4); // porabljeno po naročilu
    expect(d.delo).toBeCloseTo(6, 4); // 30 min × 12 €/h
    expect(d.skupajG).toBe(900);
    expect(d.naKg).toBeCloseTo(d.skupaj / 0.9, 3); // slabši izplen = dražji kg
    expect(d.nepopoln).toBe(false);
  });
  it("ovrednoti odpis surovine in izdelka, ostalo je neovrednoteno", () => {
    const o = vrednostOdpisov(
      [
        { ime: "a", kolicina: 100, enota: "g" }, // surovina A: 0,01 €/g
        { ime: "Moj izdelek", kolicina: 50, enota: "g" },
        { ime: "Nalepka", kolicina: 10, enota: "kos" },
        { ime: "Nalepka", kolicina: 10, enota: "g" }, // napačna enota
        { ime: "Nekaj", kolicina: 1, enota: "kos" },
      ],
      imena, cene, "moj izdelek", 0.02,
    );
    expect(o.eur).toBeCloseTo(100 * 0.01 + 50 * 0.02 + 10 * 0.05, 6);
    expect(o.neovrednoteni).toEqual(["Nalepka (10 g)", "Nekaj (1 kos)"]);
  });
});
