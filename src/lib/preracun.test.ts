import { describe, expect, it } from "vitest";
import { SMETANOVA_OMAKA as R } from "./podatki/testni-podatki";
import { besediloKoraka, fmt, pogojVelja, preracunaj, privzetoNarocilo, razlogCakanja, korakZaDelo, vrsticeKoraka, brezDvojnikov } from "./preracun";

const besedilo = (i: number, p: ReturnType<typeof preracunaj>) =>
  besediloKoraka(R.koraki[i].besedilo, R, p).map((d) => d.vsebina).join("");

describe("preračun – primer iz speca", () => {
  // »KT 5 vrečk, ostalo omačnice« pri 1 šarži:
  // 5 vrečk = 5.000 g, ostanek 12.220 g = cca 244 omačnic, nalepk 249.
  const p = preracunaj(R, { nacin: "sarze", sarze: 1, kosi: { vrecka_kt: 5 } });

  it("razdeli embalažo: najprej KT, ostanek v omačnice", () => {
    expect(p.skupajG).toBe(17220);
    const [vrecke, omacnice] = p.embalaza;
    expect(vrecke).toMatchObject({ kljuc: "vrecka_kt", kosi: 5, g: 5000, ostanek: false });
    expect(omacnice).toMatchObject({ kljuc: "omacnica", kosi: 244, ostanek: true });
    expect(p.nalepke).toBe(249);
    expect(p.neporabljenoG).toBe(20);
    expect(p.premalo).toBe(false);
  });

  it("sestavine ostanejo osnovne", () => {
    expect(p.sestavine.find((s) => s.kljuc === "kisla_smetana")?.g).toBe(10000);
    expect(p.sestavine.find((s) => s.kljuc === "poper")?.g).toBe(10);
  });

  it("vstavi vrednosti v besedilo koraka", () => {
    expect(besedilo(2, p)).toBe("Za KT napolni 5 vrečk po 1 kg in jih vakuumiraj.");
    expect(besedilo(3, p)).toContain("(cca 244)");
    expect(besedilo(0, p)).toContain("10.000 g kisla smetana, 5.000 g majoneza");
  });

  it("korak za KT velja samo, če so vrečke naročene", () => {
    expect(pogojVelja(R.koraki[2].pogoj, p)).toBe(true);
    const brezKt = preracunaj(R, { nacin: "sarze", sarze: 1, kosi: {} });
    expect(pogojVelja(R.koraki[2].pogoj, brezKt)).toBe(false);
    expect(brezKt.embalaza[1].kosi).toBe(344);
  });
});

describe("preračun – načini vpisa", () => {
  it("pol šarže zaokroži sestavine na cel gram", () => {
    const p = preracunaj(R, { nacin: "sarze", sarze: 0.5, kosi: {} });
    expect(p.skupajG).toBe(8610);
    expect(p.sestavine.find((s) => s.kljuc === "koper")?.g).toBe(8); // 7,5 -> 8
  });

  it("skupna teža v kg", () => {
    const p = preracunaj(R, { nacin: "kg", kg: 10, kosi: { vrecka_kt: 2 } });
    expect(p.skupajG).toBe(10000);
    expect(p.embalaza[0].kosi).toBe(2);
    expect(p.embalaza[1].kosi).toBe(160);
  });

  it("po embalaži: »Taprav: 200 omačnic« izračuna težo (+ izgube %)", () => {
    const p = preracunaj(R, { nacin: "embalaza", kosi: { omacnica: 200 } });
    expect(p.skupajG).toBe(10000);
    expect(p.nalepke).toBe(200);
    expect(p.embalaza.every((e) => !e.ostanek)).toBe(true);
    const zIzgubami = preracunaj({ ...R, izgubePct: 2 }, { nacin: "embalaza", kosi: { omacnica: 200 } });
    expect(zIzgubami.skupajG).toBe(10200);
  });

  it("opozori, če je naročilo večje od količine", () => {
    const p = preracunaj(R, { nacin: "sarze", sarze: 1, kosi: { vrecka_kt: 30 } });
    expect(p.premalo).toBe(true);
    expect(p.embalaza[0].kosi).toBe(17);
    expect(p.embalaza[1].kosi).toBe(4);
  });

  it("neveljaven vnos ne podre izračuna", () => {
    const p = preracunaj(R, { nacin: "sarze", sarze: NaN, kosi: { vrecka_kt: -3 } });
    expect(p.skupajG).toBe(0);
    expect(p.nalepke).toBe(0);
  });
});

describe("pogoji in oblika števil", () => {
  const p = preracunaj(R, { nacin: "sarze", sarze: 1, kosi: { vrecka_kt: 5 } });
  it("podpira primerjave, neveljaven pogoj prikaže korak", () => {
    expect(pogojVelja("st_vrecka_kt >= 5", p)).toBe(true);
    expect(pogojVelja("st_vrecka_kt == 4", p)).toBe(false);
    expect(pogojVelja("skupaj_kg > 17,5", p)).toBe(false);
    expect(pogojVelja("neznano > 1", p)).toBe(true);
    expect(pogojVelja("to ni pogoj", p)).toBe(true);
    expect(pogojVelja(null, p)).toBe(true);
  });
  it("tisočice s piko", () => {
    expect(fmt(1000)).toBe("1.000");
    expect(fmt(17.22, 2)).toBe("17,22");
  });
});

