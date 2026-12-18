import { describe, expect, it } from "vitest";
import { izracunajPorabo, naTeden } from "./poraba";
import type { ProdajaVrstica, Recept, RvcPredlog, Surovina } from "./podatki/tipi";

const surovina = (id: string, ime: string, enota: "g" | "kos" = "g") => ({ id, ime, enota, aktivna: true }) as unknown as Surovina;
const recept = (id: string, ime: string, osnovnaSarzaG: number, sestavine: { ime: string; surovinaId: string | null; kolicinaG: number }[]) =>
  ({ id, ime, aktiven: true, osnovnaSarzaG, sestavine }) as unknown as Recept;
const norm = (ime: string, sestavina: string, vrednost: number, enota: string): RvcPredlog => ({ kljuc: `${ime}|${sestavina}`, vrsta: "normativ", vir: "T", ime, sestavina, vrednost, enota, dobavitelj: null, stanje: "potrjeno" });
const prodaja = (kljuc: string, mesec: string, kolicina: number, vrednost = 10): ProdajaVrstica => ({ mesec, artikel: kljuc, kljuc, kanal: "direktno", stranka: null, enota: "x", kolicina, vrednost });

describe("poraba iz prodaje", () => {
  const vhod = {
    izlociKljuci: new Set<string>(),
    surovine: [surovina("s1", "Sol"), surovina("s2", "Žemlja", "kos"), surovina("s3", "Krompir")],
    recepti: [recept("r1", "Omaka", 2000, [{ ime: "Sol", surovinaId: "s1", kolicinaG: 100 }, { ime: "Krompir", surovinaId: "s3", kolicinaG: 1000 }])],
    normativi: [norm("Burger", "Žemlja", 1, "kos"), norm("Burger", "Omaka", 0.05, "kg"), norm("Burger", "Neznano", 1, "kg")],
  };
  it("jed → izdelek in surovine; neznane sestavine in jedi so našteti", () => {
    const r = izracunajPorabo({ ...vhod, prodaja: [prodaja("burger", "2026-01", 100, 300), prodaja("juha", "2026-01", 5, 100)] });
    expect(r.izdelki).toEqual([{ receptId: "r1", ime: "Omaka", kg: { "2026-01": 5 } }]);
    const po = Object.fromEntries(r.surovine.map((s) => [s.ime, s.kolicina["2026-01"]]));
    expect(po).toEqual({ Žemlja: 100, Sol: 250, Krompir: 2500 }); // 5 kg omake = 2,5 serije po 2 kg: sol 100 g × 2,5
    expect(r.pokritje).toBeCloseTo(0.75, 5);
    expect(r.nepokriteJedi).toEqual([{ ime: "juha", vrednost: 100 }]);
    expect(r.nepoznaneSestavine).toEqual([{ ime: "Neznano", vrednost: 300 }]);
  });
  it("ročna preslikava imen: sestavina z drugačnim imenom pride do surovine", () => {
    const r = izracunajPorabo({
      ...vhod,
      normativi: [norm("Burger", "Sol Morska", 0.01, "kg")],
      preslikava: new Map([["sol morska", { surovinaId: "s1", receptId: null }]]),
      prodaja: [prodaja("burger", "2026-01", 100)],
    });
    expect(r.surovine).toEqual([{ surovinaId: "s1", ime: "Sol", enota: "g", kolicina: { "2026-01": 1000 } }]);
    expect(r.nepoznaneSestavine).toEqual([]);
  });
  it("sestavina, ki ni del pripravljalnice, se preskoči", () => {
    const r = izracunajPorabo({ ...vhod, normativi: [norm("Burger", "Pijača", 1, "kos")], prezri: new Set(["pijaca"]), prodaja: [prodaja("burger", "2026-01", 100)] });
    expect(r.nepoznaneSestavine).toEqual([]);
    expect(r.surovine).toEqual([]);
  });
  it("izločeni artikli ne štejejo; poraba na teden", () => {
    const r = izracunajPorabo({ ...vhod, izlociKljuci: new Set(["burger"]), prodaja: [prodaja("burger", "2026-01", 100)] });
    expect(r.izdelki).toEqual([]);
    expect(naTeden({ a: 52.18 }, 12)).toBeCloseTo(1, 5);
  });
});
