import { describe, expect, it } from "vitest";
import { SMETANOVA_OMAKA as R } from "./podatki/testni-podatki";
import { besediloKoraka, preracunaj } from "./preracun";
import { dopolniPrevod, manjkajociNizi, preveriPrevod, prenesiPrevode, prevediRecept, varenPrevod } from "./prevod-recepta";

const r = { ...R, sestavine: R.sestavine.map((s, i) => ({ ...s, surovinaId: `s${i}` })) };
const surovine = new Map([["s0", { en: "sour cream" }], ["s1", { en: "mayonnaise" }]]);

describe("prevod recepta", () => {
  const prevod = preveriPrevod(r, {
    ime: "Herb sour cream sauce",
    pripomocki: ["Large bowl", "", "Filler"],
    koraki: [{}, { besedilo: "Mix with a whisk.", kkt: ["Smooth, no lumps", ""] }, { besedilo: "Fill {st_vrecka_kt} bags of 1 kg for KT." }],
  });

  it("očisti prevod in ne najde napak", () => {
    expect(prevod.napake).toEqual([]);
    expect(prevod.prevod.pripomocki).toEqual(["Large bowl", "", "Filler", "", ""]);
  });

  it("prikaže prevod, manjkajoče ostane slovensko, količine ostanejo", () => {
    const en = prevediRecept({ ...r, prevodi: { en: prevod.prevod } }, "en", surovine);
    expect(en.ime).toBe("Herb sour cream sauce");
    expect(en.pripomocki).toEqual(["Large bowl", "Metlica", "Filler", "Tehtnica", "Vakuumirka"]);
    expect(en.koraki[0].besedilo).toBe(R.koraki[0].besedilo); // ni prevoda -> slovensko
    expect(en.koraki[1].kkt).toEqual(["Smooth, no lumps", "Okus OK"]);
    expect(en.sestavine.slice(0, 3).map((s) => s.ime)).toEqual(["sour cream", "mayonnaise", "Grški jogurt"]);
    expect(en.sestavine[0].kolicinaG).toBe(10000);

    const p = preracunaj(en, { nacin: "sarze", sarze: 1, kosi: { vrecka_kt: 5 } });
    expect(besediloKoraka(en.koraki[2].besedilo, en, p).map((d) => d.vsebina).join("")).toBe("Fill 5 bags of 1 kg for KT.");
    expect(besediloKoraka(en.koraki[0].besedilo, en, p).map((d) => d.vsebina).join("")).toContain("10.000 g sour cream");

    expect(prevediRecept({ ...r, prevodi: { en: prevod.prevod } }, "sl", surovine)).toEqual({ ...r, prevodi: { en: prevod.prevod } });
  });

  it("opozori, če prevedeni korak izgubi ali doda spremenljivko", () => {
    const { napake } = preveriPrevod(r, {
      koraki: [{ besedilo: "Weigh {kisla_smetana} and {majoneza}." }, {}, { besedilo: "Fill {st_vreck} bags." }],
    });
    expect(napake).toEqual([
      "Korak 1: manjka {cesen}, {drobnjak}, {grski_jogurt}, {koper}, {persilj}, {poper}, {sol}.",
      "Korak 3: manjka {st_vrecka_kt}; odveč {st_vreck}.",
    ]);
  });
});

describe("samodejni prevod", () => {
  it("varenPrevod: spremenljivke in številke morajo ostati enake", () => {
    expect(varenPrevod("Stehtaj {sol}.", "Weigh {sol}.")).toBe(true);
    expect(varenPrevod("Stehtaj {sol}.", "Weigh {salt}.")).toBe(false);
    expect(varenPrevod("Peci 20 min pri 180 °C.", "Bake at 180 °C for 20 min.")).toBe(true);
    expect(varenPrevod("Peci 20 min.", "Bake for 30 min.")).toBe(false);
    expect(varenPrevod("Dodaj 1,5 kg.", "Add 1.5 kg.")).toBe(true);
    expect(varenPrevod("Dodaj.", "  ")).toBe(false);
  });

  it("manjkajociNizi in dopolniPrevod: zapolni samo prazno, ročni popravek ostane", () => {
    const sKorakom = { ...r, prevodi: { en: { ime: "Moje ime" } } };
    const nizi = manjkajociNizi(sKorakom, "en");
    expect(nizi).not.toContain(r.ime);
    expect(nizi).toContain(r.koraki[1].besedilo);
    const slovar = new Map([[r.ime, "Tuje ime"], [r.koraki[1].besedilo, "Mix."], [r.koraki[2].besedilo, "Napačno {x}"]]);
    const p = dopolniPrevod(sKorakom, "en", slovar);
    expect(p.ime).toBe("Moje ime");
    expect(p.koraki?.[1].besedilo).toBe("Mix.");
    expect(p.koraki?.[2].besedilo).toBe(""); // nevaren prevod se ne vpiše
  });

  it("dolg opis pripomočka (pakiranje) se ne zavrže in ne odreže", () => {
    const dolg = "Pakiranje: ".padEnd(250, "a");
    const en = "Packing: ".padEnd(250, "a");
    const recept = { ...r, pripomocki: [dolg] };
    expect(dopolniPrevod(recept, "en", new Map([[dolg, en]])).pripomocki).toEqual([en]);
    expect(preveriPrevod(recept, { pripomocki: [en] }).prevod.pripomocki).toEqual([en]);
  });

  it("prenesiPrevode: po besedilu, ne po vrstnem redu; spremenjeno ostane prazno", () => {
    const stari = { ...r, prevodi: { en: { koraki: [{ besedilo: "A" }, { besedilo: "B" }, { besedilo: "C" }] } } };
    const novi = { ...r, koraki: [r.koraki[2], { ...r.koraki[0], besedilo: "Spremenjeno {sol}" }, r.koraki[1]] };
    const p = prenesiPrevode(stari, novi).en!;
    expect(p.koraki?.map((k) => k.besedilo)).toEqual(["C", "", "B"]);
  });
});