describe("razlog čakanja", () => {
  const r = {
    sestavine: [{ kljuc: "kisla_smetana", ime: "Kisla smetana" }],
    koraki: [{ besedilo: "V veliko posodo natehtaj {kisla_smetana} in premešaj." }],
  } as unknown as Parameters<typeof razlogCakanja>[1];
  const p = { spremenljivke: { kisla_smetana: 10000 } } as unknown as Parameters<typeof razlogCakanja>[2];

  it("staro surovo besedilo dobi količine, tudi če je odrezano sredi oznake", () => {
    const surovo = r.koraki[0].besedilo;
    for (const n of [40, 32]) {
      const izpis = razlogCakanja(surovo.slice(0, n), r, p);
      expect(izpis).not.toContain("{");
      expect(izpis).toContain("natehtaj 10");
    }
    expect(razlogCakanja("hlajenje", r, p)).toBe("hlajenje");
  });
});

it("privzeta izbira: 1 batch po embalaži, brez embalaže po batchih", () => {
  const n = privzetoNarocilo({ ...R, izgubePct: 2 });
  expect(n.nacin).toBe("embalaza");
  expect(preracunaj({ ...R, izgubePct: 2 }, n).faktor).toBeCloseTo(1, 2);
  expect(privzetoNarocilo({ ...R, embalaza: [] })).toEqual({ nacin: "sarze", sarze: 1, kosi: {} });
});

describe("vrsticeKoraka", () => {
  it("naslov in vsak stavek v svojo vrstico", () => {
    expect(vrsticeKoraka("Pakiranje: Napolni {st_omacnic} omačnic. Zapri npr. s pokrovom.\nOdnesi v hladilnico.")).toEqual({
      naslov: "Pakiranje",
      vrstice: ["Napolni {st_omacnic} omačnic.", "Zapri npr. s pokrovom.", "Odnesi v hladilnico."],
    });
  });
  it("brez naslova; dvopičje sredi stavka ni naslov", () => {
    expect(vrsticeKoraka("Zmešaj z metlico.")).toEqual({ naslov: null, vrstice: ["Zmešaj z metlico."] });
    expect(vrsticeKoraka("V posodo natehtaj vse te sestavine po vrsti: sol.").naslov).toBeNull();
  });
});

describe("korak za delo: grami v seznamu", () => {
  const p = preracunaj(R, { nacin: "sarze", sarze: 1, kosi: {} });
  const prikaz = (besedilo: string, kljuc: string | null = null, r = R) => {
    const k = korakZaDelo({ besedilo, kljuc }, r, p);
    return { besedilo: k.vrstice.map((v) => v.map((d) => d.vsebina).join("")), kljuci: k.sestavine.map((x) => x.kljuc) };
  };

  it("nobena količina iz besedila ne izgine", () => {
    for (const k of R.koraki) {
      const videno = korakZaDelo(k, R, p);
      const zaslon = [...videno.vrstice.flat().map((d) => d.vsebina), ...videno.sestavine.map((x) => `${fmt(x.g)} g ${x.ime.toLowerCase()}`)].join(" ");
      for (const d of besediloKoraka(k.besedilo, R, p)) if (d.tip === "vrednost") expect(zaslon).toContain(d.vsebina);
    }
  });

  it("vse sestavine ostanejo z imenom, v seznamu so v vrstnem redu besedila", () => {
    const k = prikaz(R.koraki[0].besedilo);
    expect(k.besedilo[0]).toBe("V veliko posodo natehtaj kisla smetana, majoneza, grški jogurt, drobnjak suh, peteršilj suh, koper suh, česen v prahu, sol in poper.");
    expect(k.kljuci).toHaveLength(9);
    expect(k.kljuci[0]).toBe("kisla_smetana");
  });

  it("ime namesto gramov, ročno vpisane količine ostanejo", () => {
    expect(prikaz("Dodaj {sol} in {poper}, prilij 200 g vode.")).toEqual({ besedilo: ["Dodaj sol in poper, prilij 200 g vode."], kljuci: ["sol", "poper"] });
    expect(prikaz("{sol} dodaj na koncu. {sol} raztopi.")).toEqual({ besedilo: ["Sol dodaj na koncu.", "Sol raztopi."], kljuci: ["sol"] });
  });

  it("embalaža ostane kot število", () => {
    expect(prikaz("Pripravi {sol}, {poper} in {st_omacnica} omačnic.").besedilo[0]).toBe(`Pripravi sol, poper in ${p.spremenljivke.st_omacnica} omačnic.`);
  });

  it("ime embalaže doda samostojni oznaki, brez podvajanja", () => {
    const { kosi, ime } = p.embalaza[1];
    const besedilo = `  {st_omacnica}.\r\n{st_omacnica} × ${ime}\nJe še {st_omacnica}?\n{st_nalepk}`;
    const pricakovano = [`${kosi} × ${ime}.`, `${kosi} × ${ime}`, `Je še ${kosi}?`, String(p.nalepke)];
    expect(prikaz(besedilo).besedilo).toEqual(pricakovano);
    expect(besediloKoraka(besedilo, R, p).map((d) => d.vsebina).join("").trim().split(/\r?\n/)).toEqual(pricakovano);
  });

  it("doda sestavine, vezane na korak, brez podvajanja", () => {
    const r = {
      ...R,
      koraki: R.koraki.map((k, i) => (i === 1 ? { ...k, kljuc: "k1" } : k)),
      sestavine: R.sestavine.map((s) => (s.kljuc === "sol" || s.kljuc === "koper" ? { ...s, korakKljuc: "k1" } : s)),
    };
    expect(prikaz("Dodaj {sol}.", "k1", r).kljuci).toEqual(["sol", "koper"]);
  });
});

describe("pripomočki", () => {
  it("dvojnike zaradi velike začetnice ali pike pokaže enkrat", () => {
    expect(brezDvojnikov(["velika posoda", "metlica", "Velika posoda.", "Polnilka"])).toEqual(["velika posoda", "metlica", "Polnilka"]);
  });
});
