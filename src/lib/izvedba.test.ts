import { describe, expect, it } from "vitest";
import {
  casDogodkaNaStrezniku,
  casiPoFazah,
  casKoraka,
  cakanjeVOzadju,
  formatCas,
  naCakanju,
  stanjeIzDnevnika,
  type Dogodek,
  type DogodekVsebina,
} from "./izvedba";

const MIN = 60_000;
let st = 0;
const d = (minuta: number, v: DogodekVsebina): Dogodek => ({ ...v, id: `d${++st}`, zapSt: st, cas: minuta * MIN });

describe("izvedba iz dnevnika", () => {
  // Priprava 0–5, korak 0: 5–15 (pavza malica 8–10), korak 1: 15–20, pospravljanje 20–27
  const dnevnik: Dogodek[] = [
    d(5, { vrsta: "zacni_delo", kljukice: ["Kisla smetana 10.000 g", "Postaja pripravljena"] }),
    d(5, { vrsta: "zacni_korak", korakSt: 0, faza: "delo" }),
    d(8, { vrsta: "pavza", tip: "malica" }),
    d(10, { vrsta: "nadaljuj" }),
    d(15, { vrsta: "koncaj_korak", korakSt: 0, kkt: [] }),
    d(15, { vrsta: "zacni_korak", korakSt: 1, faza: "delo" }),
    d(20, { vrsta: "koncaj_korak", korakSt: 1, kkt: ["Homogeno", "Okus OK"] }),
    d(20, { vrsta: "zacni_korak", korakSt: 5, faza: "pospravljanje" }),
    d(27, { vrsta: "koncaj_korak", korakSt: 5, kkt: [] }),
    d(27, { vrsta: "zakljucek" }),
    d(29, { vrsta: "koncaj", izplenKosi: { omacnica: 290 }, izplenG: 14500, komentar: "OK" }),
  ];
  const s = stanjeIzDnevnika(0, dnevnik);

  it("zabeleži korake, KKT in zaključek", () => {
    expect(s.status).toBe("koncano");
    expect(s.koraki.map((k) => k.korakSt)).toEqual([null, 0, 1, 5]);
    expect(s.koraki[2].kkt).toEqual(["Homogeno", "Okus OK"]);
    expect(s.koraki[0].kkt).toEqual(["Kisla smetana 10.000 g", "Postaja pripravljena"]);
    expect(s.konec).toBe(29 * MIN);
    expect(s.zakljucek?.izplenG).toBe(14500);
  });

  it("čas po fazah brez pavz", () => {
    const c = casiPoFazah(s, 100 * MIN);
    expect(c.priprava).toBe(5 * MIN);
    expect(c.delo).toBe(13 * MIN); // 10 - 2 pavze + 5
    expect(c.pospravljanje).toBe(7 * MIN);
    expect(c.skupaj).toBe(25 * MIN);
    expect(c.pavze).toBe(2 * MIN);
    expect(casKoraka(s, 0, 100 * MIN)).toBe(8 * MIN);
  });

  it("med delom: odprt korak in tekoča pavza", () => {
    const sredi = stanjeIzDnevnika(0, dnevnik.slice(0, 3));
    expect(sredi.status).toBe("delo");
    expect(sredi.trenutniKorakSt).toBe(0);
    expect(sredi.vPavzi?.vrsta).toBe("malica");
    // ob 9. minuti: priprava 5, delo 3 (5–8), pavza teče
    const c = casiPoFazah(sredi, 9 * MIN);
    expect(c.priprava).toBe(5 * MIN);
    expect(c.delo).toBe(3 * MIN);
  });

  it("dvojna pavza ali pavza brez nadaljevanja ne podre izračuna", () => {
    const x = stanjeIzDnevnika(0, [
      d(1, { vrsta: "pavza", tip: "pavza" }),
      d(2, { vrsta: "pavza", tip: "malica" }),
      d(3, { vrsta: "nadaljuj" }),
      d(4, { vrsta: "nadaljuj" }),
    ]);
    expect(x.pavze).toHaveLength(1);
    expect(casiPoFazah(x, 5 * MIN).priprava).toBe(3 * MIN);
  });

  it("preklic ustavi izvedbo", () => {
    const x = stanjeIzDnevnika(0, [d(1, { vrsta: "preklici" }), d(2, { vrsta: "zacni_delo" })]);
    expect(x.status).toBe("preklicano");
    expect(x.koraki[0].konec).toBe(MIN);
  });
});

