import { describe, expect, it } from "vitest";
import { SMETANOVA_OMAKA, TESTNE_SUROVINE } from "./podatki/testni-podatki";
import type { Recept, Surovina } from "./podatki/tipi";
import { preveriRecept } from "./recept-urejanje";
import { vVsebino, zacetnoStanje } from "./recept-obrazec";

const surovine: Surovina[] = TESTNE_SUROVINE.map((s, i) => ({ ...s, id: `s${i}`, aktivna: true, vrsta: "surovina" as const, pakiranje: null }));
// Očiščen recept, kot ga vrne baza: poln skupin, povezav s koraki, materiala in številčnih KKT.
const osnova = preveriRecept(
  {
    ...SMETANOVA_OMAKA,
    sestavine: SMETANOVA_OMAKA.sestavine.map((s) => ({ ...s, surovinaId: surovine.find((x) => x.ime === s.ime)!.id, skupina: "Nadev", korakKljuc: "k0" })),
    embalaza: SMETANOVA_OMAKA.embalaza.map((e) => ({ ...e, korakKljuc: "k1", material: [{ surovinaId: "s0", kolicina: 1 }] })),
    koraki: SMETANOVA_OMAKA.koraki.map((k, i) => ({ ...k, kljuc: `k${i}`, ...(i === 1 ? { predTem: ["k0"], kkt: ["Temperatura"], kktMeje: [{ enota: "°C", min: 2, max: 8 }] } : {}) })),
    shranjevanje: "Hladilnik",
    vrstaNaloge: "ciklicna",
  },
  surovine,
);
const recept = { ...osnova, id: "r1", trenutnaVerzija: 1, prevodi: {} } as Recept;

describe("shranjevanje enega sklopa", () => {
  it("brez sprememb vrne enak recept (nič se ne izgubi)", () => {
    expect(preveriRecept(vVsebino(zacetnoStanje(recept), surovine), surovine)).toEqual(osnova);
  });

  it("sprememba imena ne spremeni ničesar drugega", () => {
    const s = { ...zacetnoStanje(recept), ime: "Novo ime" };
    expect(preveriRecept(vVsebino(s, surovine), surovine)).toEqual({ ...osnova, ime: "Novo ime" });
  });

  it("samodejno ime embalaže sledi vsebini, vpisano ostane", () => {
    const [prva, ...ostale] = recept.embalaza;
    const s = zacetnoStanje({ ...recept, embalaza: [{ ...prva, ime: "50 g", vsebinaG: 50 }, ...ostale] });
    expect(s.embalaza[0].ime).toBe("");
    const nova = { ...s, embalaza: s.embalaza.map((e) => ({ ...e, vsebinaG: "120" })) };
    const imena = preveriRecept(vVsebino(nova, surovine), surovine).embalaza.map((e) => e.ime);
    expect(imena).toEqual(["120 g", ...ostale.map((e) => e.ime)]);
  });
});
