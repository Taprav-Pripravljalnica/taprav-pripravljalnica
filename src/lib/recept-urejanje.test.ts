import { describe, expect, it } from "vitest";
import { SMETANOVA_OMAKA, TESTNE_SUROVINE } from "./podatki/testni-podatki";
import type { Surovina } from "./podatki/tipi";
import { embalazaKoraka, preracunaj, privzetoNarocilo, sestavineKoraka } from "./preracun";
import { NapakaRecepta, kljucIzImena, preveriRecept, razlikeVerzij } from "./recept-urejanje";

const surovine: Surovina[] = TESTNE_SUROVINE.map((s, i) => ({ ...s, id: `s${i}`, aktivna: true, vrsta: "surovina" as const, pakiranje: null }));
const recept = {
  ...SMETANOVA_OMAKA,
  sestavine: SMETANOVA_OMAKA.sestavine.map((s) => ({ ...s, surovinaId: surovine.find((x) => x.ime === s.ime)!.id })),
};
const napake = (v: unknown) => {
  try {
    preveriRecept(v, surovine);
    return [];
  } catch (e) {
    return (e as NapakaRecepta).napake;
  }
};

describe("ključi spremenljivk", () => {
  it("iz imena naredi ključ brez šumnikov in brez podvajanja", () => {
    expect(kljucIzImena("Česen v prahu")).toBe("cesen_v_prahu");
    expect(kljucIzImena("Grški jogurt 10%")).toBe("grski_jogurt_10");
    expect(kljucIzImena("Sol", ["sol"])).toBe("sol_2");
    expect(kljucIzImena("50 g omačnica")).toBe("x_50_g_omacnica");
    expect(kljucIzImena("50 g omačnica", ["x_50_g_omacnica"])).toBe("x_50_g_omacnica_2");
  });
});

describe("količina sestavine", () => {
  const s0 = (kolicinaG: unknown) => ({ ...recept, sestavine: recept.sestavine.map((x, i) => (i === 0 ? { ...x, kolicinaG } : x)) });
  it("0 (prazno polje) se shrani, neveljaven ali negativen vnos je napaka", () => {
    expect(napake(s0(0))).toEqual([]);
    expect(preveriRecept(s0(0), surovine).sestavine[0].kolicinaG).toBe(0);
    for (const slab of [NaN, null, "12a"]) expect(napake(s0(slab)).join(" ")).toMatch(/mora biti število/);
    expect(napake(s0(-5)).join(" ")).toMatch(/mora biti število/);
  });
});

describe("material pri embalaži", () => {
  const sVrecko = (material: unknown) => ({
    ...recept,
    embalaza: recept.embalaza.map((e, i) => (i === 0 ? { ...e, material } : e)),
  });
  it("veljaven material gre skozi, neznana surovina, ničelna količina in dvojnik so napake", () => {
    const id = surovine[0].id;
    expect(napake(sVrecko([{ surovinaId: id, kolicina: 1 }]))).toEqual([]);
    expect(preveriRecept(sVrecko([{ surovinaId: id, kolicina: 2.5 }]), surovine).embalaza[0].material).toEqual([{ surovinaId: id, kolicina: 2.5 }]);
    expect(napake(sVrecko([{ surovinaId: "ni", kolicina: 1 }])).join(" ")).toMatch(/izberi surovino/);
    expect(napake(sVrecko([{ surovinaId: id, kolicina: 0 }])).join(" ")).toMatch(/večja od 0/);
    expect(napake(sVrecko([{ surovinaId: id, kolicina: 1 }, { surovinaId: id, kolicina: 1 }])).join(" ")).toMatch(/dvakrat/);
  });
});

describe("sestavine koraka (izvedba)", () => {
  it("razdeli po korakih; sestavina brez ali z neznanim korakom je pred začetkom", () => {
    const r = {
      ...recept,
      koraki: recept.koraki.map((k, i) => ({ ...k, kljuc: `k${i}` })),
      sestavine: recept.sestavine.map((s, i) => ({ ...s, korakKljuc: i === 0 ? "k1" : i === 1 ? "izbrisan" : undefined })),
    };
    const p = preracunaj(r, privzetoNarocilo(r));
    expect(sestavineKoraka(r, p, "k1").map((x) => x.kljuc)).toEqual([r.sestavine[0].kljuc]);
    expect(sestavineKoraka(r, p, null).map((x) => x.kljuc)).toEqual(r.sestavine.slice(1).map((s) => s.kljuc));
  });
});

