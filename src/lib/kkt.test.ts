import { describe, expect, it } from "vitest";
import { opisMeje, zapisKkt } from "./kkt";
import { preveriRecept } from "./recept-urejanje";
import type { Surovina } from "./podatki/tipi";

const hladno = { enota: "°C", min: null, max: 4 };

describe("številčna KKT", () => {
  it("besedilo za zapis", () => {
    expect(opisMeje(hladno)).toBe("≤ 4 °C");
    expect(zapisKkt("Temperatura", 3.5, hladno, false)).toBe("Temperatura: 3,5 °C");
    expect(zapisKkt("Okus OK", null, null, true)).toBe("NI OK – Okus OK");
  });
});

describe("meje v urejevalniku", () => {
  const surovine = [{ id: "s", ime: "Sol" }] as Surovina[];
  const recept = (kkt: string[], kktMeje?: unknown[]) =>
    preveriRecept(
      {
        ime: "Test",
        sestavine: [{ kljuc: "sol", surovinaId: "s", kolicinaG: 10 }],
        koraki: [{ faza: "delo", besedilo: "Delaj.", kkt, kktMeje }],
      },
      surovine,
    ).koraki[0];

  it("meja ostane pri svoji KKT tudi, ko se prazna vrstica izpusti", () => {
    const k = recept(["", "Okus", "Temperatura"], [null, null, hladno]);
    expect(k.kkt).toEqual(["Okus", "Temperatura"]);
    expect(k.kktMeje).toEqual([null, hladno]);
    expect(recept(["Okus"], [null])).not.toHaveProperty("kktMeje");
  });
  it("zavrne številčno KKT brez meje, z narobe obrnjenima ali nečitljivima", () => {
    expect(() => recept(["T"], [{ enota: "°C", min: null, max: null }])).toThrow(/mejo/);
    expect(() => recept(["T"], [{ enota: "°C", min: 5, max: 2 }])).toThrow(/večja/);
    expect(() => recept(["T"], [{ enota: "°C", min: NaN, max: 2 }])).toThrow(/število/);
  });
});
