import { describe, expect, it } from "vitest";
import { izracunajMarzo, veljavnaCena } from "./ceniki";
import type { CenikVnos } from "./podatki/tipi";

const v = (id: string, kupecId: string | null, cenaEur: number, veljaOd: string, kajCe = false): CenikVnos => ({
  id, kupecId, receptId: "R", embalazaKljuc: "om", cenaEur, veljaOd, kajCe, vnesel: null, vneseno: veljaOd,
});

describe("ceniki", () => {
  it("marža v € in v % glede na prodajno ceno", () => {
    expect(izracunajMarzo(2, 1.5)).toEqual({ eur: 0.5, pct: 25 });
    expect(izracunajMarzo(1, 1.5)).toEqual({ eur: -0.5, pct: -50 }); // izguba
    expect(izracunajMarzo(0, 1)).toEqual({ eur: -1, pct: null });
  });

  it("velja najnovejša cena do izbranega dne; kupci in »kaj če« se ne mešajo", () => {
    // najnovejši najprej, kot jih vrne baza
    const vnosi = [
      v("4", "K1", 3, "2026-12-20"),
      v("3", null, 9, "2026-12-01", true),
      v("2", "K1", 2.5, "2026-12-01"),
      v("1", "K2", 2, "2026-11-01"),
    ];
    expect(veljavnaCena(vnosi, "K1", "R", "om", "2026-12-10")?.cenaEur).toBe(2.5); // nova še ne velja
    expect(veljavnaCena(vnosi, "K1", "R", "om", "2026-12-25")?.cenaEur).toBe(3);
    expect(veljavnaCena(vnosi, "K2", "R", "om", "2026-12-25")?.cenaEur).toBe(2);
    expect(veljavnaCena(vnosi, null, "R", "om", "2026-12-25")?.cenaEur).toBe(9);
    expect(veljavnaCena(vnosi, "K1", "R", "om", "2026-10-01")).toBeNull();
    expect(veljavnaCena(vnosi, "K1", "R", "drugo", "2026-12-25")).toBeNull();
  });
});
