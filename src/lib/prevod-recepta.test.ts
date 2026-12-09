import { describe, expect, it } from "vitest";
import { SMETANOVA_OMAKA as R } from "./podatki/testni-podatki";
import { besediloKoraka, preracunaj } from "./preracun";
import { preveriPrevod, prevediRecept } from "./prevod-recepta";

const r = { ...R, sestavine: R.sestavine.map((s, i) => ({ ...s, surovinaId: `s${i}` })) };
const surovine = new Map([["s0", { en: "sour cream" }], ["s1", { en: "mayonnaise", hi: "मेयोनेज़" }]]);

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
    expect(prevediRecept(r, "hi", surovine).sestavine[1].ime).toBe("मेयोनेज़");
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