describe("delo brez korakov", () => {
  it("delo je en sam interval od začetka dela do zaključka; premor ga ustavi", () => {
    const s = stanjeIzDnevnika(0, [
      d(5, { vrsta: "zacni_delo" }),
      d(10, { vrsta: "pavza", tip: "pavza" }),
      d(15, { vrsta: "nadaljuj" }),
      d(20, { vrsta: "zakljucek" }),
    ]);
    expect(s.status).toBe("zakljucek");
    const c = casiPoFazah(s, 100 * MIN);
    expect([c.priprava, c.delo, c.pavze]).toEqual([5 * MIN, 10 * MIN, 5 * MIN]);
  });

  it("stari zapis s koraki se izračuna enako kot prej (brez praznega intervala dela)", () => {
    const s = stanjeIzDnevnika(0, [
      d(5, { vrsta: "zacni_delo" }),
      d(5, { vrsta: "zacni_korak", korakSt: 0, faza: "delo" }),
      d(10, { vrsta: "koncaj_korak", korakSt: 0, kkt: [] }),
      d(10, { vrsta: "zacni_korak", korakSt: 1, faza: "delo" }),
      d(20, { vrsta: "zakljucek" }),
    ]);
    expect(s.koraki.map((k) => [k.korakSt, k.faza, k.zacetek, k.konec])).toEqual([
      [null, "priprava", 0, 5 * MIN],
      [0, "delo", 5 * MIN, 10 * MIN],
      [1, "delo", 10 * MIN, 20 * MIN],
    ]);
  });
});

describe("na čakanju", () => {
  it("čakanje (hlajenje) ni delo, šteje se posebej, timer ve, kdaj poteče", () => {
    const x = stanjeIzDnevnika(0, [
      d(5, { vrsta: "zacni_delo" }),
      d(5, { vrsta: "zacni_korak", korakSt: 0, faza: "delo" }),
      d(10, { vrsta: "na_cakanje", minut: 30, razlog: "hlajenje" }),
    ]);
    expect(naCakanju(x)).toMatchObject({ vrsta: "cakanje", do: 40 * MIN, razlog: "hlajenje" });
    expect(x.status).toBe("delo");
    let c = casiPoFazah(x, 25 * MIN);
    expect(c.delo).toBe(5 * MIN);
    expect(c.cakanje).toBe(15 * MIN);
    expect(c.pavze).toBe(0);

    const y = stanjeIzDnevnika(0, [
      ...[...Array(3)].map((_, i) => ({ ...[
        { vrsta: "zacni_delo" },
        { vrsta: "zacni_korak", korakSt: 0, faza: "delo" },
        { vrsta: "na_cakanje", minut: 30, razlog: "hlajenje" },
      ][i], id: `y${i}`, zapSt: i + 1, cas: [5, 5, 10][i] * MIN }) as Dogodek),
      { vrsta: "pavza", tip: "malica", id: "y3", zapSt: 4, cas: 12 * MIN } as Dogodek, // med čakanjem ni nove pavze
      { vrsta: "nadaljuj", id: "y4", zapSt: 5, cas: 42 * MIN } as Dogodek,
    ]);
    expect(naCakanju(y)).toBeNull();
    c = casiPoFazah(y, 50 * MIN);
    expect(c.delo).toBe(13 * MIN); // 5–10 in 42–50
    expect(c.cakanje).toBe(32 * MIN);
  });
});

describe("naslednji korak med čakanjem", () => {
  const zacetek = [
    d(1, { vrsta: "zacni_delo" }),
    d(1, { vrsta: "zacni_korak", korakSt: 0, faza: "delo" }),
    d(2, { vrsta: "na_cakanje", minut: 15, razlog: "peka" }),
  ];
  const naprej = [...zacetek, d(3, { vrsta: "nadaljuj" }), d(3, { vrsta: "zacni_korak", korakSt: 1, faza: "delo" })];
  const nazaj = [...naprej, d(10, { vrsta: "zacni_korak", korakSt: 0, faza: "delo" })];

  it("odšteva naprej, čas drugega koraka je delo", () => {
    const s = stanjeIzDnevnika(0, naprej);
    expect(cakanjeVOzadju(s, 5 * MIN)).toEqual({ korakSt: 0, do: 17 * MIN });
    expect(cakanjeVOzadju(s, 30 * MIN)).not.toBeNull(); // poteklo, a še ni nazaj
    expect(casiPoFazah(s, 8 * MIN)).toMatchObject({ delo: 6 * MIN, cakanje: MIN });
  });

  it("izgine po vrnitvi na čakajoči korak po koncu; navadno nadaljevanje ga ne ustvari", () => {
    const s = stanjeIzDnevnika(0, nazaj);
    expect(cakanjeVOzadju(s, 12 * MIN)).not.toBeNull();
    expect(cakanjeVOzadju(s, 17 * MIN)).toBeNull();
    expect(cakanjeVOzadju(stanjeIzDnevnika(0, [...zacetek, d(3, { vrsta: "nadaljuj" })]), 5 * MIN)).toBeNull();
  });
});