describe("sestavina po korakih", () => {
  const sKorakom = (korakKljuc: string) => ({
    ...recept,
    koraki: recept.koraki.map((k, i) => ({ ...k, kljuc: `k${i}` })),
    sestavine: recept.sestavine.map((s, i) => (i === 0 ? { ...s, korakKljuc } : s)),
  });
  it("veljaven korak se obdrži, neznan tiho izpade (pred začetkom)", () => {
    expect(preveriRecept(sKorakom("k1"), surovine).sestavine[0].korakKljuc).toBe("k1");
    expect(preveriRecept(sKorakom("ni_koraka"), surovine).sestavine[0]).not.toHaveProperty("korakKljuc");
  });
});

describe("embalaža po korakih", () => {
  const sKorakom = (korakKljuc: string) => ({
    ...recept,
    koraki: recept.koraki.map((k, i) => ({ ...k, kljuc: `k${i}` })),
    embalaza: recept.embalaza.map((e, i) => (i === 0 ? { ...e, korakKljuc } : e)),
  });
  it("veljaven korak se obdrži, neznan tiho izpade; embalaža koraka se loči od priprave", () => {
    const r = preveriRecept(sKorakom("k1"), surovine);
    expect(r.embalaza[0].korakKljuc).toBe("k1");
    expect(preveriRecept(sKorakom("ni_koraka"), surovine).embalaza[0]).not.toHaveProperty("korakKljuc");
    const p = preracunaj(r, privzetoNarocilo(r));
    expect(embalazaKoraka(r, p, "k1").map((e) => e.kljuc)).toEqual([r.embalaza[0].kljuc]);
    expect(embalazaKoraka(r, p, null).map((e) => e.kljuc)).toEqual(r.embalaza.slice(1).map((e) => e.kljuc));
  });
});

describe("preverjanje recepta", () => {
  it("testni recept je veljaven, osnovna šarža = vsota sestavin", () => {
    const r = preveriRecept({ ...recept, osnovnaSarzaG: 1 }, surovine);
    expect(r.osnovnaSarzaG).toBe(17220);
    expect(r.embalaza.map((e) => e.prioriteta)).toEqual([1, 2]);
    expect(r.sestavine[0].ime).toBe("Kisla smetana");
  });

  it("ime sestavine vzame iz šifranta surovin", () => {
    const r = preveriRecept(
      { ...recept, sestavine: [{ ...recept.sestavine[0], ime: "karkoli" }, ...recept.sestavine.slice(1)] },
      surovine,
    );
    expect(r.sestavine[0].ime).toBe("Kisla smetana");
  });

  it("najde vse napake naenkrat", () => {
    const n = napake({
      ...recept,
      ime: "",
      sestavine: [{ kljuc: "sol", surovinaId: "ne-obstaja", kolicinaG: 0 }, { kljuc: "sol", surovinaId: "s7", kolicinaG: 5 }],
      koraki: [
        { faza: "delo", besedilo: "Dodaj {sol} in {kisla_smetana}.", pogoj: "st_vrecka_kt >> 0", kkt: [] },
        { faza: "delo", besedilo: "Pogoj z neznano", pogoj: "st_kozarcev > 0", videoUrl: "www.x.si", kkt: [] },
      ],
    });
    expect(n).toEqual([
      "Vpiši ime recepta.",
      "Sestavina 1: izberi surovino s seznama.",
      "Spremenljivka »sol« je uporabljena dvakrat.",
      "Korak 1: neznana spremenljivka {kisla_smetana}.",
      "Korak 1: pogoj »st_vrecka_kt >> 0« ni razumljiv (primer: st_vrecka_kt > 0).",
      "Korak 2: pogoj uporablja neznano spremenljivko »st_kozarcev«.",
      "Korak 2: povezava mora začeti s https://",
    ]);
  });

  it("kosov v vrečki in v škatli: prazno je v redu, sicer celo število; škatla je večkratnik vrečke", () => {
    const z = (e: Record<string, unknown>) =>
      napake({ ...recept, embalaza: [{ ...SMETANOVA_OMAKA.embalaza[0], ...e }] }).filter((x) => x.startsWith("Embalaža"));
    const ime = SMETANOVA_OMAKA.embalaza[0].ime;
    expect(z({ kosov: "", vSkatli: null })).toEqual([]);
    expect(z({ kosov: "9", vSkatli: 18 })).toEqual([]);
    expect(z({ kosov: 9, vSkatli: 8 })).toEqual([`Embalaža ${ime}: kosov v škatli (8) mora biti večkratnik kosov v vrečki (9).`]);
    expect(z({ kosov: 0 })).toEqual([`Embalaža ${ime}: kosov v vrečki mora biti celo število.`]);
    expect(z({ kosov: -1 })).toHaveLength(1);
    expect(z({ vSkatli: 2.5 })).toEqual([`Embalaža ${ime}: kosov v škatli mora biti celo število.`]);
    expect(z({ vSkatli: "2,5" })).toHaveLength(1);
    expect(preveriRecept({ ...recept, embalaza: recept.embalaza.map((e, i) => (i === 0 ? { ...e, kosov: "9", vSkatli: 18 } : e)) }, surovine).embalaza[0]).toMatchObject({ kosov: 9, vSkatli: 18 });
  });

  it("brez sestavin in korakov ne gre", () => {
    expect(napake({ ime: "Prazno" })).toEqual(["Dodaj vsaj eno sestavino.", "Dodaj vsaj en korak."]);
  });

  it("embalaža rabi vsebino in kupca; brez imena se imenuje po vsebini", () => {
    expect(
      napake({ ...recept, embalaza: [{ kljuc: "omacnica", ime: "", vsebinaG: 0, kupec: "" }] }).filter((x) =>
        x.startsWith("Embalaža"),
      ),
    ).toEqual(["Embalaža 1: vsebina mora biti večja od 0 g.", "Embalaža 1: vpiši kupca (npr. Taprav, KT)."]);
    const brezImena = { ...recept, embalaza: recept.embalaza.map((e, i) => (i === 0 ? { ...e, ime: " ", vsebinaG: 62.5 } : e)) };
    expect(preveriRecept(brezImena, surovine).embalaza[0].ime).toBe("62,5 g");
  });
});

describe("razlike med verzijami", () => {
  it("opiše spremembe razumljivo", () => {
    const nova = {
      ...recept,
      stdCasDeloMin: 30,
      sestavine: [
        { ...recept.sestavine[0], kolicinaG: 9000 },
        ...recept.sestavine.slice(1, 8),
        { kljuc: "limona", surovinaId: "x", ime: "Limonin sok", kolicinaG: 50 },
      ],
      pripomocki: [...recept.pripomocki, "Strgalo"],
      koraki: [...recept.koraki.slice(0, 5), { ...recept.koraki[5], besedilo: "Počisti vse." }],
    };
    expect(razlikeVerzij(recept, nova)).toEqual([
      "Standardni čas dela (min): 28 → 30",
      "Sestavina Kisla smetana: 10000 g → 9000 g",
      "Dodana sestavina: Limonin sok 50 g",
      "Odstranjena sestavina: Poper",
      "Pripomočki – dodano: Strgalo",
      "Spremenjen korak 6",
    ]);
    expect(razlikeVerzij(null, recept)).toEqual(["Nov recept."]);
    expect(razlikeVerzij(recept, recept)).toEqual(["Brez vsebinskih sprememb."]);
  });

  it("opazi premik sestavine in embalaže na drug korak", () => {
    const k = recept.koraki.map((x, i) => ({ ...x, kljuc: `k${i}` }));
    const e = { kljuc: "v", ime: "Vrečka", vsebinaG: 100, kupec: "KT", prioriteta: 1, nalepka: false };
    const stara = { ...recept, koraki: k, sestavine: [{ ...recept.sestavine[0], korakKljuc: "k1" }], embalaza: [{ ...e, korakKljuc: "k1" }] };
    const nova = { ...stara, sestavine: [{ ...stara.sestavine[0], korakKljuc: "k2" }], embalaza: [{ ...e, korakKljuc: "k2" }] };
    expect(razlikeVerzij(stara, nova)).toEqual([
      `Sestavina ${stara.sestavine[0].ime}: vzame se pri: korak 2 → korak 3`,
      "Embalaža – dodano: Vrečka 100 g (KT), pri koraku 3",
      "Embalaža – odstranjeno: Vrečka 100 g (KT), pri koraku 2",
    ]);
    expect(razlikeVerzij(nova, { ...nova, sestavine: [{ ...nova.sestavine[0], korakKljuc: null }] })).toEqual([
      `Sestavina ${stara.sestavine[0].ime}: vzame se pri: korak 3 → pred začetkom`,
    ]);
  });
});