describe("čas na strežniku", () => {
  it("sproti poslan dogodek dobi uro strežnika", () => {
    expect(casDogodkaNaStrezniku(1000, 4000, 0)).toBe(4000);
  });
  it("dogodek po izpadu povezave obdrži popravljen čas naprave", () => {
    expect(casDogodkaNaStrezniku(60_000, 600_000, 0)).toBe(60_000);
    expect(casDogodkaNaStrezniku(900_000, 600_000, 0)).toBe(600_000); // ne v prihodnosti
    expect(casDogodkaNaStrezniku(10, 600_000, 50_000)).toBe(50_000); // ne pred začetkom
  });
});

it("oblika časa", () => {
  expect(formatCas(754_000)).toBe("12:34");
  expect(formatCas(3_723_000)).toBe("1:02:03");
  expect(formatCas(-5)).toBe("0:00");
});

describe("pozabljen premor (»Si bil vmes odsoten?«)", () => {
  const osnova: Dogodek[] = [
    d(5, { vrsta: "zacni_delo" }),
    d(5, { vrsta: "zacni_korak", korakSt: 0, faza: "delo" }),
    d(65, { vrsta: "koncaj_korak", korakSt: 0, kkt: [] }),
    d(65, { vrsta: "zakljucek" }),
  ];
  it("odsoten čas se odšteje od izbranega koraka in šteje med premore", () => {
    const s = stanjeIzDnevnika(0, [...osnova, d(66, { vrsta: "koncaj", izplenKosi: null, izplenG: 1, komentar: "", odsoten: { min: 30, korakSt: 0 } })]);
    expect(casKoraka(s, 0, 100 * MIN)).toBe(30 * MIN);
    const c = casiPoFazah(s, 100 * MIN);
    expect(c.skupaj).toBe(35 * MIN);
    expect(c.pavze).toBe(30 * MIN);
  });
  it("že zabeležen premor se ne odšteje dvakrat; več od koraka se ne da odšteti", () => {
    const z = [...osnova.slice(0, 2), d(10, { vrsta: "pavza", tip: "pavza" }), d(20, { vrsta: "nadaljuj" }), ...osnova.slice(2)];
    // zapSt določa vrstni red, zato ga za ta primer oštevilčimo znova
    const dnevnik = z.map((x, i) => ({ ...x, zapSt: i + 1 }));
    const s = stanjeIzDnevnika(0, [...dnevnik, { ...d(66, { vrsta: "koncaj", izplenKosi: null, izplenG: 1, komentar: "", odsoten: { min: 500, korakSt: 0 } }), zapSt: 99 }]);
    expect(casKoraka(s, 0, 100 * MIN)).toBe(0);
    expect(casiPoFazah(s, 100 * MIN).pavze).toBe(60 * MIN);
  });
});

describe("premor za nazaj (»Si ves čas delal na tem?« – Ne)", () => {
  it("čas od zadnjega pritiska do vrnitve je premor, ne delo ne priprava", () => {
    const s = stanjeIzDnevnika(0, [
      d(10, { vrsta: "zacni_delo" }),
      d(10, { vrsta: "zacni_korak", korakSt: 0, faza: "delo" }),
      d(30, { vrsta: "zacni_korak", korakSt: 1, faza: "delo" }), // zadnji pritisk
      d(30, { vrsta: "pavza", tip: "pavza", zaNazaj: true }),
      d(200, { vrsta: "nadaljuj" }), // vrnitev po skoraj treh urah
    ]);
    const c = casiPoFazah(s, 210 * MIN);
    expect([c.priprava, c.delo, c.skupaj, c.pavze]).toEqual([10 * MIN, 30 * MIN, 40 * MIN, 170 * MIN]);
  });
});
